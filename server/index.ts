import { serve } from '@hono/node-server';
import { config } from './config.ts';
import { openDatabase } from './db.ts';
import { createApp, passiveHealthProbe, type AppState } from './app.ts';
import { checkGithubRepo } from './lib/github.ts';
import { sendEmail } from './lib/email.ts';
import { adminConfigured } from './lib/auth.ts';
import { log, errorType } from './observability/logger.ts';
import { startTelemetry } from './observability/telemetry.ts';
import { scheduleGfiSync } from './gfi/sync.ts';

if (config.isProd && (!config.sessionSecret || config.sessionSecret.length < 32))
  log.warn('SESSION_SECRET is missing or shorter than 32 characters; admin sign-in is disabled');
if (!adminConfigured()) log.warn('ADMIN_PASSWORD not set; the admin area is disabled');

const db = await openDatabase({ url: config.databaseUrl || undefined, path: config.databasePath });
log.info('Database ready', { route: db.kind === 'postgres' ? 'postgres' : 'pglite' });
const state: AppState = { shuttingDown: false };
const app = createApp(
  { db, checkRepo: checkGithubRepo, mailer: sendEmail, uploadDir: config.uploadDir, distDir: config.distDir },
  state,
);

const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
  log.info('Server listening', { port: info.port, environment: config.environment });
});

const telemetry = startTelemetry(passiveHealthProbe(db, state, config.telemetryIntervalSeconds * 1000));
const stopGfi = scheduleGfiSync({ db, token: config.githubToken }, config.gfiSyncHours);

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  state.shuttingDown = true; // /readyz now returns 503 so the platform stops routing here
  log.info('Shutdown started', { signal });

  const force = setTimeout(() => {
    log.error('Shutdown timed out; forcing exit');
    process.exit(1);
  }, config.shutdownTimeoutMs);
  force.unref();

  // Stop accepting connections and let in-flight requests finish.
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
    // idle keep-alive sockets would otherwise hold close() open
    (server as unknown as { closeIdleConnections?: () => void }).closeIdleConnections?.();
  });
  stopGfi();
  try {
    await telemetry.stop();
  } catch (err) {
    log.warn('Final telemetry flush failed', { errorType: errorType(err) });
  }
  await db.close();
  log.info('Shutdown complete');
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('unhandledRejection', (err) => log.error('Unhandled rejection', { errorType: errorType(err) }));
process.on('uncaughtException', (err) => {
  log.error('Uncaught exception', { errorType: errorType(err) });
  void shutdown('uncaughtException');
});
