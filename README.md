# OSS Circle — OSS Circle

A directory connecting open-source projects with developers who want to contribute to them. Built from [PRD.md](PRD.md).

**Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 on the front end; one Node 24 service (Hono, built-in SQLite, Zod) serving the API, the built front end, per-page share metadata, and uploaded logos.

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
| `npm run dev:demo` | Same, but on a separate `data/demo.db` filled with clearly fictional demo content |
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

SQLite at `DATABASE_PATH` (default `data/oss-hub.db`), with migrations applied on start. Uploads go to `UPLOAD_DIR`. In production, put both on persistent storage and back up the database file.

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
| Runtime identity | _e.g. container `oss-hub` built from `Dockerfile`_ |
| Domain | _TBD_ |
| Liveness URL | `https://<domain>/healthz` |
| Readiness URL | `https://<domain>/readyz` |
| KodedLabs service ID | _TBD: required_ |
| Ingestion token provisioning | _TBD: runtime secret store_ |
| Reporting interval | 60 s |
| Owner | _TBD_ |
| Rollback command | _TBD: e.g. redeploy previous image tag_ |

Before go-live, confirm in staging:

- KodedLabs discovers the runtime.
- `/healthz` passes.
- Telemetry arrives.
- Logs are readable.
- `npm run smoke -- https://<staging-domain>` passes.
- Stop, start and restart drain cleanly.
