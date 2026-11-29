import type { DB } from './db.ts';
import { now, tx } from './db.ts';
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
  featured: number;
  data: string;
  submission_id: number | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

export interface SubmissionRow {
  id: number;
  project_name: string;
  submission_data: string;
  submitter_name: string;
  submitter_email: string;
  submitter_github: string;
  submission_status: SubmissionStatus;
  reviewer_notes: string;
  logo_path: string;
  repo_check: string;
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

function uniqueSlug(db: DB, base: string, ignoreId?: number): string {
  let slug = base;
  for (let i = 2; ; i++) {
    const row = db.prepare('SELECT id FROM projects WHERE slug = ?').get(slug) as { id: number } | undefined;
    if (!row || row.id === ignoreId) return slug;
    slug = `${base}-${i}`;
  }
}

// ---------- projects ----------

function toPublic(row: ProjectRow): PublicProject {
  const d = JSON.parse(row.data) as ProjectData;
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

export function listPublishedProjects(db: DB): PublicProject[] {
  const rows = db
    .prepare("SELECT * FROM projects WHERE visibility = 'published' ORDER BY featured DESC, published_at DESC")
    .all() as unknown as ProjectRow[];
  return rows.map(toPublic);
}

export function getPublishedProject(db: DB, slug: string): PublicProject | null {
  const row = db.prepare("SELECT * FROM projects WHERE slug = ? AND visibility = 'published'").get(slug) as
    | ProjectRow
    | undefined;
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

export function searchProjects(db: DB, query: ProjectQuery) {
  const all = listPublishedProjects(db);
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

  // facets come from real metadata of published projects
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

export function relatedProjects(db: DB, project: PublicProject, limit = 3): PublicProject[] {
  const langs = new Set(project.languages.map((l) => l.toLowerCase()));
  return listPublishedProjects(db)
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

export function featuredProjects(db: DB, limit = 6): PublicProject[] {
  return listPublishedProjects(db).slice(0, limit); // featured first, then most recent
}

export function projectStats(db: DB) {
  const all = listPublishedProjects(db);
  return { published: all.length, accepting: all.filter((p) => p.contributionStatus === 'active').length };
}

export function listAdminProjects(db: DB) {
  return (db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all() as unknown as ProjectRow[]).map(toAdminProject);
}

export function getAdminProject(db: DB, id: number) {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined;
  return row ? toAdminProject(row) : null;
}

export function updateProject(db: DB, id: number, input: ProjectData): { ok: true } | { ok: false; error: string } {
  const clash = db.prepare('SELECT id FROM projects WHERE slug = ? AND id != ?').get(input.slug, id);
  if (clash) return { ok: false, error: 'Another project already uses this URL slug' };
  const { slug, name, featured, ...rest } = input;
  db.prepare('UPDATE projects SET slug = ?, name = ?, featured = ?, data = ?, updated_at = ? WHERE id = ?').run(
    slug,
    name,
    featured ? 1 : 0,
    JSON.stringify({ ...rest, slug, name, featured }),
    now(),
    id,
  );
  return { ok: true };
}

export function setProjectVisibility(db: DB, id: number, visibility: 'published' | 'unlisted') {
  return tx(db, () => {
    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined;
    if (!row) return null;
    const ts = now();
    db.prepare('UPDATE projects SET visibility = ?, published_at = COALESCE(?, published_at), updated_at = ? WHERE id = ?').run(
      visibility,
      visibility === 'published' && !row.published_at ? ts : null,
      ts,
      id,
    );
    if (row.submission_id) changeSubmissionStatus(db, row.submission_id, visibility, '');
    return getAdminProject(db, id);
  });
}

// ---------- submissions ----------

export function createSubmission(db: DB, data: Submission, logoPath: string, repoCheck: RepoCheck): number {
  const ts = now();
  const res = db
    .prepare(
      `INSERT INTO submissions (project_name, submission_data, submitter_name, submitter_email, submitter_github,
        logo_path, repo_check, submitted_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      data.projectName,
      JSON.stringify(data),
      data.submitterName,
      data.submitterEmail,
      data.submitterGithub,
      logoPath,
      JSON.stringify(repoCheck),
      ts,
      ts,
    );
  return Number(res.lastInsertRowid);
}

export function listSubmissions(db: DB, status?: string) {
  const rows = (
    status
      ? db.prepare('SELECT * FROM submissions WHERE submission_status = ? ORDER BY submitted_at DESC').all(status)
      : db.prepare('SELECT * FROM submissions ORDER BY submitted_at DESC').all()
  ) as unknown as SubmissionRow[];
  return rows.map((r) => {
    const d = JSON.parse(r.submission_data) as Submission;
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

export function getSubmission(db: DB, id: number) {
  const r = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id) as SubmissionRow | undefined;
  if (!r) return null;
  const events = db
    .prepare('SELECT * FROM review_events WHERE submission_id = ? ORDER BY created_at ASC, id ASC')
    .all(id) as { id: number; kind: string; body: string; from_status: string | null; to_status: string | null; created_at: string }[];
  return {
    id: r.id,
    status: r.submission_status,
    data: JSON.parse(r.submission_data) as Submission,
    submitterEmail: r.submitter_email,
    logoPath: r.logo_path,
    repoCheck: JSON.parse(r.repo_check) as RepoCheck,
    reviewerNotes: r.reviewer_notes,
    projectId: r.project_id,
    submittedAt: r.submitted_at,
    reviewedAt: r.reviewed_at,
    events: events.map((e) => ({
      id: e.id,
      kind: e.kind,
      body: e.body,
      fromStatus: e.from_status,
      toStatus: e.to_status,
      createdAt: e.created_at,
    })),
  };
}

export function addReviewEvent(db: DB, submissionId: number, kind: string, body: string, from?: string, to?: string) {
  db.prepare(
    'INSERT INTO review_events (submission_id, kind, body, from_status, to_status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(submissionId, kind, body, from ?? null, to ?? null, now());
}

export function addReviewerNote(db: DB, id: number, note: string) {
  const r = db.prepare('SELECT reviewer_notes FROM submissions WHERE id = ?').get(id) as { reviewer_notes: string } | undefined;
  if (!r) return false;
  addReviewEvent(db, id, 'note', note);
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const notes = (r.reviewer_notes ? r.reviewer_notes + '\n\n' : '') + `[${stamp}] ${note}`;
  db.prepare('UPDATE submissions SET reviewer_notes = ?, updated_at = ? WHERE id = ?').run(notes, now(), id);
  return true;
}

export function changeSubmissionStatus(db: DB, id: number, to: SubmissionStatus, message: string) {
  const r = db.prepare('SELECT submission_status FROM submissions WHERE id = ?').get(id) as
    | { submission_status: SubmissionStatus }
    | undefined;
  if (!r) return false;
  if (r.submission_status === to && !message) return true;
  const ts = now();
  db.prepare('UPDATE submissions SET submission_status = ?, reviewed_at = ?, updated_at = ? WHERE id = ?').run(to, ts, ts, id);
  addReviewEvent(db, id, 'status', message, r.submission_status, to);
  return true;
}

/** Approving a submission creates (or reuses) a draft project built from its data. */
export function ensureProjectForSubmission(db: DB, id: number): number | null {
  const s = getSubmission(db, id);
  if (!s) return null;
  if (s.projectId) return s.projectId;
  const d = s.data;
  const slug = uniqueSlug(db, slugify(d.projectName));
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
  const res = db
    .prepare(
      'INSERT INTO projects (slug, name, visibility, featured, data, submission_id, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?, ?, ?)',
    )
    .run(slug, d.projectName, 'draft', JSON.stringify(data), id, ts, ts);
  const projectId = Number(res.lastInsertRowid);
  db.prepare('UPDATE submissions SET project_id = ? WHERE id = ?').run(projectId, id);
  return projectId;
}

function issueTitleFromUrl(url: string): string {
  const m = /github\.com\/([^/]+\/[^/]+)\/issues\/(\d+)/.exec(url);
  return m ? `${m[1]}#${m[2]}` : url;
}

export function submissionContact(db: DB, id: number) {
  return db.prepare('SELECT submitter_name AS name, submitter_email AS email, project_name AS project FROM submissions WHERE id = ?').get(id) as
    | { name: string; email: string; project: string }
    | undefined;
}

// ---------- opportunities ----------

interface DataRow {
  id: number;
  data: string;
  updated_at: string;
  slug?: string;
}

/** A passed deadline always reads as closed, whatever was stored. */
export function effectiveOpportunityStatus(status: string, deadline: string, today = new Date().toISOString().slice(0, 10)) {
  if (deadline && deadline < today && status !== 'ongoing') return 'closed';
  return status;
}

export function listOpportunities(db: DB, { publicOnly }: { publicOnly: boolean }): PublicOpportunity[] {
  const rows = db.prepare('SELECT * FROM opportunities ORDER BY updated_at DESC').all() as unknown as DataRow[];
  const items = rows.map((r) => {
    const d = JSON.parse(r.data) as PublicOpportunity;
    return { ...d, id: r.id, updatedAt: r.updated_at, status: effectiveOpportunityStatus(d.status, d.deadline) as PublicOpportunity['status'] };
  });
  const order = { open: 0, upcoming: 1, ongoing: 2, closed: 3 } as Record<string, number>;
  return items
    .filter((o) => !publicOnly || o.verified)
    .sort((a, b) => order[a.status] - order[b.status] || (a.deadline || '9999').localeCompare(b.deadline || '9999'));
}

export function saveOpportunity(db: DB, id: number | null, data: object) {
  const ts = now();
  if (id) {
    const res = db.prepare('UPDATE opportunities SET data = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(data), ts, id);
    return res.changes ? id : null;
  }
  return Number(db.prepare('INSERT INTO opportunities (data, created_at, updated_at) VALUES (?, ?, ?)').run(JSON.stringify(data), ts, ts).lastInsertRowid);
}

export function deleteRow(db: DB, table: 'opportunities' | 'events', id: number) {
  return db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id).changes > 0;
}

// ---------- events ----------

export function listEvents(db: DB, { publicOnly }: { publicOnly: boolean }): PublicEvent[] {
  const rows = db.prepare('SELECT * FROM events ORDER BY created_at DESC').all() as unknown as DataRow[];
  return rows
    .map((r) => ({ ...(JSON.parse(r.data) as PublicEvent), id: r.id, slug: r.slug! }))
    .filter((e) => !publicOnly || e.status !== 'draft');
}

export function getPublicEvent(db: DB, slug: string) {
  const e = listEvents(db, { publicOnly: true }).find((x) => x.slug === slug);
  if (!e) return null;
  const projects = Object.fromEntries(
    e.days
      .map((d) => d.projectSlug && getPublishedProject(db, d.projectSlug))
      .filter((p): p is PublicProject => !!p)
      .map((p) => [p.slug, p]),
  );
  return { ...e, projects };
}

export function saveEvent(db: DB, id: number | null, data: { slug: string }): { ok: true; id: number } | { ok: false; error: string } {
  const clash = db.prepare('SELECT id FROM events WHERE slug = ?').get(data.slug) as { id: number } | undefined;
  if (clash && clash.id !== id) return { ok: false, error: 'Another event already uses this URL slug' };
  const ts = now();
  if (id) {
    const res = db.prepare('UPDATE events SET slug = ?, data = ?, updated_at = ? WHERE id = ?').run(data.slug, JSON.stringify(data), ts, id);
    return res.changes ? { ok: true, id } : { ok: false, error: 'Event not found' };
  }
  const res = db.prepare('INSERT INTO events (slug, data, created_at, updated_at) VALUES (?, ?, ?, ?)').run(data.slug, JSON.stringify(data), ts, ts);
  return { ok: true, id: Number(res.lastInsertRowid) };
}
