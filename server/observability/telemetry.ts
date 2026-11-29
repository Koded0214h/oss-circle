import { config } from '../config.ts';
import { log, errorType } from './logger.ts';
import { metrics, type RequestSnapshot } from './metrics.ts';
import { runtimeEvidence, eventLoopLag } from './runtime.ts';

export interface HealthProbe {
  live: boolean;
  ready: boolean;
  databaseConnected: boolean;
  databaseLatencyMs?: number;
}

export type TelemetryPayload = RequestSnapshot &
  HealthProbe & {
    collectedAt: string;
    processUptimeSeconds: number;
    threadCount?: number;
    openFileDescriptors?: number;
    eventLoopLagMs?: number;
  };

const MAX_QUEUE = 5; // windows; older ones are discarded
const SEND_TIMEOUT_MS = 5_000;
const BACKOFF_BASE_MS = 2_000;
const BACKOFF_CAP_MS = 60_000;

/** Enforce the contract's invariants defensively before sending. */
export function validatePayload(p: TelemetryPayload): string[] {
  const problems: string[] = [];
  if (p.errorCount > p.requestCount) problems.push('errorCount > requestCount');
  for (const k of ['status2xx', 'status4xx', 'status5xx'] as const)
    if (p[k] > p.requestCount) problems.push(`${k} > requestCount`);
  if (!(p.latencyP50Ms <= p.latencyP95Ms && p.latencyP95Ms <= p.latencyP99Ms)) problems.push('percentiles not ordered');
  if (p.routes.length > 200) problems.push('too many routes');
  if (p.routes.some((r) => r.route.includes('?'))) problems.push('query string in route');
  if (p.routes.some((r) => !r.route.startsWith('/') || r.route.length > 160)) problems.push('route label must start with / and be at most 160 chars');
  return problems;
}

export function buildPayload(health: HealthProbe): TelemetryPayload {
  const rt = runtimeEvidence();
  const lag = eventLoopLag();
  const payload: TelemetryPayload = { collectedAt: new Date().toISOString(), ...metrics.snapshot(), ...rt, eventLoopLagMs: lag.p99, ...health };
  // drop undefined runtime fields (platform-dependent) so the JSON stays clean
  for (const k of Object.keys(payload) as (keyof TelemetryPayload)[]) if (payload[k] === undefined) delete payload[k];
  return payload;
}

export function telemetryConfigured(): boolean {
  return Boolean(config.kodedlabsUrl && config.kodedlabsServiceId && config.kodedlabsIngestToken);
}

export function startTelemetry(probe: () => Promise<HealthProbe>, fetchImpl: typeof fetch = fetch) {
  const enabled = telemetryConfigured();
  if (!enabled) {
    const missing = [
      !config.kodedlabsUrl && 'KODEDLABS_URL',
      !config.kodedlabsServiceId && 'KODEDLABS_SERVICE_ID',
      !config.kodedlabsIngestToken && 'KODEDLABS_INGEST_TOKEN',
    ].filter(Boolean);
    log.warn('KodedLabs telemetry delivery disabled; snapshots will only be logged', { missing });
  }
  const endpoint = `${config.kodedlabsUrl}/api/v1/services/${encodeURIComponent(config.kodedlabsServiceId)}/metrics`;
  const queue: TelemetryPayload[] = [];
  let attempt = 0;
  let retryTimer: NodeJS.Timeout | undefined;
  let sending = false;

  async function send(payload: TelemetryPayload): Promise<boolean> {
    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.kodedlabsIngestToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      if (res.ok) return true;
      log.warn('Telemetry delivery rejected', { status: res.status });
      // 4xx other than 408/429 will not succeed on retry — drop the window
      if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) return true;
      return false;
    } catch (err) {
      log.warn('Telemetry delivery failed', { errorType: errorType(err) });
      return false;
    }
  }

  async function drain() {
    if (sending || !enabled) return;
    sending = true;
    try {
      while (queue.length) {
        const ok = await send(queue[0]);
        if (!ok) {
          attempt++;
          const delay = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** (attempt - 1));
          const jittered = delay / 2 + Math.random() * (delay / 2);
          retryTimer = setTimeout(() => void drain(), jittered);
          retryTimer.unref();
          return;
        }
        attempt = 0;
        queue.shift();
      }
    } finally {
      sending = false;
    }
  }

  async function tick(autoDrain = true) {
    try {
      const payload = buildPayload(await probe());
      const problems = validatePayload(payload);
      if (problems.length) {
        log.error('Telemetry snapshot failed validation; discarded', { problems });
        return;
      }
      log.info('telemetry snapshot', {
        windowSeconds: payload.windowSeconds,
        requestCount: payload.requestCount,
        errorCount: payload.errorCount,
        latencyP95Ms: payload.latencyP95Ms,
        eventLoopLagMs: payload.eventLoopLagMs,
        databaseLatencyMs: payload.databaseLatencyMs,
        ready: payload.ready,
      });
      if (!enabled) return;
      queue.push(payload);
      while (queue.length > MAX_QUEUE) queue.shift();
      if (autoDrain && attempt === 0) void drain();
    } catch (err) {
      log.error('Telemetry tick failed', { errorType: errorType(err) });
    }
  }

  const interval = setInterval(() => void tick(), config.telemetryIntervalSeconds * 1000);
  interval.unref();

  return {
    enabled,
    /** Flush the final partial window (best effort, bounded by the send timeout). */
    async stop() {
      clearInterval(interval);
      if (retryTimer) clearTimeout(retryTimer);
      await tick(false);
      // one attempt for the newest window only; never block shutdown on retries
      if (enabled && !sending && queue.length) await send(queue[queue.length - 1]);
    },
  };
}
