import { Hono } from 'hono';
import { z } from 'zod';
import {
  eventSchema,
  fieldErrors,
  opportunitySchema,
  projectSchema,
  SUBMISSION_STATUSES,
} from '../../shared/schema.ts';
import type { AppDeps } from '../app.ts';
import { adminConfigured, checkPassword, clearSession, hasValidSession, issueSession, requireAdmin } from '../lib/auth.ts';
import { RateLimiter, clientIp } from '../lib/ratelimit.ts';
import { templates } from '../lib/email.ts';
import { log } from '../observability/logger.ts';
import * as repo from '../repo.ts';
import { config } from '../config.ts';
import { getMeta, syncGoodFirstIssues, syncInProgress } from '../gfi/sync.ts';

const statusChange = z.object({
  status: z.enum(SUBMISSION_STATUSES),
  message: z.string().trim().max(3000).default(''),
  notify: z.boolean().default(true),
});

const idParam = (v: string) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export function adminRoutes(deps: AppDeps) {
  const { db } = deps;
  const app = new Hono();
  const loginLimiter = new RateLimiter(config.isTest ? 1000 : 10, 15 * 60 * 1000);

  app.get('/session', (c) => c.json({ configured: adminConfigured(), authenticated: hasValidSession(c) }));

  app.post('/login', async (c) => {
    if (!adminConfigured()) return c.json({ error: 'Admin access is not configured on this server' }, 503);
    const retryAfter = loginLimiter.take(clientIp(c));
    if (retryAfter) return c.json({ error: 'Too many attempts. Try again later.' }, 429);
    const body = (await c.req.json().catch(() => ({}))) as { password?: unknown };
    if (typeof body.password !== 'string' || !checkPassword(body.password)) {
      log.warn('Admin sign-in failed', { route: '/api/admin/login' });
      return c.json({ error: 'Incorrect password' }, 401);
    }
    issueSession(c);
    return c.json({ ok: true });
  });

  app.post('/logout', (c) => {
    clearSession(c);
    return c.json({ ok: true });
  });

  app.use('/*', requireAdmin);

  // ----- submissions -----

  app.get('/submissions', async (c) => c.json({ items: await repo.listSubmissions(db, c.req.query('status') || undefined) }));

  app.get('/submissions/:id', async (c) => {
    const id = idParam(c.req.param('id'));
    const s = id && (await repo.getSubmission(db, id));
    return s ? c.json(s) : c.json({ error: 'Submission not found' }, 404);
  });

  app.post('/submissions/:id/notes', async (c) => {
    const id = idParam(c.req.param('id'));
    const body = z.object({ note: z.string().trim().min(1).max(3000) }).safeParse(await c.req.json().catch(() => null));
    if (!id || !body.success) return c.json({ error: 'Write a note first' }, 422);
    return (await repo.addReviewerNote(db, id, body.data.note)) ? c.json(await repo.getSubmission(db, id)) : c.json({ error: 'Submission not found' }, 404);
  });

  app.post('/submissions/:id/status', async (c) => {
    const id = idParam(c.req.param('id'));
    const parsed = statusChange.safeParse(await c.req.json().catch(() => null));
    if (!id || !parsed.success) return c.json({ error: 'Invalid status change' }, 422);
    const { status, message, notify } = parsed.data;
    if (status === 'needs_info' && !message) return c.json({ error: 'Describe what information you need' }, 422);
    if (status === 'published' || status === 'unlisted')
      return c.json({ error: 'Publish or unlist from the project page' }, 422);
    const contact = await repo.submissionContact(db, id);
    if (!contact) return c.json({ error: 'Submission not found' }, 404);

    const projectId = await db.tx(async (q) => {
      await repo.changeSubmissionStatus(q, id, status, message);
      return status === 'approved' ? repo.ensureProjectForSubmission(q, id) : null;
    });

    if (notify) {
      const t =
        status === 'needs_info'
          ? templates.needsInfo(contact.name, contact.project, message)
          : status === 'approved'
            ? templates.approved(contact.name, contact.project)
            : status === 'rejected'
              ? templates.rejected(contact.name, contact.project, message)
              : null;
      if (t) {
        void deps.mailer({ to: contact.email, ...t });
        await repo.addReviewEvent(db, id, 'email', t.subject);
      }
    }
    log.info('Submission status changed', { submissionId: id, toStatus: status });
    return c.json({ ...(await repo.getSubmission(db, id)), projectId });
  });

  // ----- good first issues feed -----

  app.get('/issues/status', async (c) =>
    c.json({
      configured: Boolean(deps.githubToken ?? config.githubToken),
      source: (deps.githubToken ?? config.githubToken) ? 'github' : 'goodfirstissue.dev',
      running: syncInProgress(),
      status: await getMeta(db, 'status'),
      totals: await db.one('SELECT (SELECT COUNT(*)::int FROM gfi_issues) AS issues, (SELECT COUNT(*)::int FROM gfi_repos) AS repos'),
    }),
  );

  app.post('/issues/sync', async (c) => {
    // without a token the sync imports the goodfirstissue.dev snapshot instead
    const token = deps.githubToken ?? config.githubToken;
    if (syncInProgress()) return c.json({ started: false, running: true }, 202);
    const wait = c.req.query('wait') === '1';
    const run = syncGoodFirstIssues({ db, token, fetchImpl: deps.gfiFetch });
    if (wait) return c.json(await run);
    void run;
    return c.json({ started: true }, 202);
  });

  // ----- projects -----

  app.get('/projects', async (c) => c.json({ items: await repo.listAdminProjects(db) }));

  app.get('/projects/:id', async (c) => {
    const id = idParam(c.req.param('id'));
    const p = id && (await repo.getAdminProject(db, id));
    return p ? c.json(p) : c.json({ error: 'Project not found' }, 404);
  });

  app.put('/projects/:id', async (c) => {
    const id = idParam(c.req.param('id'));
    if (!id || !(await repo.getAdminProject(db, id))) return c.json({ error: 'Project not found' }, 404);
    const parsed = projectSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Check the highlighted fields', fields: fieldErrors(parsed.error) }, 422);
    const res = await repo.updateProject(db, id, parsed.data);
    if (!res.ok) return c.json({ error: res.error, fields: { slug: res.error } }, 409);
    return c.json(await repo.getAdminProject(db, id));
  });

  for (const [path, visibility] of [
    ['publish', 'published'],
    ['unlist', 'unlisted'],
  ] as const) {
    app.post(`/projects/:id/${path}`, async (c) => {
      const id = idParam(c.req.param('id'));
      const p = id && (await repo.setProjectVisibility(db, id, visibility));
      if (!p) return c.json({ error: 'Project not found' }, 404);
      log.info(`Project ${visibility}`, { projectId: id });
      return c.json(p);
    });
  }

  // ----- opportunities -----

  app.get('/opportunities', async (c) => c.json({ items: await repo.listOpportunities(db, { publicOnly: false }) }));

  app.post('/opportunities', async (c) => {
    const parsed = opportunitySchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Check the highlighted fields', fields: fieldErrors(parsed.error) }, 422);
    return c.json({ id: await repo.saveOpportunity(db, null, parsed.data) }, 201);
  });

  app.put('/opportunities/:id', async (c) => {
    const id = idParam(c.req.param('id'));
    const parsed = opportunitySchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Check the highlighted fields', fields: fieldErrors(parsed.error) }, 422);
    return id && (await repo.saveOpportunity(db, id, parsed.data)) ? c.json({ id }) : c.json({ error: 'Opportunity not found' }, 404);
  });

  app.delete('/opportunities/:id', async (c) => {
    const id = idParam(c.req.param('id'));
    return id && (await repo.deleteRow(db, 'opportunities', id)) ? c.json({ ok: true }) : c.json({ error: 'Opportunity not found' }, 404);
  });

  // ----- events -----

  app.get('/events', async (c) => c.json({ items: await repo.listEvents(db, { publicOnly: false }) }));

  const saveEvent = async (c: any, id: number | null) => {
    const parsed = eventSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Check the highlighted fields', fields: fieldErrors(parsed.error) }, 422);
    const res = await repo.saveEvent(db, id, parsed.data);
    return res.ok ? c.json({ id: res.id }, id ? 200 : 201) : c.json({ error: res.error, fields: { slug: res.error } }, 409);
  };
  app.post('/events', (c) => saveEvent(c, null));
  app.put('/events/:id', (c) => saveEvent(c, idParam(c.req.param('id'))));
  app.delete('/events/:id', async (c) => {
    const id = idParam(c.req.param('id'));
    return id && (await repo.deleteRow(db, 'events', id)) ? c.json({ ok: true }) : c.json({ error: 'Event not found' }, 404);
  });

  return app;
}
