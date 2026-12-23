import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Hono } from 'hono';
import { matchedRoutes } from 'hono/route';
import { secureHeaders } from 'hono/secure-headers';
import { bodyLimit } from 'hono/body-limit';
import { serveStatic } from '@hono/node-server/serve-static';
import type { DB } from './db.ts';
import { pingDatabase } from './db.ts';
import { config } from './config.ts';
import { log, errorType } from './observability/logger.ts';
import { metrics } from './observability/metrics.ts';
import type { HealthProbe } from './observability/telemetry.ts';
import type { RepoChecker } from './lib/github.ts';
import type { Mailer } from './lib/email.ts';
import { injectMeta, STATIC_META, DEFAULT_DESCRIPTION } from './lib/html.ts';
import { UPLOAD_MIME, UPLOAD_NAME_RE } from './lib/uploads.ts';
import { publicRoutes } from './routes/public.ts';
import { adminRoutes } from './routes/admin.ts';
import { getPublishedProject, getPublicEvent } from './repo.ts';

export interface AppDeps {
  db: DB;
  checkRepo: RepoChecker;
  mailer: Mailer;
  uploadDir: string;
  distDir: string;
  /** GitHub token for the good first issues sync (defaults to config). */
  githubToken?: string;
  /** fetch used by the sync; injectable for tests. */
  gfiFetch?: typeof fetch;
}

export interface AppState {
  shuttingDown: boolean;
  /** When an API request last ran (ms). Background probes use it to avoid waking a scale-to-zero database. */
  lastApiAt?: number;
}

/** Normalised route label for metrics: the registered pattern, never the raw URL. */
function routeLabel(c: Parameters<typeof matchedRoutes>[0]): string {
  const routes = matchedRoutes(c);
  const r = routes[c.req.routeIndex] ?? routes[routes.length - 1];
  const p = r?.path;
  // Nerve requires route labels that start with "/"
  if (!p || p === '*' || p === '/*') return c.req.method === 'GET' ? '/*' : '/(unmatched)';
  return p;
}

export async function probeHealth(db: DB, state: AppState): Promise<HealthProbe> {
  const ping = await pingDatabase(db);
  return {
    live: true,
    ready: ping.ok && !state.shuttingDown,
    databaseConnected: ping.ok,
    databaseLatencyMs: ping.latencyMs,
  };
}

/**
 * Health for background telemetry. Serverless Postgres (Neon) suspends after a few idle minutes and bills
 * for every minute it is awake, so a ping each interval would keep it running around the clock. Only ping
 * when the API was used recently (the database is awake anyway); otherwise repeat the last result.
 */
export function passiveHealthProbe(db: DB, state: AppState, activeWithinMs: number) {
  let last: HealthProbe | null = null;
  return async (): Promise<HealthProbe> => {
    const recent = state.lastApiAt !== undefined && Date.now() - state.lastApiAt < activeWithinMs;
    if (recent || !last) last = await probeHealth(db, state);
    return { ...last, ready: last.ready && !state.shuttingDown };
  };
}

/** CSP hashes for the inline scripts in the built index.html (e.g. the pre-paint theme script). */
function inlineScriptHashes(indexHtml: string): string[] {
  return [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    (m) => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`,
  );
}

export function createApp(deps: AppDeps, state: AppState = { shuttingDown: false }) {
  const app = new Hono();
  const builtIndex = path.join(deps.distDir, 'index.html');
  const scriptHashes = fs.existsSync(builtIndex) ? inlineScriptHashes(fs.readFileSync(builtIndex, 'utf8')) : [];

  // 1. Request instrumentation — before every business route.
  app.use('*', async (c, next) => {
    const start = performance.now();
    const incoming = c.req.header('x-request-id');
    const requestId = incoming && /^[\w-]{1,64}$/.test(incoming) ? incoming : crypto.randomUUID();
    const correlationId = c.req.header('x-correlation-id')?.slice(0, 64);
    c.header('X-Request-Id', requestId);
    await next();
    const durationMs = Math.round((performance.now() - start) * 10) / 10;
    const route = routeLabel(c);
    const status = c.res.status;
    metrics.record(route, status, durationMs);
    const quiet = route === '/healthz' || route === '/readyz' || route === '/*';
    const fields = {
      requestId,
      correlationId,
      method: c.req.method,
      route,
      status,
      durationMs,
      errorType: c.error ? errorType(c.error) : undefined,
    };
    if (status >= 500) log.error('request failed', fields);
    else if (!quiet || config.logLevel === 'debug') log.info('request', fields);
  });

  app.onError((err, c) => {
    log.error('Unhandled error', { errorType: errorType(err), route: c.req.routePath });
    return c.json({ error: 'Something went wrong on our side. Try again shortly.' }, 500);
  });

  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: config.isProd
        ? {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", ...scriptHashes],
            imgSrc: ["'self'", 'data:', 'https:'],
            styleSrc: ["'self'", "'unsafe-inline'"],
            fontSrc: ["'self'", 'data:'],
            connectSrc: ["'self'"],
            frameAncestors: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
          }
        : undefined,
      crossOriginEmbedderPolicy: false,
    }),
  );

  // 2. Health endpoints — no auth, no deep checks for liveness.
  app.get('/healthz', (c) => c.json({ status: 'ok' }));
  app.get('/readyz', async (c) => {
    const h = await probeHealth(deps.db, state);
    if (h.ready) return c.json({ status: 'ready', database: { connected: true, latencyMs: h.databaseLatencyMs } });
    const failing = state.shuttingDown ? 'shutdown' : 'database';
    return c.json({ status: 'not_ready', failing }, 503);
  });

  // 3. API
  app.use('/api/*', async (c, next) => {
    state.lastApiAt = Date.now();
    await next();
    c.header('Cache-Control', 'no-store');
  });
  app.use('/api/admin/*', bodyLimit({ maxSize: 512 * 1024 }));
  app.route('/api', publicRoutes(deps));
  app.route('/api/admin', adminRoutes(deps));
  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

  // 4. Uploaded logos — served inert (no script execution, no sniffing).
  app.get('/uploads/:name', async (c) => {
    const name = c.req.param('name');
    if (!UPLOAD_NAME_RE.test(name)) return c.notFound();
    try {
      const buf = await fsp.readFile(path.join(deps.uploadDir, name));
      return c.body(buf, 200, {
        'Content-Type': UPLOAD_MIME[name.split('.').pop()!],
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
    } catch {
      return c.notFound();
    }
  });

  // 5. Built frontend with per-page meta tags for sharing previews.
  const indexPath = path.join(deps.distDir, 'index.html');
  let template: string | null = null;
  const getTemplate = () => {
    if (template === null && fs.existsSync(indexPath)) template = fs.readFileSync(indexPath, 'utf8');
    return template;
  };

  app.use(
    '/assets/*',
    serveStatic({
      root: path.relative(process.cwd(), deps.distDir) || '.',
      onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=31536000, immutable'),
    }),
  );
  // Only file-like paths (with an extension) go to disk; everything else is an app route.
  const staticFiles = serveStatic({ root: path.relative(process.cwd(), deps.distDir) || '.' });
  app.use('*', (c, next) => (/\/[^/]+\.[a-z0-9]+$/i.test(c.req.path) ? staticFiles(c, next) : next()));

  app.get('*', async (c) => {
    const tpl = getTemplate();
    if (!tpl) return c.text('Frontend not built. Run `npm run build`, or use `npm run dev` during development.', 503);
    const p = c.req.path.replace(/\/+$/, '') || '/';
    let status: 200 | 404 = 200;
    let meta = STATIC_META[p] ? { ...STATIC_META[p], path: p } : null;

    const projectMatch = /^\/projects\/([a-z0-9-]+)$/.exec(p);
    const eventMatch = /^\/sprints\/([a-z0-9-]+)$/.exec(p);
    if (projectMatch) {
      const project = await getPublishedProject(deps.db, projectMatch[1]);
      if (project) {
        const raster = /\.(png|jpe?g|webp)$/i.test(project.logoUrl) ? project.logoUrl : undefined;
        meta = {
          title: `${project.name} — contribute on OSS Circle`,
          description: project.shortDescription,
          path: p,
          image: raster,
          type: 'article',
        };
      } else status = 404;
    } else if (eventMatch) {
      const event = await getPublicEvent(deps.db, eventMatch[1]);
      if (event) meta = { title: `${event.title} — OSS Circle`, description: event.description || DEFAULT_DESCRIPTION, path: p };
      else status = 404;
    } else if (p.startsWith('/admin')) {
      meta = { title: 'Admin — OSS Circle', description: DEFAULT_DESCRIPTION, path: p, noindex: true };
    }
    meta ??= { title: 'OSS Circle', description: DEFAULT_DESCRIPTION, path: p };
    return c.html(injectMeta(tpl, meta), status, { 'Cache-Control': 'no-cache' });
  });

  return app;
}
