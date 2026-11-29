import { describe, expect, it } from 'vitest';
import { adminCookie, adminHeaders, json, makeApp, validSubmission } from './helpers.ts';

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

describe('project submission', () => {
  it('rejects invalid input with field-level errors', async () => {
    const { app } = await makeApp();
    const res = await app.request(
      '/api/submissions',
      json(validSubmission({ repositoryUrl: 'https://gitlab.com/x/y', submitterEmail: 'nope', confirmPublic: false })),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(Object.keys(body.fields)).toEqual(expect.arrayContaining(['repositoryUrl', 'submitterEmail', 'confirmPublic']));
  });

  it('rejects repositories GitHub reports as missing or private', async () => {
    const { app } = await makeApp({ repo: { exists: false, isPublic: false } });
    const res = await app.request('/api/submissions', json(validSubmission()));
    expect(res.status).toBe(422);
    expect((await res.json()).fields.repositoryUrl).toMatch(/public repository/);
  });

  it('accepts unverified repos when GitHub cannot be reached', async () => {
    const { app } = await makeApp({ repo: { verified: false, exists: undefined, isPublic: undefined, reason: 'TimeoutError' } });
    const res = await app.request('/api/submissions', json(validSubmission()));
    expect(res.status).toBe(201);
  });

  it('stores a valid submission as pending and emails the maintainer', async () => {
    const { app, db, sent } = await makeApp();
    const res = await app.request('/api/submissions', json(validSubmission()));
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ status: 'pending_review' });
    const row = (await db.one<{ submission_status: string }>('SELECT submission_status FROM submissions'))!;
    expect(row.submission_status).toBe('pending_review');
    expect(sent[0].to).toBe('ada@example.com');
    // nothing is public before review
    expect((await (await app.request('/api/projects')).json()).total).toBe(0);
  });

  it('accepts a multipart submission with a logo and rejects disguised files', async () => {
    const { app } = await makeApp();
    const form = new FormData();
    form.set('payload', JSON.stringify(validSubmission()));
    form.set('logo', new File([PNG_1PX], 'logo.png', { type: 'image/png' }));
    let res = await app.request('/api/submissions', { method: 'POST', body: form });
    expect(res.status).toBe(201);

    const bad = new FormData();
    bad.set('payload', JSON.stringify(validSubmission()));
    bad.set('logo', new File(['<svg onload="alert(1)"></svg>'], 'logo.svg', { type: 'image/svg+xml' }));
    res = await app.request('/api/submissions', { method: 'POST', body: bad });
    expect(res.status).toBe(422);
    expect((await res.json()).fields.logo).toMatch(/SVG/);
  });

  it('silently drops honeypot submissions', async () => {
    const { app, db } = await makeApp();
    const res = await app.request('/api/submissions', json({ ...validSubmission(), company: 'spam inc' }));
    expect(res.status).toBe(201);
    expect((await db.one<{ n: number }>('SELECT COUNT(*)::int AS n FROM submissions'))!.n).toBe(0);
  });
});

describe('admin review workflow', () => {
  it('blocks unauthenticated and cross-site admin requests', async () => {
    const { app } = await makeApp();
    expect((await app.request('/api/admin/submissions')).status).toBe(401);
    expect((await app.request('/api/admin/login', json({ password: 'wrong' }))).status).toBe(401);
    const cookie = await adminCookie(app);
    const res = await app.request('/api/admin/submissions/1/status', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'approved' }),
    });
    expect(res.status).toBe(403);
  });

  it('takes a submission from pending to published to unlisted', async () => {
    const { app, sent } = await makeApp();
    await app.request('/api/submissions', json(validSubmission()));
    const cookie = await adminCookie(app);
    const h = adminHeaders(cookie);

    let res = await app.request('/api/admin/submissions/1/status', { method: 'POST', headers: h, body: JSON.stringify({ status: 'needs_info' }) });
    expect(res.status).toBe(422); // a message is required

    res = await app.request('/api/admin/submissions/1/status', {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ status: 'needs_info', message: 'Please add a licence file.' }),
    });
    expect(res.status).toBe(200);
    expect(sent.at(-1)!.text).toContain('Please add a licence file.');

    res = await app.request('/api/admin/submissions/1/notes', { method: 'POST', headers: h, body: JSON.stringify({ note: 'Licence added.' }) });
    expect((await res.json()).reviewerNotes).toContain('Licence added.');

    res = await app.request('/api/admin/submissions/1/status', { method: 'POST', headers: h, body: JSON.stringify({ status: 'approved' }) });
    const approved = await res.json();
    expect(approved.status).toBe('approved');
    expect(approved.projectId).toBe(1);
    expect(sent.at(-1)!.subject).toMatch(/Approved/);

    // approved but not yet published: still hidden
    expect((await app.request('/api/projects/lantern')).status).toBe(404);

    // reviewer sets difficulty, then publishes
    const project = await (await app.request('/api/admin/projects/1', { headers: h })).json();
    expect(project.difficulty).toBe(''); // never inferred
    res = await app.request('/api/admin/projects/1', { method: 'PUT', headers: h, body: JSON.stringify({ ...project, difficulty: 'Beginner' }) });
    expect(res.status).toBe(200);
    res = await app.request('/api/admin/projects/1/publish', { method: 'POST', headers: h });
    expect((await res.json()).visibility).toBe('published');

    const pub = await (await app.request('/api/projects/lantern')).json();
    expect(pub.project).toMatchObject({ name: 'Lantern', difficulty: 'Beginner' });
    expect(JSON.stringify(pub)).not.toContain('ada@example.com'); // private contact never public
    const search = await (await app.request('/api/projects?q=lantern&tech=go&type=Documentation')).json();
    expect(search.total).toBe(1);
    expect(search.facets.technologies).toEqual([{ value: 'Go', count: 1 }]);

    const sub = await (await app.request('/api/admin/submissions/1', { headers: h })).json();
    expect(sub.status).toBe('published');

    await app.request('/api/admin/projects/1/unlist', { method: 'POST', headers: h });
    expect((await app.request('/api/projects/lantern')).status).toBe(404);
  });
});

describe('opportunities', () => {
  it('only shows verified entries and closes them after the deadline', async () => {
    const { app } = await makeApp();
    const h = adminHeaders(await adminCookie(app));
    const base = {
      title: 'Programme',
      organisation: 'Org',
      description: 'A programme.',
      category: 'Mentorship programme',
      applicationUrl: 'https://example.org/apply',
      status: 'open',
    };
    await app.request('/api/admin/opportunities', { method: 'POST', headers: h, body: JSON.stringify({ ...base, verified: true, deadline: '2000-01-01' }) });
    await app.request('/api/admin/opportunities', { method: 'POST', headers: h, body: JSON.stringify({ ...base, verified: false }) });
    const { items } = await (await app.request('/api/opportunities')).json();
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe('closed');
  });
});
