/**
 * Good first issues feed.
 *
 * Two sources, picked automatically:
 *  - GitHub (when GITHUB_TOKEN is set): mirrors the goodfirstissue.dev pipeline
 *    (github.com/DeepSourceCorp/good-first-issue, MIT). Their curated repository
 *    list and labels, skipping archived or inactive repositories, keeping each
 *    repository's newest open issues carrying any of those labels. Published OSS
 *    Circle projects are included too. Fresh, and includes labels and assignment.
 *  - goodfirstissue.dev snapshot (no token): imports the dataset their site
 *    publishes in its JavaScript bundle. Only as fresh as their last deploy, has
 *    no labels or assignment info, and may break if their build changes.
 *
 * Results go into Postgres so page requests never call GitHub.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DB, Queryable } from '../db.ts';
import { json, now } from '../db.ts';
import { log, errorType } from '../observability/logger.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SNAPSHOT = JSON.parse(fs.readFileSync(path.join(HERE, 'goodfirstissue-snapshot.json'), 'utf8')) as {
  labels: string[];
  repositories: string[];
};

const UPSTREAM_RAW = 'https://raw.githubusercontent.com/DeepSourceCorp/good-first-issue/master/data';
const SITE = 'https://goodfirstissue.dev';
const GRAPHQL = 'https://api.github.com/graphql';
const BATCH = 40; // repositories per GraphQL query
const ISSUES_PER_REPO = 10;
const MAX_INACTIVITY_DAYS = 90;
const REQUEST_TIMEOUT_MS = 20_000;

export type FeedSource = 'github' | 'goodfirstissue.dev';

export interface SyncDeps {
  db: DB;
  token: string;
  fetchImpl?: typeof fetch;
}

export interface SyncResult {
  ok: boolean;
  source: FeedSource;
  repos: number;
  issues: number;
  skipped: number;
  durationMs: number;
  error?: string;
}

/** Normalised shape both sources produce before storage. */
interface RepoRecord {
  id: string;
  fullName: string;
  description: string;
  url: string;
  stars: number;
  language: string;
  pushedAt: string;
  onHub: boolean;
  issues: {
    id: string;
    number: number;
    title: string;
    url: string;
    createdAt: string;
    comments: number;
    assigned: boolean | null;
    labels: { name: string; color: string }[];
  }[];
}

// ---------- meta ----------

async function setMeta(db: Queryable, key: string, value: unknown) {
  await db.run('INSERT INTO gfi_meta (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [key, JSON.stringify(value)]);
}

export async function getMeta<T>(db: Queryable, key: string): Promise<T | null> {
  const row = await db.one<{ value: unknown }>('SELECT value FROM gfi_meta WHERE key = $1', [key]);
  return row ? json<T>(row.value) : null;
}

// ---------- source 1: GitHub ----------

const REPO_RE = /github\.com\/([\w.-]+)\/([\w.-]+)/g;

/** The latest upstream repository list and labels, falling back to the bundled copy. */
export async function loadSource(fetchImpl: typeof fetch = fetch) {
  try {
    const [toml, labels] = await Promise.all([
      fetchImpl(`${UPSTREAM_RAW}/repositories.toml`, { signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`status ${r.status}`)))),
      fetchImpl(`${UPSTREAM_RAW}/labels.json`, { signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`)))),
    ]);
    const repos = [...new Set([...String(toml).matchAll(REPO_RE)].map((m) => `${m[1]}/${m[2]}`))];
    const labelList = (labels as { labels?: unknown }).labels;
    if (repos.length > 50 && Array.isArray(labelList) && labelList.length) return { repositories: repos, labels: labelList.map(String), from: 'upstream' as const };
    throw new Error('upstream data looked incomplete');
  } catch (err) {
    log.warn('Using bundled goodfirstissue.dev repository list', { errorType: errorType(err) });
    return { repositories: SNAPSHOT.repositories, labels: SNAPSHOT.labels, from: 'bundled' as const };
  }
}

/** owner/name pairs for published OSS Circle projects hosted on GitHub. */
async function hubRepos(db: Queryable): Promise<string[]> {
  const rows = await db.all<{ url: string | null }>("SELECT data->>'repositoryUrl' AS url FROM projects WHERE visibility = 'published'");
  const out: string[] = [];
  for (const r of rows) {
    const m = /github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(r.url ?? '');
    if (m) out.push(`${m[1]}/${m[2]}`);
  }
  return out;
}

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
      const body = (await res.json()) as {
        data?: Record<string, unknown> & { rateLimit?: { remaining: number; resetAt: string } };
        errors?: { message: string }[];
      };
      if (!body.data) throw new Error(body.errors?.[0]?.message ?? 'empty GraphQL response');
      // missing or renamed repositories come back as null alongside NOT_FOUND errors; that's fine
      const repoData = Object.entries(body.data)
        .filter(([k]) => /^r\d+$/.test(k))
        .map(([, v]) => v as GqlRepo | null)
        .filter((v): v is GqlRepo => !!v);
      return { repos: repoData, rateLimit: body.data.rateLimit };
    } catch (err) {
      if ((err as { fatal?: boolean }).fatal || attempt === 3) throw err;
      log.warn('GitHub batch failed; retrying', { errorType: errorType(err), attempt });
      await new Promise((r) => setTimeout(r, 2000 * 2 ** (attempt - 1) + Math.random() * 1000));
    }
  }
  throw new Error('unreachable');
}

async function fromGithub(db: DB, token: string, fetchImpl: typeof fetch) {
  const source = await loadSource(fetchImpl);
  const onHub = new Set((await hubRepos(db)).map((r) => r.toLowerCase()));
  const all = [...new Set([...source.repositories, ...onHub].map((r) => r.trim()).filter(Boolean))];
  const cutoff = Date.now() - MAX_INACTIVITY_DAYS * 864e5;
  const kept: RepoRecord[] = [];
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
      kept.push({
        id: r.id,
        fullName: r.nameWithOwner,
        description: r.description ?? '',
        url: r.url,
        stars: r.stargazerCount,
        language: r.primaryLanguage?.name ?? '',
        pushedAt: r.pushedAt ?? '',
        onHub: hub,
        issues: r.issues.nodes.map((n) => ({
          id: n.id,
          number: n.number,
          title: n.title,
          url: n.url,
          createdAt: n.createdAt,
          comments: n.comments.totalCount,
          assigned: n.assignees.totalCount > 0,
          labels: n.labels.nodes.map((l) => ({ name: l.name, color: l.color })),
        })),
      });
    }
    if (rateLimit && rateLimit.remaining < 50) {
      const wait = Math.max(0, Date.parse(rateLimit.resetAt) - Date.now()) + 2000;
      log.warn('GitHub rate limit low; pausing sync', { remaining: rateLimit.remaining, waitMs: wait });
      await new Promise((r) => setTimeout(r, Math.min(wait, 15 * 60_000)));
    }
  }
  return { kept, skipped };
}

// ---------- source 2: goodfirstissue.dev snapshot ----------

interface SiteRepo {
  name: string;
  owner: string;
  description: string;
  language: string;
  url: string;
  stars: number;
  last_modified: string;
  id: string;
  issues: { title: string; url: string; number: number; comments_count: number; created_at: string }[];
}

/** Decode a single-quoted JavaScript string literal starting just after the opening quote. */
function readJsString(src: string, start: number): string {
  let out = '';
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === "'") return out;
    if (c !== '\\') {
      out += c;
      continue;
    }
    const n = src[++i];
    if (n === 'u') {
      out += String.fromCharCode(parseInt(src.slice(i + 1, i + 5), 16));
      i += 4;
    } else if (n === 'x') {
      out += String.fromCharCode(parseInt(src.slice(i + 1, i + 3), 16));
      i += 2;
    } else out += ({ n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' } as Record<string, string>)[n] ?? n;
  }
  throw new Error('unterminated string in goodfirstissue.dev bundle');
}

/** Pull the dataset goodfirstissue.dev ships inside its JavaScript bundle. */
export async function loadSiteSnapshot(fetchImpl: typeof fetch = fetch): Promise<SiteRepo[]> {
  const html = await fetchImpl(SITE, { signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'oss-circle' } }).then((r) =>
    r.ok ? r.text() : Promise.reject(new Error(`goodfirstissue.dev status ${r.status}`)),
  );
  const scripts = [...new Set([...html.matchAll(/["'](\/_nuxt\/[\w.-]+\.js)["']/g)].map((m) => m[1]))];
  const marker = `JSON.parse('[{"name"`;
  for (const src of scripts) {
    const js = await fetchImpl(SITE + src, { signal: AbortSignal.timeout(20_000) }).then((r) => (r.ok ? r.text() : ''));
    const at = js.indexOf(marker);
    if (at < 0) continue;
    const data = JSON.parse(readJsString(js, at + "JSON.parse('".length)) as SiteRepo[];
    if (!Array.isArray(data) || !data.length || !Array.isArray(data[0].issues)) throw new Error('goodfirstissue.dev data had an unexpected shape');
    return data;
  }
  throw new Error('goodfirstissue.dev dataset not found in its bundle');
}

async function fromSite(fetchImpl: typeof fetch) {
  const data = await loadSiteSnapshot(fetchImpl);
  const kept: RepoRecord[] = data
    .filter((r) => r.owner && r.name && r.issues.length)
    .map((r) => {
      const full = `${r.owner}/${r.name}`;
      return {
        id: `gfi:${r.id || full}`,
        fullName: full,
        description: r.description ?? '',
        url: r.url || `https://github.com/${full}`,
        stars: Number(r.stars) || 0,
        language: r.language ?? '',
        pushedAt: r.last_modified ?? '',
        onHub: false,
        issues: r.issues.map((i) => ({
          id: `gfi:${i.url}`,
          number: i.number,
          title: i.title,
          url: i.url,
          createdAt: i.created_at,
          comments: Number(i.comments_count) || 0,
          assigned: null, // the snapshot doesn't say
          labels: [],
        })),
      };
    });
  return { kept, skipped: data.length - kept.length };
}

// ---------- storage ----------

async function store(db: DB, input: RepoRecord[]) {
  // sources can list a repository twice (renames, duplicate list entries): keep the first by id and by name
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const repos = input.filter((r) => {
    const name = r.fullName.toLowerCase();
    if (seenIds.has(r.id) || seenNames.has(name)) return false;
    seenIds.add(r.id);
    seenNames.add(name);
    return true;
  });
  const repoRows = repos.map((r) => {
    const [owner, name] = r.fullName.split('/');
    return {
      id: r.id,
      full_name: r.fullName,
      owner,
      name,
      description: r.description.slice(0, 400),
      url: r.url,
      stars: r.stars,
      language: r.language,
      pushed_at: r.pushedAt,
      on_hub: r.onHub,
    };
  });
  const issues = repos.flatMap((r) =>
    r.issues.map((i) => ({
      id: i.id,
      repo_id: r.id,
      number: i.number,
      title: i.title.slice(0, 300),
      url: i.url,
      created_at: i.createdAt,
      comments: i.comments,
      assigned: i.assigned,
      labels: i.labels,
    })),
  );
  // one statement per table: fast even against a remote Postgres
  await db.tx(async (q) => {
    await q.run('DELETE FROM gfi_issues');
    await q.run('DELETE FROM gfi_repos');
    await q.run(
      `INSERT INTO gfi_repos (id, full_name, owner, name, description, url, stars, language, pushed_at, on_hub)
       SELECT id, full_name, owner, name, description, url, stars, language, pushed_at, on_hub
       FROM jsonb_to_recordset($1::jsonb) AS x(id text, full_name text, owner text, name text, description text, url text, stars int, language text, pushed_at text, on_hub boolean)
       ON CONFLICT DO NOTHING`,
      [JSON.stringify(repoRows)],
    );
    await q.run(
      `INSERT INTO gfi_issues (id, repo_id, number, title, url, created_at, comments, assigned, labels)
       SELECT x.id, x.repo_id, x.number, x.title, x.url, x.created_at, x.comments, x.assigned, x.labels
       FROM jsonb_to_recordset($1::jsonb) AS x(id text, repo_id text, number int, title text, url text, created_at text, comments int, assigned boolean, labels jsonb)
       JOIN gfi_repos r ON r.id = x.repo_id
       ON CONFLICT DO NOTHING`,
      [JSON.stringify(issues)],
    );
  });
  return (await db.one<{ repos: number; issues: number }>(
    'SELECT (SELECT COUNT(*)::int FROM gfi_repos) AS repos, (SELECT COUNT(*)::int FROM gfi_issues) AS issues',
  ))!;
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
  const source: FeedSource = token ? 'github' : 'goodfirstissue.dev';
  await setMeta(db, 'status', { ...((await getMeta<object>(db, 'status')) ?? {}), state: 'running', startedAt: now() });
  log.info('Good first issues sync started', { source });
  try {
    const { kept, skipped } = token ? await fromGithub(db, token, fetchImpl) : await fromSite(fetchImpl);
    const counts = await store(db, kept);
    const result: SyncResult = { ok: true, source, repos: counts.repos, issues: counts.issues, skipped, durationMs: Date.now() - started };
    await setMeta(db, 'status', { state: 'idle', lastSyncAt: now(), ...result });
    log.info('Good first issues sync finished', { source, repos: result.repos, issues: result.issues, durationMs: result.durationMs });
    return result;
  } catch (err) {
    const result: SyncResult = {
      ok: false,
      source,
      repos: 0,
      issues: 0,
      skipped: 0,
      durationMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'sync failed',
    };
    const prev = (await getMeta<Record<string, unknown>>(db, 'status')) ?? {};
    await setMeta(db, 'status', { ...prev, state: 'failed', lastError: result.error, lastErrorAt: now() });
    log.error('Good first issues sync failed', { source, errorType: errorType(err) });
    return result;
  }
}

/** Sync on start when the data is stale, then on an interval. Returns a stop function. */
export function scheduleGfiSync(deps: SyncDeps, intervalHours: number) {
  if (!deps.token) log.warn('GITHUB_TOKEN not set; the issue feed will import the goodfirstissue.dev snapshot instead');
  const intervalMs = intervalHours * 3600_000;
  let first: NodeJS.Timeout | undefined;
  void getMeta<{ lastSyncAt?: string; source?: string }>(deps.db, 'status').then((status) => {
    // switching source (e.g. a token was added) counts as stale
    const wanted: FeedSource = deps.token ? 'github' : 'goodfirstissue.dev';
    const age = status?.lastSyncAt && status.source === wanted ? Date.now() - Date.parse(status.lastSyncAt) : Infinity;
    first = setTimeout(() => void syncGoodFirstIssues(deps), age > intervalMs ? 5_000 : intervalMs - age);
    first.unref();
  });
  const every = setInterval(() => void syncGoodFirstIssues(deps), intervalMs);
  every.unref();
  return () => {
    if (first) clearTimeout(first);
    clearInterval(every);
  };
}
