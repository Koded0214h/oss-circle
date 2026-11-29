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
      const filler = Array.from({ length: 60 }, (_, i) => `'github.com/filler/repo${i}',`).join('\n');
      return new Response(`repositories = [\n${repos.map((r) => `'github.com/${r.nameWithOwner}',`).join('\n')}\n${filler}\n]`);
    }
    if (url.endsWith('/labels.json')) return Response.json({ labels: ['good first issue', 'help wanted'] });
    if (url.endsWith('/graphql')) {
      calls.graphql++;
      calls.auth = String((init?.headers as Record<string, string>).Authorization);
      const query = JSON.parse(String(init?.body)).query as string;
      const data: Record<string, unknown> = { rateLimit: { remaining: 4000, resetAt: new Date().toISOString(), cost: 1 } };
      for (const m of query.matchAll(/(r\d+): repository\(owner: "([^"]+)", name: "([^"]+)"\)/g)) {
        data[m[1]] = byName.get(`${m[2]}/${m[3]}`.toLowerCase()) ?? null;
      }
      return Response.json({ data });
    }
    return new Response('not found', { status: 404 });
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

/** Fake goodfirstissue.dev: a page that references a bundle holding JSON.parse('[...]'). */
function fakeSite(data: unknown[]) {
  const literal = JSON.stringify(data).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return (async (url: string) => {
    if (url === 'https://goodfirstissue.dev') return new Response('<script src="/_nuxt/app.js"></script><link href="/_nuxt/data.js">');
    if (url.endsWith('/_nuxt/app.js')) return new Response('console.log(1)');
    if (url.endsWith('/_nuxt/data.js')) return new Response(`const x=1,Bt=JSON.parse('${literal}');export{Bt}`);
    return new Response('not found', { status: 404 });
  }) as unknown as typeof fetch;
}

describe('good first issues sync from GitHub', () => {
  it('keeps active repos with issues and skips the rest, like goodfirstissue.dev', async () => {
    const db = await openDatabase(':memory:');
    const { fetchImpl, calls } = fakeGithub([
      repo('acme/active', { issues: 3, stars: 500 }),
      repo('acme/archived', { archived: true }),
      repo('acme/stale', { pushed: 200 }),
      repo('acme/nolang', { lang: null }),
      repo('acme/noissues', { issues: 0 }),
    ]);
    const res = await syncGoodFirstIssues({ db, token: 'test-token', fetchImpl });
    expect(res).toMatchObject({ ok: true, source: 'github', repos: 1, issues: 3 });
    expect(calls.auth).toBe('Bearer test-token');
    expect(calls.graphql).toBe(2); // 65 repos in batches of 40

    const feed = await queryFeed(db, {});
    expect(feed.total).toBe(3);
    expect(feed.items[0].repo.fullName).toBe('acme/active');
    expect(feed.facets.languages).toEqual([{ value: 'TypeScript', count: 3 }]);
    expect(feed.status).toMatchObject({ state: 'idle', source: 'github' });
    expect(feed.hasLabels).toBe(true);
  });

  it('filters by label, language, search and assignment, and sorts', async () => {
    const db = await openDatabase(':memory:');
    const { fetchImpl } = fakeGithub([repo('acme/one', { issues: 4, stars: 10 }), repo('beta/two', { issues: 2, lang: 'Rust', stars: 900 })]);
    await syncGoodFirstIssues({ db, token: 't', fetchImpl });
    expect((await queryFeed(db, { language: ['Rust'] })).total).toBe(2);
    expect((await queryFeed(db, { label: 'Good First Issue' })).total).toBe(2);
    expect((await queryFeed(db, { unassigned: true })).total).toBe(4);
    expect((await queryFeed(db, { q: 'thing 3' })).total).toBe(1);
    expect((await queryFeed(db, { repo: 'beta/two' })).total).toBe(2);
    expect((await queryFeed(db, { sort: 'stars' })).items[0].repo.fullName).toBe('beta/two');
    expect((await queryFeed(db, { sort: 'quiet' })).items[0].comments).toBe(0);
  });

  it('replaces the previous snapshot and keeps old data if GitHub fails', async () => {
    const db = await openDatabase(':memory:');
    await syncGoodFirstIssues({ db, token: 't', fetchImpl: fakeGithub([repo('acme/a', { issues: 2 })]).fetchImpl });
    await syncGoodFirstIssues({ db, token: 't', fetchImpl: fakeGithub([repo('acme/b', { issues: 1 })]).fetchImpl });
    expect((await queryFeed(db, {})).items.map((i) => i.repo.fullName)).toEqual(['acme/b']);

    const ok = fakeGithub([]).fetchImpl;
    const broken = (async (url: string, init?: RequestInit) =>
      url.endsWith('/graphql') ? new Response('nope', { status: 401 }) : ok(url, init)) as unknown as typeof fetch;
    const res = await syncGoodFirstIssues({ db, token: 'bad', fetchImpl: broken });
    expect(res.ok).toBe(false);
    const after = await queryFeed(db, {});
    expect(after.total).toBe(1); // previous data survives
    expect(after.status).toMatchObject({ state: 'failed' });
  });
});

describe('goodfirstissue.dev snapshot fallback (no token)', () => {
  it('imports the dataset from their bundle, including tricky escapes', async () => {
    const db = await openDatabase(':memory:');
    const fetchImpl = fakeSite([
      {
        name: 'widget',
        owner: 'acme',
        description: "It's a \"widget\" \\ thing",
        language: 'Go',
        url: 'https://github.com/acme/widget',
        stars: 1234,
        last_modified: daysAgo(1),
        id: '42',
        issues: [
          { title: "Fix O'Brien's \"quote\" bug", url: 'https://github.com/acme/widget/issues/7', number: 7, comments_count: 2, created_at: daysAgo(2) },
          { title: 'Second', url: 'https://github.com/acme/widget/issues/8', number: 8, comments_count: 0, created_at: daysAgo(1) },
        ],
      },
      { name: 'empty', owner: 'acme', description: '', language: 'Go', url: '', stars: 1, last_modified: daysAgo(1), id: '43', issues: [] },
      // the real dataset lists some repositories twice under the same id (e.g. after a rename)
      {
        name: 'widget-renamed',
        owner: 'acme',
        description: 'dupe',
        language: 'Go',
        url: 'https://github.com/acme/widget-renamed',
        stars: 1,
        last_modified: daysAgo(1),
        id: '42',
        issues: [{ title: 'Dupe', url: 'https://github.com/acme/widget/issues/7', number: 7, comments_count: 0, created_at: daysAgo(2) }],
      },
    ]);
    const res = await syncGoodFirstIssues({ db, token: '', fetchImpl });
    expect(res).toMatchObject({ ok: true, source: 'goodfirstissue.dev', repos: 1, issues: 2 });
    const feed = await queryFeed(db, { sort: 'newest' });
    expect(feed.items[1].title).toBe(`Fix O'Brien's "quote" bug`);
    expect(feed.items[0].repo.description).toBe(`It's a "widget" \\ thing`);
    expect(feed.items[0].assigned).toBeNull(); // unknown from the snapshot
    expect(feed.hasLabels).toBe(false);
    expect(feed.status).toMatchObject({ source: 'goodfirstissue.dev' });
  });

  it('fails cleanly when the bundle no longer contains the data', async () => {
    const db = await openDatabase(':memory:');
    const fetchImpl = (async (url: string) =>
      url === 'https://goodfirstissue.dev' ? new Response('<script src="/_nuxt/a.js"></script>') : new Response('nothing here')) as unknown as typeof fetch;
    const res = await syncGoodFirstIssues({ db, token: '', fetchImpl });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/not found/);
  });
});

describe('feed API', () => {
  it('serves the feed publicly and lets admins trigger a sync', async () => {
    const { fetchImpl } = fakeGithub([repo('acme/api', { issues: 2 })]);
    const { app } = await makeApp({ githubToken: 'admin-token', gfiFetch: fetchImpl });
    const h = adminHeaders(await adminCookie(app));
    expect((await app.request('/api/admin/issues/sync?wait=1', { method: 'POST' })).status).toBe(401);
    const res = await app.request('/api/admin/issues/sync?wait=1', { method: 'POST', headers: h });
    expect(await res.json()).toMatchObject({ ok: true, issues: 2 });
    const feed = await (await app.request('/api/issues?language=TypeScript&sort=newest')).json();
    expect(feed.total).toBe(2);
    expect(feed.attribution.name).toBe('goodfirstissue.dev');
  });
});
