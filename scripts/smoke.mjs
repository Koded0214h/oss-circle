#!/usr/bin/env node
// Deployment smoke test: node scripts/smoke.mjs https://your-domain
// Checks liveness, readiness, the SPA shell with meta tags, and a public API route.

const base = (process.argv[2] ?? process.env.SMOKE_URL ?? 'http://localhost:8787').replace(/\/$/, '');
let failed = 0;

async function check(name, fn) {
  const start = performance.now();
  try {
    await fn();
    console.log(`ok   ${name} (${Math.round(performance.now() - start)}ms)`);
  } catch (err) {
    failed++;
    console.log(`FAIL ${name}: ${err.message}`);
  }
}

const get = (path) => fetch(base + path, { signal: AbortSignal.timeout(5000) });
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

await check('GET /healthz returns 200', async () => {
  const res = await get('/healthz');
  assert(res.status === 200, `status ${res.status}`);
  assert(res.headers.get('x-request-id'), 'missing X-Request-Id header');
});

await check('GET /readyz returns 200 with database connected', async () => {
  const res = await get('/readyz');
  const body = await res.json();
  assert(res.status === 200, `status ${res.status}: ${JSON.stringify(body)}`);
  assert(body.database?.connected === true, 'database not connected');
});

await check('GET / serves the app with share metadata', async () => {
  const res = await get('/');
  const html = await res.text();
  assert(res.status === 200, `status ${res.status}`);
  assert(html.includes('og:title') && html.includes('og:image'), 'missing Open Graph tags');
  assert(html.includes('<div id="root">'), 'missing app root');
});

await check('GET /api/projects returns a directory listing', async () => {
  const res = await get('/api/projects');
  const body = await res.json();
  assert(res.status === 200 && Array.isArray(body.items), `status ${res.status}`);
});

await check('GET /api/admin/submissions requires auth', async () => {
  const res = await get('/api/admin/submissions');
  assert(res.status === 401, `expected 401, got ${res.status}`);
});

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
