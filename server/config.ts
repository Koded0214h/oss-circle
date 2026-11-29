import path from 'node:path';

const env = process.env;
const environment = env.APP_ENV ?? env.NODE_ENV ?? 'development';
const isProd = environment === 'production';

function int(name: string, fallback: number): number {
  const v = Number(env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

export const config = {
  serviceName: env.SERVICE_NAME ?? 'oss-hub',
  environment,
  isProd,
  isTest: environment === 'test' || !!env.VITEST,
  port: int('PORT', 8787),
  host: env.HOST ?? '0.0.0.0',
  publicUrl: (env.PUBLIC_URL ?? `http://localhost:${int('PORT', 8787)}`).replace(/\/$/, ''),
  logLevel: (env.LOG_LEVEL as 'debug' | 'info' | 'warn' | 'error') ?? 'info',
  /** Postgres connection string; when unset the server uses embedded PGlite at databasePath. */
  databaseUrl: env.DATABASE_URL ?? '',
  databasePath: env.DATABASE_PATH ?? path.resolve('data/pglite'),
  uploadDir: env.UPLOAD_DIR ?? path.resolve('data/uploads'),
  distDir: path.resolve(env.DIST_DIR ?? 'dist'),
  trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true',
  // admin
  adminPassword: env.ADMIN_PASSWORD ?? '',
  sessionSecret: env.SESSION_SECRET ?? '',
  // email
  resendApiKey: env.RESEND_API_KEY ?? '',
  emailFrom: env.EMAIL_FROM ?? '',
  reviewTeamEmail: env.REVIEW_TEAM_EMAIL ?? '',
  // github (optional token raises rate limits for repo verification)
  githubToken: env.GITHUB_TOKEN ?? '',
  gfiSyncHours: int('GFI_SYNC_INTERVAL_HOURS', 6),
  // community links (public)
  githubOrgUrl: env.COMMUNITY_GITHUB_URL ?? '',
  contactEmail: env.CONTACT_EMAIL ?? '',
  // KodedLabs telemetry
  kodedlabsUrl: (env.KODEDLABS_URL ?? '').replace(/\/$/, ''),
  kodedlabsServiceId: env.KODEDLABS_SERVICE_ID ?? '',
  kodedlabsIngestToken: env.KODEDLABS_INGEST_TOKEN ?? '',
  telemetryIntervalSeconds: int('TELEMETRY_INTERVAL_SECONDS', 60),
  shutdownTimeoutMs: int('SHUTDOWN_TIMEOUT_MS', 10_000),
};

export type Config = typeof config;
