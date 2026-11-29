import { config } from '../config.ts';

type Level = 'debug' | 'info' | 'warn' | 'error';
const LEVELS: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const SENSITIVE_KEY = /(token|password|passwd|secret|cookie|authorization|auth|session|email|phone|body|apikey|api_key)/i;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const BEARER_RE = /Bearer\s+[A-Za-z0-9._~+/=-]+/g;

/** Redact sensitive keys and obvious secrets/personal data in strings. */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[truncated]';
  if (typeof value === 'string') return value.replace(BEARER_RE, 'Bearer [redacted]').replace(EMAIL_RE, '[redacted-email]');
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEY.test(k) ? '[redacted]' : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

/** Fields the contract names explicitly; these are never redacted by key. */
const SAFE_FIELDS = new Set(['requestId', 'correlationId', 'route', 'status', 'durationMs', 'errorType', 'method']);

function write(level: Level, message: string, fields: Record<string, unknown> = {}) {
  if (LEVELS[level] < LEVELS[config.logLevel]) return;
  const safe: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) (SAFE_FIELDS.has(k) ? safe : rest)[k] = v;
  const line = {
    timestamp: new Date().toISOString(),
    level,
    service: config.serviceName,
    environment: config.environment,
    message: redact(message),
    ...safe,
    ...(redact(rest) as Record<string, unknown>),
  };
  const out = JSON.stringify(line) + '\n';
  if (level === 'error' || level === 'warn') process.stderr.write(out);
  else process.stdout.write(out);
}

export const log = {
  debug: (m: string, f?: Record<string, unknown>) => write('debug', m, f),
  info: (m: string, f?: Record<string, unknown>) => write('info', m, f),
  warn: (m: string, f?: Record<string, unknown>) => write('warn', m, f),
  error: (m: string, f?: Record<string, unknown>) => write('error', m, f),
};

export function errorType(err: unknown): string {
  if (err instanceof Error) return err.name || 'Error';
  return typeof err;
}
