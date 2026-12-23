import { describe, expect, it } from 'vitest';
import { makeApp } from './helpers.ts';
import { metrics, MetricsWindow, percentile } from '../observability/metrics.ts';
import { buildPayload, startTelemetry, validatePayload } from '../observability/telemetry.ts';
import { redact } from '../observability/logger.ts';
import { passiveHealthProbe, probeHealth } from '../app.ts';

describe('health endpoints', () => {
  it('liveness returns 200 without auth', async () => {
    const { app } = await makeApp();
    const res = await app.request('/healthz');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('readiness returns 200 when the database is usable', async () => {
    const { app } = await makeApp();
    const res = await app.request('/readyz');
    expect(res.status).toBe(200);
    expect((await res.json()).database.connected).toBe(true);
  });

  it('readiness returns 503 naming the failing dependency', async () => {
    const { app, db, state } = await makeApp();
    state.shuttingDown = true;
    let res = await app.request('/readyz');
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: 'not_ready', failing: 'shutdown' });

    state.shuttingDown = false;
    await db.close();
    res = await app.request('/readyz');
    expect(res.status).toBe(503);
    expect((await res.json()).failing).toBe('database');
  });
});

describe('request metrics', () => {
  it('records normalised routes without query strings', async () => {
    const { app } = await makeApp();
    metrics.snapshot(); // reset window
    await app.request('/api/projects/some-slug?ref=whatsapp');
    await app.request('/api/projects?q=go&tech=Go');
    await app.request('/api/does-not-exist');
    const snap = metrics.snapshot();
    const routes = snap.routes.map((r) => r.route);
    expect(routes).toContain('/api/projects/:slug');
    expect(routes).toContain('/api/projects');
    expect(routes.some((r) => r.includes('?') || r.includes('some-slug'))).toBe(false);
    expect(routes.every((r) => r.startsWith('/'))).toBe(true); // Nerve rejects anything else
    expect(snap.requestCount).toBe(3);
    expect(snap.status4xx).toBe(2); // unknown slug + unknown route
    expect(snap.status2xx).toBe(1);
  });

  it('each snapshot covers only its own window', () => {
    const w = new MetricsWindow();
    w.record('/a', 200, 5);
    expect(w.snapshot().requestCount).toBe(1);
    expect(w.snapshot().requestCount).toBe(0);
  });

  it('caps routes at 200 and keeps percentiles ordered', () => {
    const w = new MetricsWindow();
    for (let i = 0; i < 500; i++) w.record(`/r${i}`, i % 10 === 0 ? 500 : 200, Math.random() * 100);
    const s = w.snapshot();
    expect(s.routes.length).toBeLessThanOrEqual(200);
    expect(s.errorCount).toBeLessThanOrEqual(s.requestCount);
    expect(s.latencyP50Ms).toBeLessThanOrEqual(s.latencyP95Ms);
    expect(s.latencyP95Ms).toBeLessThanOrEqual(s.latencyP99Ms);
    expect(percentile([], 99)).toBe(0);
  });
});

describe('telemetry delivery', () => {
  it('builds payloads that satisfy the ingestion contract', async () => {
    const { db, state } = await makeApp();
    const p = buildPayload(await probeHealth(db, state));
    expect(validatePayload(p)).toEqual([]);
    expect(p).toMatchObject({ live: true, ready: true, databaseConnected: true });
    expect(typeof p.processUptimeSeconds).toBe('number');
  });

  it('posts the final window with bearer auth on shutdown', async () => {
    const { app, db, state } = await makeApp();
    const calls: { url: string; init: RequestInit }[] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(null, { status: 202 });
    }) as unknown as typeof fetch;
    const t = startTelemetry(async () => probeHealth(db, state), fakeFetch);
    await app.request('/healthz');
    await t.stop();
    expect(t.enabled).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://kodedlabs.test/api/v1/services/svc_test/metrics');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer test-ingest-token');
    const body = JSON.parse(String(calls[0].init.body));
    expect(validatePayload(body)).toEqual([]);
    expect(body.requestCount).toBeGreaterThanOrEqual(1);
  });

  it('never throws when the ingestion endpoint is down', async () => {
    const { db, state } = await makeApp();
    const failing = (async () => {
      throw new TypeError('network down');
    }) as unknown as typeof fetch;
    const t = startTelemetry(async () => probeHealth(db, state), failing);
    await expect(t.stop()).resolves.toBeUndefined();
  });
});

describe('log redaction', () => {
  it('redacts secrets and personal data', () => {
    const out = redact({
      authorization: 'Bearer abc',
      password: 'x',
      note: 'contact ada@example.com with Bearer abc.def',
      nested: { cookie: 'c', ok: 1 },
    }) as Record<string, any>;
    expect(out.authorization).toBe('[redacted]');
    expect(out.password).toBe('[redacted]');
    expect(out.note).not.toContain('ada@example.com');
    expect(out.note).not.toContain('abc.def');
    expect(out.nested).toEqual({ cookie: '[redacted]', ok: 1 });
  });
});

describe('telemetry health probe', () => {
  it('does not query an idle database, so serverless Postgres can scale to zero', async () => {
    const { db } = await makeApp();
    let queries = 0;
    const counted = { ...db, one: (sql: string, params?: unknown[]) => (queries++, db.one(sql, params)) } as typeof db;
    const state = { shuttingDown: false };
    const probe = passiveHealthProbe(counted, state, 60_000);

    expect((await probe()).databaseConnected).toBe(true); // first probe checks once
    expect(queries).toBe(1);
    await probe();
    await probe();
    expect(queries).toBe(1); // idle: reuses the last result

    (state as { lastApiAt?: number }).lastApiAt = Date.now();
    await probe();
    expect(queries).toBe(2); // recent API traffic: the database is awake, so check it
  });
});
