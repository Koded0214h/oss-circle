/**
 * PostgreSQL access.
 *
 * Production: set DATABASE_URL to any Postgres (Neon, Railway, Render, Supabase…).
 * Development and tests: without DATABASE_URL the server runs PGlite, an embedded
 * build of PostgreSQL, stored in DATABASE_PATH (or in memory for ':memory:').
 *
 * Everything goes through a small `Queryable` interface so code can run the same
 * statements inside or outside a transaction.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface Queryable {
  /** All rows. */
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** First row or undefined. */
  one<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  /** Run a statement; returns affected row count. */
  run(sql: string, params?: unknown[]): Promise<number>;
}

export interface DB extends Queryable {
  /** Run several statements (no parameters), e.g. migrations. */
  exec(sql: string): Promise<void>;
  /** Run fn in a transaction; rolls back if it throws. */
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  kind: 'postgres' | 'pglite';
}

type RawResult = { rows: unknown[]; rowCount?: number | null; affectedRows?: number };
type RawQuery = (sql: string, params?: unknown[]) => Promise<RawResult>;

function wrap(query: RawQuery): Queryable {
  return {
    all: async <T>(sql: string, params: unknown[] = []) => (await query(sql, params)).rows as T[],
    one: async <T>(sql: string, params: unknown[] = []) => (await query(sql, params)).rows[0] as T | undefined,
    run: async (sql: string, params: unknown[] = []) => {
      const r = await query(sql, params);
      return r.rowCount ?? r.affectedRows ?? 0;
    },
  };
}

// ---------- migrations ----------

const MIGRATIONS: string[] = [
  `
  CREATE TABLE submissions (
    id SERIAL PRIMARY KEY,
    project_name TEXT NOT NULL,
    submission_data JSONB NOT NULL,
    submitter_name TEXT NOT NULL,
    submitter_email TEXT NOT NULL,
    submitter_github TEXT NOT NULL,
    submission_status TEXT NOT NULL DEFAULT 'pending_review',
    reviewer_notes TEXT NOT NULL DEFAULT '',
    logo_path TEXT NOT NULL DEFAULT '',
    repo_check JSONB NOT NULL DEFAULT '{}',
    project_id INTEGER,
    submitted_at TEXT NOT NULL,
    reviewed_at TEXT,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX submissions_status ON submissions(submission_status);

  CREATE TABLE review_events (
    id SERIAL PRIMARY KEY,
    submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    from_status TEXT,
    to_status TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX review_events_submission ON review_events(submission_id);

  CREATE TABLE projects (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'draft',
    featured BOOLEAN NOT NULL DEFAULT FALSE,
    data JSONB NOT NULL,
    submission_id INTEGER REFERENCES submissions(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT
  );
  CREATE INDEX projects_visibility ON projects(visibility);

  CREATE TABLE opportunities (
    id SERIAL PRIMARY KEY,
    data JSONB NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE events (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    data JSONB NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE gfi_repos (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL UNIQUE,
    owner TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL,
    stars INTEGER NOT NULL DEFAULT 0,
    language TEXT NOT NULL DEFAULT '',
    pushed_at TEXT NOT NULL,
    on_hub BOOLEAN NOT NULL DEFAULT FALSE
  );
  CREATE TABLE gfi_issues (
    id TEXT PRIMARY KEY,
    repo_id TEXT NOT NULL REFERENCES gfi_repos(id) ON DELETE CASCADE,
    number INTEGER NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    created_at TEXT NOT NULL,
    comments INTEGER NOT NULL DEFAULT 0,
    assigned BOOLEAN,               -- null when the source doesn't say
    labels JSONB NOT NULL DEFAULT '[]'
  );
  CREATE INDEX gfi_issues_repo ON gfi_issues(repo_id);
  CREATE INDEX gfi_issues_created ON gfi_issues(created_at);
  CREATE TABLE gfi_meta (key TEXT PRIMARY KEY, value JSONB NOT NULL);
  `,
];

async function migrate(db: DB) {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)');
  const row = await db.one<{ version: number }>('SELECT version FROM schema_version');
  if (!row) await db.run('INSERT INTO schema_version (version) VALUES (0)');
  let version = row?.version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await db.tx(async (q) => {
      for (const stmt of sql.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean)) await q.run(stmt);
      await q.run('UPDATE schema_version SET version = $1', [next]);
    });
    version = next;
  }
}

// ---------- drivers ----------

async function openPostgres(url: string): Promise<DB> {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_SIZE ?? 10),
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30_000,
    // managed hosts (Neon, Render…) require TLS with verified certificates; local servers usually don't use TLS.
    // DATABASE_SSL_INSECURE=1 accepts self-signed certificates (only for hosts that need it).
    ssl: /sslmode=disable|localhost|127\.0\.0\.1/.test(url)
      ? undefined
      : { rejectUnauthorized: process.env.DATABASE_SSL_INSECURE !== '1' },
  });
  const base = wrap((sql, params) => pool.query(sql, params as unknown[]));
  return {
    ...base,
    kind: 'postgres',
    exec: async (sql) => {
      await pool.query(sql);
    },
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const out = await fn(wrap((sql, params) => client.query(sql, params as unknown[])));
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

async function openPglite(dir: string): Promise<DB> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dir !== ':memory:') fs.mkdirSync(path.dirname(dir), { recursive: true });
  const pg = dir === ':memory:' ? new PGlite() : new PGlite(dir);
  await pg.waitReady;
  const base = wrap((sql, params) => pg.query(sql, params as unknown[]) as Promise<RawResult>);
  return {
    ...base,
    kind: 'pglite',
    exec: async (sql) => {
      await pg.exec(sql);
    },
    tx: (fn) => pg.transaction((t) => fn(wrap((sql, params) => t.query(sql, params as unknown[]) as Promise<RawResult>))),
    close: () => pg.close(),
  };
}

/** Open the database: Postgres when a URL is given, otherwise embedded PGlite. */
export async function openDatabase(opts: { url?: string; path?: string } | string): Promise<DB> {
  const { url, path: dir } = typeof opts === 'string' ? { url: undefined, path: opts } : opts;
  const db = url ? await openPostgres(url) : await openPglite(dir ?? ':memory:');
  await migrate(db);
  return db;
}

/** Readiness probe: a trivial query with measured latency. */
export async function pingDatabase(db: DB): Promise<{ ok: boolean; latencyMs: number }> {
  const start = performance.now();
  try {
    await db.one('SELECT 1');
    return { ok: true, latencyMs: Math.round((performance.now() - start) * 100) / 100 };
  } catch {
    return { ok: false, latencyMs: Math.round((performance.now() - start) * 100) / 100 };
  }
}

export const now = () => new Date().toISOString();

/** JSONB columns arrive parsed from both drivers; tolerate strings just in case. */
export const json = <T>(v: unknown): T => (typeof v === 'string' ? (JSON.parse(v) as T) : (v as T));
