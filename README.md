# OSS Circle — OSS Circle

A directory connecting open-source projects with developers who want to contribute to them. Built from [PRD.md](PRD.md).

**Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 on the front end; one Node 24 service (Hono, PostgreSQL, Zod) serving the API, the built front end, per-page share metadata, and uploaded logos. Vite only builds the front end; in production `npm start` runs the Node server, which serves both.

## Run it

```sh
npm install
cp .env.example .env        # set ADMIN_PASSWORD at minimum
npm run dev                 # web on http://localhost:5173, API on :8787
```

Reviewers sign in at `/admin` with `ADMIN_PASSWORD`.

| Command | What it does |
| --- | --- |
| `npm run dev` | API (auto-restarts) and Vite dev server together |
| `npm run dev:demo` | Same, but on a separate `data/demo-pglite` database filled with clearly fictional demo content |
| `npm test` | Server tests: health, telemetry, validation, review workflow |
| `npm run typecheck` | TypeScript across server, shared and front end |
| `npm run build` | Typecheck and build the front end into `dist/` |
| `npm start` | Production server (serves `dist/` and the API on `PORT`) |
| `npm run smoke -- <url>` | Deployment smoke test against a running instance |

## What's in it

**Public pages:** landing page, Explore Projects (search, filters from real metadata, pagination, shareable URLs), project pages, a five-step submission form (saves a draft on the device; `/submit#start` opens it directly), Opportunities, About, Sprints and events (`/sprints`, `/sprints/:slug`), Privacy.

**Review workflow (`/admin`):**

1. A submission arrives as **Pending Review**. The server checks with GitHub that the repo is public and records the licence it detects.
2. Reviewers can start a review, request more information (emails the maintainer), approve or reject, and add internal notes. A history log and the PRD's review checklist sit next to each submission.
3. **Approving** creates a draft listing. Reviewers then set the difficulty (never inferred), curate issues and add getting-started links before they **Publish**. Projects can be **Unlisted** later.

Reviewers also manage opportunities (only verified ones are public, and they close automatically after the deadline) and sprints (a 7-day template with a daily schedule).

**Things the PRD asked for:**

- Landing-page stats stay hidden until there's enough real data.
- Private emails never reach public APIs or logs.
- Logos are checked by their bytes, and SVGs containing scripts are rejected. Uploads are served sandboxed.
- Submissions are rate-limited and have a honeypot field.
- Admin mutations need a SameSite=Strict session plus a custom header.

## Data

PostgreSQL. In production set `DATABASE_URL` to any Postgres (Neon, Railway, Render, Supabase…). Locally, without `DATABASE_URL`, the server runs PGlite (real Postgres compiled to WebAssembly) in `DATABASE_PATH` (default `data/pglite`), so there is nothing to install. Migrations run on start.

Tables: `submissions`, `review_events`, `projects`, `opportunities`, `events`, and the issue feed's `gfi_repos`, `gfi_issues`, `gfi_meta`. Uploaded logos go to `UPLOAD_DIR`; use persistent storage in production.

`npm run opportunities -- data/pglite` (or with `DATABASE_URL`) adds or updates the verified opportunities in `scripts/add-opportunities.ts`.

## Good first issues feed

`/issues` lists beginner-friendly issues from the curated repository list of [goodfirstissue.dev](https://goodfirstissue.dev) (MIT, DeepSource). The server syncs it on start when stale and every `GFI_SYNC_INTERVAL_HOURS` (default 6); admins can also run it from Admin → Issue feed.

- With `GITHUB_TOKEN` (read-only, public repos): live data from the GitHub GraphQL API, same filtering rules as goodfirstissue.dev, plus labels, assignment, and every published OSS Circle project.
- Without a token: imports the dataset goodfirstissue.dev publishes in its site bundle. Only as fresh as their last deploy, no labels or assignment, and dependent on their build format.

## Observability (KodedLabs contract)

| Requirement | Where |
| --- | --- |
| `GET /healthz` liveness, `GET /readyz` readiness (503 naming `database` or `shutdown`) | `server/app.ts` |
| Structured JSON logs with request ID, route, status, duration, error type; secrets, cookies, emails and bodies redacted | `server/observability/logger.ts` |
| Request count, errors, 2xx/4xx/5xx, p50/p95/p99 per 60 s window; normalised routes (`/api/projects/:slug`), no query strings, max 200 routes | `server/observability/metrics.ts` |
| Uptime, open file descriptors, thread count (Linux), event-loop lag, database latency | `server/observability/runtime.ts` |
| Async delivery to `POST ${KODEDLABS_URL}/api/v1/services/${KODEDLABS_SERVICE_ID}/metrics`, 5 s timeout, capped exponential backoff with jitter, queue capped at 5 windows | `server/observability/telemetry.ts` |
| Graceful shutdown: readiness goes to 503, in-flight requests drain, final window flushed, exit within `SHUTDOWN_TIMEOUT_MS` | `server/index.ts` |
| Health and telemetry tests; deployment smoke test | `server/test/`, `scripts/smoke.mjs` |

If the `KODEDLABS_*` variables are missing, the server logs a warning at start-up, still logs every snapshot, and sends nothing.

## Deployment handoff

Fill this in before the first deploy:

| Item | Value |
| --- | --- |
| Runtime identity | Docker container `oss-circle` (image `oss-circle:<git sha>`) on the `kodedlabs` VPS, bound to `127.0.0.1:8020`, data volume `oss-circle-data`, env in `~/oss-circle/.env.production` (mode 600) |
| Domain | `https://api.oss-circle.kodedlabs.com` (nginx + Let's Encrypt via `~/oss-circle-tls.sh`); frontend on Vercel proxies `/api` there (`vercel.json`) |
| Liveness URL | `https://api.oss-circle.kodedlabs.com/healthz` |
| Readiness URL | `https://api.oss-circle.kodedlabs.com/readyz` |
| Database | Neon Postgres (`DATABASE_URL`) |
| KodedLabs service ID | _TBD: required to enable telemetry delivery_ |
| Ingestion token provisioning | _TBD: add `KODEDLABS_*` to `.env.production`_ |
| Reporting interval | 60 s |
| Owner | KodedLabs |
| Deploy | `cd ~/oss-circle && git pull && docker build -t oss-circle:$(git rev-parse --short HEAD) -t oss-circle:latest . && docker rm -f oss-circle && docker run -d --name oss-circle --restart unless-stopped -p 127.0.0.1:8020:8787 --env-file .env.production -v oss-circle-data:/data --memory 512m oss-circle:latest` |
| Rollback command | same `docker rm -f oss-circle && docker run …` with the previous tag, e.g. `oss-circle:a5b962a`, instead of `latest` |

Before go-live, confirm in staging:

- KodedLabs discovers the runtime.
- `/healthz` passes.
- Telemetry arrives.
- Logs are readable.
- `npm run smoke -- https://<staging-domain>` passes.
- Stop, start and restart drain cleanly.
