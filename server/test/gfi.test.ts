import { describe, expect, it } from 'vitest';
import { openDatabase } from '../db.ts';
import { syncGoodFirstIssues } from '../gfi/sync.ts';
import { queryFeed } from '../gfi/query.ts';
import { adminCookie, adminHeaders, makeApp } from './helpers.ts';

const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();

function repo(name: string, opts: Partial<{ archived: boolean; pushed: number; lang: string | null; issues: number; stars: number }> = {}) {
  const { archived = false, pushed = 3, lang = 'TypeScript', issues = 2, stars = 100 } = opts;
  return {
    id: `R_${name}`,
    nameWithOwner: name,
    description: `${name} description`,
    url: `https://github.com/${name}`,
    stargazerCount: stars,
    isArchived: archived,
    pushedAt: daysAgo(pushed),
    primaryLanguage: lang ? { name: lang } : null,
    issues: {
      nodes: Array.from({ length: issues }, (_, i) => ({
        id: `I_${name}_${i}`,
        number: i + 1,
        title: `Fix thing ${i + 1} in ${name}`,
        url: `https://github.com/${name}/issues/${i + 1}`,
        createdAt: daysAgo(i),
        comments: { totalCount: i },
        assignees: { totalCount: i === 0 ? 1 : 0 },
        labels: { nodes: [{ name: i === 0 ? 'good first issue' : 'help wanted', color: '7057ff' }] },
      })),
    },
  };
}

/** Fake GitHub: upstream list + GraphQL batches answered from a fixed set of repos. */
function fakeGithub(repos: ReturnType<typeof repo>[]) {
  const calls = { graphql: 0, auth: '' };
  const byName = new Map(repos.map((r) => [r.nameWithOwner.toLowerCase(), r]));
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    if (url.endsWith('/repositories.toml')) {
      const list = Array.from({ length: 60 }, (_, i) => `'github.com/filler/repo${i}',`).join('\n');
      return new Response(`repositories = [\n${repos.map((r) => `'github.com/${r.nameWithOwner}',`).join('\n')}\n${list}\n]`);
    }
    if (url.endsWith('/labels.json')) return Response.json({ labels: ['good first issue', 'help wanted'] });
    if (url.endsWith('/graphql')) {
      calls.graphql++;
      calls.auth = String((init?.headers as Record<string, string>).Authorization);
      const query = JSON.parse(String(init?.body)).query as string;
      const data: Record<string, unknown> = { rateLimit: { remaining: 4000, resetAt: new Date().toISOString(), cost: 1 } };
      for (const m of query.matchAll(/(r\d+): repository\(owner: "([^"]+)", name: "([^"]+)"\)/g)) {
        data[m[1]] = byName.get(`${m[2]}/${m[3]}`.toLowerCase()) ?? null; // unknown repos come back null
      }
      return Response.json({ data });
    }
    return new Response('not found', { status: 404 });
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

describe('good first issues sync', () => {
  it('keeps active repos with issues and skips the rest, like goodfirstissue.dev', async () => {
    const db = openDatabase(':memory:');
    const { fetchImpl, calls } = fakeGithub([
      repo('acme/active', { issues: 3, stars: 500 }),
      repo('acme/archived', { archived: true }),
      repo('acme/stale', { pushed: 200 }),
      repo('acme/nolang', { lang: null }),
      repo('acme/noissues', { issues: 0 }),
    ]);
    const res = await syncGoodFirstIssues({ db, token: 'test-token', fetchImpl });
    expect(res).toMatchObject({ ok: true, repos: 1, issues: 3 });
    expect(calls.auth).toBe('Bearer test-token');
    expect(calls.graphql).toBe(2); // 65 repos in batches of 40

    const feed = queryFeed(db, {});
    expect(feed.total).toBe(3);
    expect(feed.items[0].repo.fullName).toBe('acme/active');
    expect(feed.facets.languages).toEqual([{ value: 'TypeScript', count: 3 }]);
    expect(feed.status).toMatchObject({ state: 'idle', source: 'upstream' });
  });

  it('filters by label, language, search and assignment, and sorts', async () => {
    const db = openDatabase(':memory:');
    const { fetchImpl } = fakeGithub([repo('acme/one', { issues: 4, stars: 10 }), repo('beta/two', { issues: 2, lang: 'Rust', stars: 900 })]);
    await syncGoodFirstIssues({ db, token: 't', fetchImpl });
    expect(queryFeed(db, { language: ['Rust'] }).total).toBe(2);
    expect(queryFeed(db, { label: 'Good First Issue' }).total).toBe(2);
    expect(queryFeed(db, { unassigned: true }).total).toBe(4);
    expect(queryFeed(db, { q: 'thing 3' }).total).toBe(1);
    expect(queryFeed(db, { repo: 'beta/two' }).total).toBe(2);
    expect(queryFeed(db, { sort: 'stars' }).items[0].repo.fullName).toBe('beta/two');
    expect(queryFeed(db, { sort: 'quiet' }).items[0].comments).toBe(0);
  });

  it('replaces the previous snapshot and keeps old data if GitHub fails', async () => {
    const db = openDatabase(':memory:');
    await syncGoodFirstIssues({ db, token: 't', fetchImpl: fakeGithub([repo('acme/a', { issues: 2 })]).fetchImpl });
    await syncGoodFirstIssues({ db, token: 't', fetchImpl: fakeGithub([repo('acme/b', { issues: 1 })]).fetchImpl });
    expect(queryFeed(db, {}).items.map((i) => i.repo.fullName)).toEqual(['acme/b']);

    const broken = (async (url: string) =>
      url.endsWith('/graphql') ? new Response('nope', { status: 401 }) : fakeGithub([]).fetchImpl(url)) as unknown as typeof fetch;
    const res = await syncGoodFirstIssues({ db, token: 'bad', fetchImpl: broken });
    expect(res.ok).toBe(false);
    expect(queryFeed(db, {}).total).toBe(1); // previous data survives
    expect(queryFeed(db, {}).status).toMatchObject({ state: 'failed' });
  });

  it('serves the feed publicly and lets admins trigger a sync', async () => {
    const { fetchImpl } = fakeGithub([repo('acme/api', { issues: 2 })]);
    const { app } = makeApp({ githubToken: 'admin-token', gfiFetch: fetchImpl });
    const h = adminHeaders(await adminCookie(app));
    expect((await app.request('/api/admin/issues/sync?wait=1', { method: 'POST' })).status).toBe(401);
    const res = await app.request('/api/admin/issues/sync?wait=1', { method: 'POST', headers: h });
    expect(await res.json()).toMatchObject({ ok: true, issues: 2 });
    const feed = await (await app.request('/api/issues?language=TypeScript&sort=newest')).json();
    expect(feed.total).toBe(2);
    expect(feed.attribution.name).toBe('goodfirstissue.dev');
  });
});
