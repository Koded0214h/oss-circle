import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { fieldErrors, submissionSchema, LOGO_MAX_BYTES } from '../../shared/schema.ts';
import type { AppDeps } from '../app.ts';
import { config } from '../config.ts';
import { log } from '../observability/logger.ts';
import { RateLimiter, clientIp } from '../lib/ratelimit.ts';
import { saveLogo, UploadError } from '../lib/uploads.ts';
import { templates } from '../lib/email.ts';
import * as repo from '../repo.ts';
import { queryFeed } from '../gfi/query.ts';

const list = (v: string | undefined) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20) : undefined);

export function publicRoutes(deps: AppDeps) {
  const { db } = deps;
  const app = new Hono();
  const submitLimiter = new RateLimiter(config.isTest ? 1000 : 5, 60 * 60 * 1000);

  app.get('/projects', async (c) => {
    const q = c.req.query();
    return c.json(
      await repo.searchProjects(db, {
        q: q.q?.slice(0, 100),
        tech: list(q.tech),
        category: list(q.category),
        difficulty: list(q.difficulty),
        status: list(q.status),
        type: list(q.type),
        page: Number(q.page) || 1,
        pageSize: Number(q.pageSize) || 12,
      }),
    );
  });

  app.get('/projects/featured', async (c) => c.json({ items: await repo.featuredProjects(db) }));

  app.get('/projects/:slug', async (c) => {
    const project = await repo.getPublishedProject(db, c.req.param('slug'));
    if (!project) return c.json({ error: 'Project not found' }, 404);
    return c.json({ project, related: await repo.relatedProjects(db, project) });
  });

  app.get('/stats', async (c) => c.json(await repo.projectStats(db)));

  app.get('/opportunities', async (c) => c.json({ items: await repo.listOpportunities(db, { publicOnly: true }) }));

  app.get('/events', async (c) => c.json({ items: await repo.listEvents(db, { publicOnly: true }) }));

  app.get('/events/:slug', async (c) => {
    const event = await repo.getPublicEvent(db, c.req.param('slug'));
    return event ? c.json(event) : c.json({ error: 'Event not found' }, 404);
  });

  app.get('/issues', async (c) => {
    const q = c.req.query();
    const sort = (['newest', 'stars', 'quiet'] as const).find((s) => s === q.sort) ?? 'newest';
    return c.json(
      await queryFeed(db, {
        q: q.q?.slice(0, 100),
        language: list(q.language),
        label: q.label?.slice(0, 50),
        repo: q.repo?.slice(0, 140),
        sort,
        unassigned: q.unassigned === '1',
        page: Number(q.page) || 1,
        pageSize: Number(q.pageSize) || 20,
      }),
    );
  });

  app.get('/site', (c) =>
    c.json({ githubUrl: config.githubOrgUrl, contactEmail: config.contactEmail }),
  );

  app.post(
    '/submissions',
    bodyLimit({ maxSize: LOGO_MAX_BYTES + 256 * 1024, onError: (c) => c.json({ error: 'Submission is too large. Logos must be 1 MB or smaller.' }, 413) }),
    async (c) => {
      const retryAfter = submitLimiter.take(clientIp(c));
      if (retryAfter) {
        c.header('Retry-After', String(retryAfter));
        return c.json({ error: 'Too many submissions from this network. Try again later.' }, 429);
      }

      let raw: unknown;
      let logo: File | undefined;
      let honeypot = '';
      const type = c.req.header('content-type') ?? '';
      try {
        if (type.startsWith('multipart/form-data')) {
          const body = await c.req.parseBody();
          raw = JSON.parse(String(body.payload ?? '{}'));
          logo = body.logo instanceof File && body.logo.size > 0 ? body.logo : undefined;
          honeypot = String(body.company ?? '');
        } else {
          const body = (await c.req.json()) as Record<string, unknown>;
          honeypot = String(body.company ?? '');
          raw = body;
        }
      } catch {
        return c.json({ error: 'The submission could not be read. Refresh the page and try again.' }, 400);
      }

      // Spam trap: hidden field real people never fill in. Respond as if accepted.
      if (honeypot) {
        log.warn('Submission dropped by spam trap', { route: '/api/submissions' });
        return c.json({ id: 0, status: 'pending_review' }, 201);
      }

      const parsed = submissionSchema.safeParse(raw);
      if (!parsed.success) return c.json({ error: 'Check the highlighted fields', fields: fieldErrors(parsed.error) }, 422);
      const data = parsed.data;

      const repoCheck = await deps.checkRepo(data.repositoryUrl);
      if (repoCheck.verified && (!repoCheck.exists || !repoCheck.isPublic))
        return c.json(
          { error: 'Check the highlighted fields', fields: { repositoryUrl: "We couldn't find a public repository at this URL" } },
          422,
        );

      let logoPath = '';
      if (logo) {
        try {
          logoPath = await saveLogo(deps.uploadDir, logo);
        } catch (err) {
          if (err instanceof UploadError) return c.json({ error: 'Check the highlighted fields', fields: { logo: err.message } }, 422);
          throw err;
        }
      }

      const id = await repo.createSubmission(db, data, logoPath, repoCheck);
      log.info('Submission received', { submissionId: id, repoVerified: repoCheck.verified });

      void deps.mailer({ to: data.submitterEmail, ...templates.received(data.submitterName, data.projectName) });
      if (config.reviewTeamEmail)
        void deps.mailer({
          to: config.reviewTeamEmail,
          subject: `New submission: ${data.projectName}`,
          text: `A new project was submitted for review.\n\n${config.publicUrl}/admin/submissions/${id}`,
        });

      return c.json({ id, status: 'pending_review' }, 201);
    },
  );

  return app;
}
