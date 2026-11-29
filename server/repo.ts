import type { DB, Queryable } from './db.ts';
import { json, now } from './db.ts';
import {
  CONTRIBUTION_TYPES,
  projectSchema,
  type PublicEvent,
  type PublicOpportunity,
  type PublicProject,
  type Submission,
  type SubmissionStatus,
} from '../shared/schema.ts';
import type { RepoCheck } from './lib/github.ts';
import type { z } from 'zod';

type ProjectData = z.output<typeof projectSchema>;

interface ProjectRow {
  id: number;
  slug: string;
  name: string;
  visibility: 'draft' | 'published' | 'unlisted';
  featured: boolean;
  data: unknown;
  submission_id: number | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

export interface SubmissionRow {
  id: number;
  project_name: string;
  submission_data: unknown;
  submitter_name: string;
  submitter_email: string;
  submitter_github: string;
  submission_status: SubmissionStatus;
  reviewer_notes: string;
  logo_path: string;
  repo_check: unknown;
  project_id: number | null;
  submitted_at: string;
  reviewed_at: string | null;
  updated_at: string;
}

// ---------- slugs ----------

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'project'
  );
}

async function uniqueSlug(q: Queryable, base: string, ignoreId?: number): Promise<string> {
  let slug = base;
  for (let i = 2; ; i++) {
    const row = await q.one<{ id: number }>('SELECT id FROM projects WHERE slug = $1', [slug]);
    if (!row || row.id === ignoreId) return slug;
    slug = `${base}-${i}`;
  }
}

// ---------- projects ----------

function toPublic(row: ProjectRow): PublicProject {
  const d = json<ProjectData>(row.data);
  return {
    ...d,
    slug: row.slug,
    name: row.name,
    featured: !!row.featured,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  } as PublicProject;
}

export function toAdminProject(row: ProjectRow) {
  return { id: row.id, visibility: row.visibility, submissionId: row.submission_id, createdAt: row.created_at, ...toPublic(row) };
}

export async function listPublishedProjects(db: Queryable): Promise<PublicProject[]> {
  const rows = await db.all<ProjectRow>("SELECT * FROM projects WHERE visibility = 'published' ORDER BY featured DESC, published_at DESC");
  return rows.map(toPublic);
}

export async function getPublishedProject(db: Queryable, slug: string): Promise<PublicProject | null> {
  const row = await db.one<ProjectRow>("SELECT * FROM projects WHERE slug = $1 AND visibility = 'published'", [slug]);
  return row ? toPublic(row) : null;
}

export interface ProjectQuery {
  q?: string;
  tech?: string[];
  category?: string[];
  difficulty?: string[];
  status?: string[];
  type?: string[];
  page?: number;
  pageSize?: number;
}

export async function searchProjects(db: Queryable, query: ProjectQuery) {
  const all = await listPublishedProjects(db);
  const q = query.q?.trim().toLowerCase();
  const lower = (xs?: string[]) => (xs ?? []).map((x) => x.toLowerCase());
  const tech = lower(query.tech);
  const typeAreas = new Set((query.type ?? []).flatMap((t) => CONTRIBUTION_TYPES[t] ?? []));

  const filtered = all.filter((p) => {
    if (q) {
      const hay = [p.name, p.shortDescription, p.category, ...p.languages, ...p.technologies].join(' ').toLowerCase();
      if (!q.split(/\s+/).every((term) => hay.includes(term))) return false;
    }
    if (tech.length && !p.languages.concat(p.technologies).some((t) => tech.includes(t.toLowerCase()))) return false;
    if (query.category?.length && !query.category.includes(p.category)) return false;
    if (query.difficulty?.length && !query.difficulty.includes(p.difficulty)) return false;
    if (query.status?.length && !query.status.includes(p.contributionStatus)) return false;
    if (typeAreas.size && !p.contributionAreas.some((a) => typeAreas.has(a))) return false;
    return true;
  });

  const count = (values: string[]) => {
    const m = new Map<string, number>();
    for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value, n]) => ({ value, count: n }));
  };
  const pageSize = Math.min(48, Math.max(1, query.pageSize ?? 12));
  const page = Math.max(1, query.page ?? 1);
  return {
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
    pageSize,
    directorySize: all.length,
    facets: {
      technologies: count(all.flatMap((p) => p.languages)),
      categories: count(all.map((p) => p.category)),
    },
  };
}

export async function relatedProjects(db: Queryable, project: PublicProject, limit = 3): Promise<PublicProject[]> {
  const langs = new Set(project.languages.map((l) => l.toLowerCase()));
  return (await listPublishedProjects(db))
    .filter((p) => p.slug !== project.slug)
    .map((p) => ({
      p,
      score: (p.category === project.category ? 2 : 0) + p.languages.filter((l) => langs.has(l.toLowerCase())).length,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p);
}

export async function featuredProjects(db: Queryable, limit = 6): Promise<PublicProject[]> {
  return (await listPublishedProjects(db)).slice(0, limit);
}

export async function projectStats(db: Queryable) {
  const all = await listPublishedProjects(db);
  return { published: all.length, accepting: all.filter((p) => p.contributionStatus === 'active').length };
}

export async function listAdminProjects(db: Queryable) {
  return (await db.all<ProjectRow>('SELECT * FROM projects ORDER BY updated_at DESC')).map(toAdminProject);
}

export async function getAdminProject(db: Queryable, id: number) {
  const row = await db.one<ProjectRow>('SELECT * FROM projects WHERE id = $1', [id]);
  return row ? toAdminProject(row) : null;
}

export async function updateProject(db: Queryable, id: number, input: ProjectData): Promise<{ ok: true } | { ok: false; error: string }> {
  const clash = await db.one('SELECT id FROM projects WHERE slug = $1 AND id != $2', [input.slug, id]);
  if (clash) return { ok: false, error: 'Another project already uses this URL slug' };
  const { slug, name, featured } = input;
  await db.run('UPDATE projects SET slug = $1, name = $2, featured = $3, data = $4, updated_at = $5 WHERE id = $6', [
    slug,
    name,
    featured,
    JSON.stringify(input),
    now(),
    id,
  ]);
  return { ok: true };
}

export async function setProjectVisibility(db: DB, id: number, visibility: 'published' | 'unlisted') {
  return db.tx(async (q) => {
    const row = await q.one<ProjectRow>('SELECT * FROM projects WHERE id = $1 FOR UPDATE', [id]);
    if (!row) return null;
    const ts = now();
    await q.run('UPDATE projects SET visibility = $1, published_at = COALESCE($2, published_at), updated_at = $3 WHERE id = $4', [
      visibility,
      visibility === 'published' && !row.published_at ? ts : null,
      ts,
      id,
    ]);
    if (row.submission_id) await changeSubmissionStatus(q, row.submission_id, visibility, '');
    return getAdminProject(q, id);
  });
}

// ---------- submissions ----------

export async function createSubmission(db: Queryable, data: Submission, logoPath: string, repoCheck: RepoCheck): Promise<number> {
  const ts = now();
  const row = await db.one<{ id: number }>(
    `INSERT INTO submissions (project_name, submission_data, submitter_name, submitter_email, submitter_github,
      logo_path, repo_check, submitted_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [data.projectName, JSON.stringify(data), data.submitterName, data.submitterEmail, data.submitterGithub, logoPath, JSON.stringify(repoCheck), ts, ts],
  );
  return row!.id;
}

export async function listSubmissions(db: Queryable, status?: string) {
  const rows = status
    ? await db.all<SubmissionRow>('SELECT * FROM submissions WHERE submission_status = $1 ORDER BY submitted_at DESC', [status])
    : await db.all<SubmissionRow>('SELECT * FROM submissions ORDER BY submitted_at DESC');
  return rows.map((r) => {
    const d = json<Submission>(r.submission_data);
    return {
      id: r.id,
      projectName: r.project_name,
      submitterName: r.submitter_name,
      submitterGithub: r.submitter_github,
      category: d.category,
      languages: d.languages,
      status: r.submission_status,
      submittedAt: r.submitted_at,
      reviewedAt: r.reviewed_at,
    };
  });
}

export async function getSubmission(db: Queryable, id: number) {
  const r = await db.one<SubmissionRow>('SELECT * FROM submissions WHERE id = $1', [id]);
  if (!r) return null;
  const events = await db.all<{ id: number; kind: string; body: string; from_status: string | null; to_status: string | null; created_at: string }>(
    'SELECT * FROM review_events WHERE submission_id = $1 ORDER BY created_at ASC, id ASC',
    [id],
  );
  return {
    id: r.id,
    status: r.submission_status,
    data: json<Submission>(r.submission_data),
    submitterEmail: r.submitter_email,
    logoPath: r.logo_path,
    repoCheck: json<RepoCheck>(r.repo_check),
    reviewerNotes: r.reviewer_notes,
    projectId: r.project_id,
    submittedAt: r.submitted_at,
    reviewedAt: r.reviewed_at,
    events: events.map((e) => ({ id: e.id, kind: e.kind, body: e.body, fromStatus: e.from_status, toStatus: e.to_status, createdAt: e.created_at })),
  };
}

export async function addReviewEvent(db: Queryable, submissionId: number, kind: string, body: string, from?: string, to?: string) {
  await db.run('INSERT INTO review_events (submission_id, kind, body, from_status, to_status, created_at) VALUES ($1, $2, $3, $4, $5, $6)', [
    submissionId,
    kind,
    body,
    from ?? null,
    to ?? null,
    now(),
  ]);
}

export async function addReviewerNote(db: DB, id: number, note: string) {
  return db.tx(async (q) => {
    const r = await q.one<{ reviewer_notes: string }>('SELECT reviewer_notes FROM submissions WHERE id = $1 FOR UPDATE', [id]);
    if (!r) return false;
    await addReviewEvent(q, id, 'note', note);
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const notes = (r.reviewer_notes ? r.reviewer_notes + '\n\n' : '') + `[${stamp}] ${note}`;
    await q.run('UPDATE submissions SET reviewer_notes = $1, updated_at = $2 WHERE id = $3', [notes, now(), id]);
    return true;
  });
}

export async function changeSubmissionStatus(db: Queryable, id: number, to: SubmissionStatus, message: string) {
  const r = await db.one<{ submission_status: SubmissionStatus }>('SELECT submission_status FROM submissions WHERE id = $1', [id]);
  if (!r) return false;
  if (r.submission_status === to && !message) return true;
  const ts = now();
  await db.run('UPDATE submissions SET submission_status = $1, reviewed_at = $2, updated_at = $3 WHERE id = $4', [to, ts, ts, id]);
  await addReviewEvent(db, id, 'status', message, r.submission_status, to);
  return true;
}

/** Approving a submission creates (or reuses) a draft project built from its data. */
export async function ensureProjectForSubmission(db: Queryable, id: number): Promise<number | null> {
  const s = await getSubmission(db, id);
  if (!s) return null;
  if (s.projectId) return s.projectId;
  const d = s.data;
  const slug = await uniqueSlug(db, slugify(d.projectName));
  const ts = now();
  const data: ProjectData = projectSchema.parse({
    slug,
    name: d.projectName,
    shortDescription: d.shortDescription,
    fullDescription: d.fullDescription,
    repositoryUrl: d.repositoryUrl,
    websiteUrl: d.websiteUrl,
    logoUrl: s.logoPath,
    category: d.category,
    languages: d.languages,
    technologies: d.technologies,
    projectStage: d.projectStage,
    contributionAreas: d.contributionAreas,
    contributionStatus: 'active',
    difficulty: '', // set by a reviewer, never inferred
    contributorWork: d.contributorWork,
    documentationUrl: d.documentationUrl,
    maintainerName: d.submitterName,
    maintainerGithub: d.submitterGithub,
    publicContactUrl: d.publicContactUrl,
    maintainerSupport: d.canSupportContributors,
    issues: d.issueLinks.map((url) => ({ title: issueTitleFromUrl(url), url })),
  });
  const row = await db.one<{ id: number }>(
    'INSERT INTO projects (slug, name, visibility, featured, data, submission_id, created_at, updated_at) VALUES ($1, $2, $3, FALSE, $4, $5, $6, $7) RETURNING id',
    [slug, d.projectName, 'draft', JSON.stringify(data), id, ts, ts],
  );
  await db.run('UPDATE submissions SET project_id = $1 WHERE id = $2', [row!.id, id]);
  return row!.id;
}

function issueTitleFromUrl(url: string): string {
  const m = /github\.com\/([^/]+\/[^/]+)\/issues\/(\d+)/.exec(url);
  return m ? `${m[1]}#${m[2]}` : url;
}

export async function submissionContact(db: Queryable, id: number) {
  return db.one<{ name: string; email: string; project: string }>(
    'SELECT submitter_name AS name, submitter_email AS email, project_name AS project FROM submissions WHERE id = $1',
    [id],
  );
}

// ---------- opportunities ----------

interface DataRow {
  id: number;
  data: unknown;
  updated_at: string;
  slug?: string;
}

/** A passed deadline always reads as closed, whatever was stored. */
export function effectiveOpportunityStatus(status: string, deadline: string, today = new Date().toISOString().slice(0, 10)) {
  if (deadline && deadline < today && status !== 'ongoing') return 'closed';
  return status;
}

export async function listOpportunities(db: Queryable, { publicOnly }: { publicOnly: boolean }): Promise<PublicOpportunity[]> {
  const rows = await db.all<DataRow>('SELECT * FROM opportunities ORDER BY updated_at DESC');
  const items = rows.map((r) => {
    const d = json<PublicOpportunity>(r.data);
    return { ...d, id: r.id, updatedAt: r.updated_at, status: effectiveOpportunityStatus(d.status, d.deadline) as PublicOpportunity['status'] };
  });
  const order = { open: 0, upcoming: 1, ongoing: 2, closed: 3 } as Record<string, number>;
  return items
    .filter((o) => !publicOnly || o.verified)
    .sort((a, b) => order[a.status] - order[b.status] || (a.deadline || '9999').localeCompare(b.deadline || '9999'));
}

export async function saveOpportunity(db: Queryable, id: number | null, data: object): Promise<number | null> {
  const ts = now();
  if (id) {
    const changed = await db.run('UPDATE opportunities SET data = $1, updated_at = $2 WHERE id = $3', [JSON.stringify(data), ts, id]);
    return changed ? id : null;
  }
  const row = await db.one<{ id: number }>('INSERT INTO opportunities (data, created_at, updated_at) VALUES ($1, $2, $3) RETURNING id', [
    JSON.stringify(data),
    ts,
    ts,
  ]);
  return row!.id;
}

export async function deleteRow(db: Queryable, table: 'opportunities' | 'events', id: number) {
  return (await db.run(`DELETE FROM ${table} WHERE id = $1`, [id])) > 0;
}

// ---------- events ----------

export async function listEvents(db: Queryable, { publicOnly }: { publicOnly: boolean }): Promise<PublicEvent[]> {
  const rows = await db.all<DataRow>('SELECT * FROM events ORDER BY created_at DESC');
  return rows.map((r) => ({ ...json<PublicEvent>(r.data), id: r.id, slug: r.slug! })).filter((e) => !publicOnly || e.status !== 'draft');
}

export async function getPublicEvent(db: Queryable, slug: string) {
  const e = (await listEvents(db, { publicOnly: true })).find((x) => x.slug === slug);
  if (!e) return null;
  const projects: Record<string, PublicProject> = {};
  for (const d of e.days) {
    if (!d.projectSlug || projects[d.projectSlug]) continue;
    const p = await getPublishedProject(db, d.projectSlug);
    if (p) projects[p.slug] = p;
  }
  return { ...e, projects };
}

export async function saveEvent(db: Queryable, id: number | null, data: { slug: string }): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const clash = await db.one<{ id: number }>('SELECT id FROM events WHERE slug = $1', [data.slug]);
  if (clash && clash.id !== id) return { ok: false, error: 'Another event already uses this URL slug' };
  const ts = now();
  if (id) {
    const changed = await db.run('UPDATE events SET slug = $1, data = $2, updated_at = $3 WHERE id = $4', [data.slug, JSON.stringify(data), ts, id]);
    return changed ? { ok: true, id } : { ok: false, error: 'Event not found' };
  }
  const row = await db.one<{ id: number }>('INSERT INTO events (slug, data, created_at, updated_at) VALUES ($1, $2, $3, $4) RETURNING id', [
    data.slug,
    JSON.stringify(data),
    ts,
    ts,
  ]);
  return { ok: true, id: row!.id };
}
