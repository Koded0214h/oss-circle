import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type DB = DatabaseSync;

const MIGRATIONS: string[] = [
  `
  CREATE TABLE submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_name TEXT NOT NULL,
    submission_data TEXT NOT NULL,
    submitter_name TEXT NOT NULL,
    submitter_email TEXT NOT NULL,
    submitter_github TEXT NOT NULL,
    submission_status TEXT NOT NULL DEFAULT 'pending_review',
    reviewer_notes TEXT NOT NULL DEFAULT '',
    logo_path TEXT NOT NULL DEFAULT '',
    repo_check TEXT NOT NULL DEFAULT '{}',
    project_id INTEGER,
    submitted_at TEXT NOT NULL,
    reviewed_at TEXT,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX submissions_status ON submissions(submission_status);

  CREATE TABLE review_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,          -- note | status | info_request | email
    body TEXT NOT NULL DEFAULT '',
    from_status TEXT,
    to_status TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX review_events_submission ON review_events(submission_id);

  CREATE TABLE projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'draft',  -- draft | published | unlisted
    featured INTEGER NOT NULL DEFAULT 0,
    data TEXT NOT NULL,
    submission_id INTEGER REFERENCES submissions(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT
  );
  CREATE INDEX projects_visibility ON projects(visibility);

  CREATE TABLE opportunities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
  // good first issues feed (see server/gfi/sync.ts)
  `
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
    on_hub INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE gfi_issues (
    id TEXT PRIMARY KEY,
    repo_id TEXT NOT NULL REFERENCES gfi_repos(id) ON DELETE CASCADE,
    number INTEGER NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    created_at TEXT NOT NULL,
    comments INTEGER NOT NULL DEFAULT 0,
    assigned INTEGER NOT NULL DEFAULT 0,
    labels TEXT NOT NULL DEFAULT '[]'
  );
  CREATE INDEX gfi_issues_repo ON gfi_issues(repo_id);
  CREATE INDEX gfi_issues_created ON gfi_issues(created_at);
  CREATE TABLE gfi_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `,
];

export function openDatabase(file: string): DB {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
  migrate(db);
  return db;
}

function migrate(db: DB) {
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)');
  const row = db.prepare('SELECT version FROM schema_version').get() as { version: number } | undefined;
  let version = row?.version ?? 0;
  if (!row) db.prepare('INSERT INTO schema_version (version) VALUES (0)').run();
  while (version < MIGRATIONS.length) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[version]);
      version++;
      db.prepare('UPDATE schema_version SET version = ?').run(version);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

/** Readiness probe: a trivial query with measured latency. */
export function pingDatabase(db: DB): { ok: boolean; latencyMs: number } {
  const start = performance.now();
  try {
    db.prepare('SELECT 1').get();
    return { ok: true, latencyMs: Math.round((performance.now() - start) * 100) / 100 };
  } catch {
    return { ok: false, latencyMs: Math.round((performance.now() - start) * 100) / 100 };
  }
}

export function tx<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export const now = () => new Date().toISOString();
