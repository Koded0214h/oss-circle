/**
 * Good first issues feed.
 *
 * Mirrors the goodfirstissue.dev pipeline (github.com/DeepSourceCorp/good-first-issue,
 * MIT): take their curated repository list and label set, skip archived or
 * inactive repositories, and keep each repository's newest open issues that
 * carry any of those labels. Published OSS Circle projects are included too.
 *
 * Data comes from the GitHub GraphQL API in batches, needs GITHUB_TOKEN, and is
 * stored in SQLite so the site never calls GitHub during a page request.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DB } from '../db.ts';
import { now, tx } from '../db.ts';
import { log, errorType } from '../observability/logger.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SNAPSHOT = JSON.parse(fs.readFileSync(path.join(HERE, 'goodfirstissue-snapshot.json'), 'utf8')) as {
  labels: string[];
  repositories: string[];
};

const UPSTREAM_RAW = 'https://raw.githubusercontent.com/DeepSourceCorp/good-first-issue/master/data';
const GRAPHQL = 'https://api.github.com/graphql';
const BATCH = 40; // repositories per GraphQL query
const ISSUES_PER_REPO = 10;
const MAX_INACTIVITY_DAYS = 90;
const REQUEST_TIMEOUT_MS = 20_000;

export interface SyncDeps {
  db: DB;
  token: string;
  fetchImpl?: typeof fetch;
}

export interface SyncResult {
  ok: boolean;
  repos: number;
  issues: number;
  skipped: number;
  durationMs: number;
  error?: string;
}

// ---------- meta ----------

function setMeta(db: DB, key: string, value: unknown) {
  db.prepare('INSERT INTO gfi_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
}

export function getMeta<T>(db: DB, key: string): T | null {
  const row = db.prepare('SELECT value FROM gfi_meta WHERE key = ?').get(key) as { value: string } | undefined;
  return row ? (JSON.parse(row.value) as T) : null;
}

// ---------- sources ----------

const REPO_RE = /github\.com\/([\w.-]+)\/([\w.-]+)/g;

/** The latest upstream repository list and labels, falling back to the bundled snapshot. */
export async function loadSource(fetchImpl: typeof fetch = fetch) {
  try {
    const [toml, labels] = await Promise.all([
      fetchImpl(`${UPSTREAM_RAW}/repositories.toml`, { signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`status ${r.status}`)))),
      fetchImpl(`${UPSTREAM_RAW}/labels.json`, { signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`)))),
    ]);
    const repos = [...new Set([...String(toml).matchAll(REPO_RE)].map((m) => `${m[1]}/${m[2]}`))];
    const labelList = (labels as { labels?: unknown }).labels;
    if (repos.length > 50 && Array.isArray(labelList) && labelList.length) {
      return { repositories: repos, labels: labelList.map(String), from: 'upstream' as const };
    }
    throw new Error('upstream data looked incomplete');
  } catch (err) {
    log.warn('Using bundled goodfirstissue.dev snapshot', { errorType: errorType(err) });
    return { repositories: SNAPSHOT.repositories, labels: SNAPSHOT.labels, from: 'snapshot' as const };
  }
}

/** owner/name pairs for published OSS Circle projects hosted on GitHub. */
function hubRepos(db: DB): string[] {
  const rows = db.prepare("SELECT data FROM projects WHERE visibility = 'published'").all() as { data: string }[];
  const out: string[] = [];
  for (const r of rows) {
    const m = /github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec((JSON.parse(r.data) as { repositoryUrl?: string }).repositoryUrl ?? '');
    if (m) out.push(`${m[1]}/${m[2]}`);
  }
  return out;
}

// ---------- GitHub ----------

interface GqlRepo {
  id: string;
  nameWithOwner: string;
  description: string | null;
  url: string;
  stargazerCount: number;
  isArchived: boolean;
  pushedAt: string | null;
  primaryLanguage: { name: string } | null;
  issues: {
    nodes: {
      id: string;
      number: number;
      title: string;
      url: string;
      createdAt: string;
      comments: { totalCount: number };
      assignees: { totalCount: number };
      labels: { nodes: { name: string; color: string }[] };
    }[];
  };
}

function buildQuery(repos: string[], labels: string[]) {
  const fields = repos
    .map((full, i) => {
      const [owner, name] = full.split('/');
      return `r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { ...R }`;
    })
    .join('\n');
  return `query {
${fields}
rateLimit { remaining resetAt cost }
}
fragment R on Repository {
  id nameWithOwner description url stargazerCount isArchived pushedAt
  primaryLanguage { name }
  issues(states: OPEN, labels: ${JSON.stringify(labels)}, first: ${ISSUES_PER_REPO}, orderBy: { field: CREATED_AT, direction: DESC }) {
    nodes { id number title url createdAt comments { totalCount } assignees { totalCount } labels(first: 8) { nodes { name color } } }
  }
}`;
}

async function queryBatch(repos: string[], labels: string[], token: string, fetchImpl: typeof fetch) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetchImpl(GRAPHQL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'oss-circle' },
        body: JSON.stringify({ query: buildQuery(repos, labels) }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.status === 401) throw Object.assign(new Error('GitHub rejected the token'), { fatal: true });
      if (res.status === 403 || res.status === 429 || res.status >= 500) throw new Error(`GitHub status ${res.status}`);
      const body = (await res.json()) as { data?: Record<string, GqlRepo | null> & { rateLimit?: { remaining: number; resetAt: string } }; errors?: { type?: string; message: string }[] };
      if (!body.data) throw new Error(body.errors?.[0]?.message ?? 'empty GraphQL response');
      // missing or renamed repositories come back as null alongside NOT_FOUND errors; that's fine
      const repoData = Object.entries(body.data)
        .filter(([k]) => /^r\d+$/.test(k))
        .map(([, v]) => v as GqlRepo | null)
        .filter((v): v is GqlRepo => !!v);
      return { repos: repoData, rateLimit: body.data.rateLimit };
    } catch (err) {
      if ((err as { fatal?: boolean }).fatal || attempt === 3) throw err;
      const wait = 2000 * 2 ** (attempt - 1) + Math.random() * 1000;
      log.warn('GitHub batch failed; retrying', { errorType: errorType(err), attempt });
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw new Error('unreachable');
}

// ---------- sync ----------

let running: Promise<SyncResult> | null = null;

export function syncInProgress() {
  return running !== null;
}

/** Run one full sync. Concurrent calls share the same run. */
export function syncGoodFirstIssues(deps: SyncDeps): Promise<SyncResult> {
  if (running) return running;
  running = doSync(deps).finally(() => {
    running = null;
  });
  return running;
}

async function doSync({ db, token, fetchImpl = fetch }: SyncDeps): Promise<SyncResult> {
  const started = Date.now();
  if (!token) return { ok: false, repos: 0, issues: 0, skipped: 0, durationMs: 0, error: 'GITHUB_TOKEN is not configured' };
  setMeta(db, 'status', { state: 'running', startedAt: now() });
  log.info('Good first issues sync started');
  try {
    const source = await loadSource(fetchImpl);
    const onHub = new Set(hubRepos(db).map((r) => r.toLowerCase()));
    const all = [...new Set([...source.repositories, ...onHub].map((r) => r.trim()).filter(Boolean))];
    const cutoff = Date.now() - MAX_INACTIVITY_DAYS * 864e5;

    const kept: GqlRepo[] = [];
    let skipped = 0;
    for (let i = 0; i < all.length; i += BATCH) {
      const chunk = all.slice(i, i + BATCH);
      const { repos, rateLimit } = await queryBatch(chunk, source.labels, token, fetchImpl);
      skipped += chunk.length - repos.length; // not found, renamed or private
      for (const r of repos) {
        const hub = onHub.has(r.nameWithOwner.toLowerCase());
        const active = r.pushedAt && Date.parse(r.pushedAt) >= cutoff;
        // same rules as goodfirstissue.dev; hub projects are always kept so their pages stay accurate
        if (!hub && (r.isArchived || !active || !r.primaryLanguage || r.issues.nodes.length === 0)) {
          skipped++;
          continue;
        }
        kept.push(r);
      }
      if (rateLimit && rateLimit.remaining < 50) {
        const wait = Math.max(0, Date.parse(rateLimit.resetAt) - Date.now()) + 2000;
        log.warn('GitHub rate limit low; pausing sync', { remaining: rateLimit.remaining, waitMs: wait });
        await new Promise((r) => setTimeout(r, Math.min(wait, 15 * 60_000)));
      }
    }

    let issueCount = 0;
    tx(db, () => {
      db.exec('DELETE FROM gfi_issues; DELETE FROM gfi_repos;');
      const insRepo = db.prepare(
        'INSERT INTO gfi_repos (id, full_name, owner, name, description, url, stars, language, pushed_at, on_hub) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      );
      const insIssue = db.prepare(
        'INSERT OR IGNORE INTO gfi_issues (id, repo_id, number, title, url, created_at, comments, assigned, labels) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      );
      for (const r of kept) {
        const [owner, name] = r.nameWithOwner.split('/');
        insRepo.run(
          r.id,
          r.nameWithOwner,
          owner,
          name,
          (r.description ?? '').slice(0, 400),
          r.url,
          r.stargazerCount,
          r.primaryLanguage?.name ?? '',
          r.pushedAt ?? '',
          onHub.has(r.nameWithOwner.toLowerCase()) ? 1 : 0,
        );
        for (const i of r.issues.nodes) {
          insIssue.run(
            i.id,
            r.id,
            i.number,
            i.title.slice(0, 300),
            i.url,
            i.createdAt,
            i.comments.totalCount,
            i.assignees.totalCount > 0 ? 1 : 0,
            JSON.stringify(i.labels.nodes.map((l) => ({ name: l.name, color: l.color }))),
          );
          issueCount++;
        }
      }
    });

    const result: SyncResult = { ok: true, repos: kept.length, issues: issueCount, skipped, durationMs: Date.now() - started };
    setMeta(db, 'status', { state: 'idle', lastSyncAt: now(), source: source.from, ...result });
    log.info('Good first issues sync finished', { repos: result.repos, issues: result.issues, durationMs: result.durationMs });
    return result;
  } catch (err) {
    const result: SyncResult = { ok: false, repos: 0, issues: 0, skipped: 0, durationMs: Date.now() - started, error: err instanceof Error ? err.message : 'sync failed' };
    const prev = getMeta<Record<string, unknown>>(db, 'status') ?? {};
    setMeta(db, 'status', { ...prev, state: 'failed', lastError: result.error, lastErrorAt: now() });
    log.error('Good first issues sync failed', { errorType: errorType(err) });
    return result;
  }
}

/** Sync on start when the data is stale, then on an interval. Returns a stop function. */
export function scheduleGfiSync(deps: SyncDeps, intervalHours: number) {
  if (!deps.token) {
    log.warn('GITHUB_TOKEN not set; the good first issues feed will not sync');
    return () => {};
  }
  const intervalMs = intervalHours * 3600_000;
  const status = getMeta<{ lastSyncAt?: string }>(deps.db, 'status');
  const age = status?.lastSyncAt ? Date.now() - Date.parse(status.lastSyncAt) : Infinity;
  const first = setTimeout(() => void syncGoodFirstIssues(deps), age > intervalMs ? 5_000 : intervalMs - age);
  const every = setInterval(() => void syncGoodFirstIssues(deps), intervalMs);
  first.unref();
  every.unref();
  return () => {
    clearTimeout(first);
    clearInterval(every);
  };
}
