/**
 * Bounded-window request metrics. Each snapshot describes only the window
 * since the previous snapshot, then the window resets.
 */

const MAX_SAMPLES = 10_000; // per window, reservoir-sampled beyond this
const MAX_ROUTES = 200;
const OVERFLOW_ROUTE = '__other__';

interface RouteStats {
  requestCount: number;
  errorCount: number;
  samples: number[];
  seen: number;
}

export interface RouteSnapshot {
  route: string;
  requestCount: number;
  errorCount: number;
  latencyP95Ms: number;
}

export interface RequestSnapshot {
  windowSeconds: number;
  requestCount: number;
  errorCount: number;
  status2xx: number;
  status4xx: number;
  status5xx: number;
  latencyP50Ms: number;
  latencyP95Ms: number;
  latencyP99Ms: number;
  routes: RouteSnapshot[];
}

/** Nearest-rank percentile on a sorted array; monotonic in p by construction. */
export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil((p / 100) * sorted.length);
  return round(sorted[Math.min(sorted.length - 1, Math.max(0, rank - 1))]);
}

const round = (n: number) => Math.round(n * 10) / 10;

function addSample(samples: number[], seen: number, value: number) {
  if (samples.length < MAX_SAMPLES) samples.push(value);
  else {
    const j = Math.floor(Math.random() * seen);
    if (j < MAX_SAMPLES) samples[j] = value;
  }
}

export class MetricsWindow {
  private startedAt = Date.now();
  private requestCount = 0;
  private errorCount = 0;
  private s2 = 0;
  private s4 = 0;
  private s5 = 0;
  private samples: number[] = [];
  private routes = new Map<string, RouteStats>();

  record(route: string, status: number, durationMs: number) {
    this.requestCount++;
    const isError = status >= 500;
    if (isError) this.errorCount++;
    if (status >= 200 && status < 300) this.s2++;
    else if (status >= 400 && status < 500) this.s4++;
    else if (status >= 500) this.s5++;
    addSample(this.samples, this.requestCount, durationMs);

    let key = route;
    if (!this.routes.has(key) && this.routes.size >= MAX_ROUTES - 1) key = OVERFLOW_ROUTE;
    let r = this.routes.get(key);
    if (!r) {
      r = { requestCount: 0, errorCount: 0, samples: [], seen: 0 };
      this.routes.set(key, r);
    }
    r.requestCount++;
    r.seen++;
    if (isError) r.errorCount++;
    addSample(r.samples, r.seen, durationMs);
  }

  /** Return the current window and start a new one. */
  snapshot(now = Date.now()): RequestSnapshot {
    const sorted = [...this.samples].sort((a, b) => a - b);
    const routes: RouteSnapshot[] = [...this.routes.entries()]
      .sort((a, b) => b[1].requestCount - a[1].requestCount)
      .slice(0, MAX_ROUTES)
      .map(([route, r]) => ({
        route,
        requestCount: r.requestCount,
        errorCount: r.errorCount,
        latencyP95Ms: percentile([...r.samples].sort((a, b) => a - b), 95),
      }));
    const snap: RequestSnapshot = {
      windowSeconds: Math.max(1, Math.round((now - this.startedAt) / 1000)),
      requestCount: this.requestCount,
      errorCount: this.errorCount,
      status2xx: this.s2,
      status4xx: this.s4,
      status5xx: this.s5,
      latencyP50Ms: percentile(sorted, 50),
      latencyP95Ms: percentile(sorted, 95),
      latencyP99Ms: percentile(sorted, 99),
      routes,
    };
    this.reset(now);
    return snap;
  }

  private reset(now: number) {
    this.startedAt = now;
    this.requestCount = this.errorCount = this.s2 = this.s4 = this.s5 = 0;
    this.samples = [];
    this.routes = new Map();
  }
}

export const metrics = new MetricsWindow();
