import type { Queryable } from '../db.ts';
import { json } from '../db.ts';
import { getMeta } from './sync.ts';

export interface FeedIssue {
  id: string;
  number: number;
  title: string;
  url: string;
  createdAt: string;
  comments: number;
  /** null when the source doesn't report assignment */
  assigned: boolean | null;
  labels: { name: string; color: string }[];
  repo: {
    fullName: string;
    owner: string;
    name: string;
    description: string;
    url: string;
    stars: number;
    language: string;
    onHub: boolean;
  };
}

export interface FeedQuery {
  q?: string;
  language?: string[];
  label?: string;
  repo?: string;
  sort?: 'newest' | 'stars' | 'quiet';
  unassigned?: boolean;
  page?: number;
  pageSize?: number;
}

interface Row {
  id: string;
  number: number;
  title: string;
  url: string;
  created_at: string;
  comments: number;
  assigned: boolean | null;
  labels: unknown;
  full_name: string;
  owner: string;
  name: string;
  description: string;
  repo_url: string;
  stars: number;
  language: string;
  on_hub: boolean;
}

const toIssue = (r: Row): FeedIssue => ({
  id: r.id,
  number: r.number,
  title: r.title,
  url: r.url,
  createdAt: r.created_at,
  comments: r.comments,
  assigned: r.assigned,
  labels: json(r.labels),
  repo: {
    fullName: r.full_name,
    owner: r.owner,
    name: r.name,
    description: r.description,
    url: r.repo_url,
    stars: r.stars,
    language: r.language,
    onHub: !!r.on_hub,
  },
});

const ORDER = {
  newest: 'i.created_at DESC',
  stars: 'r.stars DESC, i.created_at DESC',
  quiet: 'i.comments ASC, i.created_at DESC', // fewest comments first: least likely to be taken
};

/** Filtered, paginated issues plus facets, all done in SQL. */
export async function queryFeed(db: Queryable, query: FeedQuery) {
  const where: string[] = [];
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (query.q) {
    for (const term of query.q.split(/\s+/).filter(Boolean).slice(0, 6)) {
      const like = p(`%${term.replace(/[%_\\]/g, '')}%`);
      where.push(`(i.title ILIKE ${like} OR r.full_name ILIKE ${like} OR r.description ILIKE ${like})`);
    }
  }
  if (query.language?.length) where.push(`r.language = ANY(${p(query.language)}::text[])`);
  if (query.label) where.push(`EXISTS (SELECT 1 FROM jsonb_array_elements(i.labels) l WHERE LOWER(l->>'name') = ${p(query.label.toLowerCase())})`);
  if (query.repo) where.push(`LOWER(r.full_name) = ${p(query.repo.toLowerCase())}`);
  if (query.unassigned) where.push('i.assigned IS NOT TRUE');
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = 'FROM gfi_issues i JOIN gfi_repos r ON r.id = i.repo_id';

  const pageSize = Math.min(50, Math.max(1, query.pageSize ?? 20));
  const page = Math.max(1, query.page ?? 1);
  const filterParams = [...params];
  const total = (await db.one<{ n: number }>(`SELECT COUNT(*)::int AS n ${from} ${clause}`, filterParams))!.n;
  const rows = await db.all<Row>(
    `SELECT i.*, r.full_name, r.owner, r.name, r.description, r.url AS repo_url, r.stars, r.language, r.on_hub
     ${from} ${clause} ORDER BY ${ORDER[query.sort ?? 'newest']} LIMIT ${p(pageSize)} OFFSET ${p((page - 1) * pageSize)}`,
    params,
  );
  const languages = await db.all<{ value: string; count: number }>(
    `SELECT r.language AS value, COUNT(*)::int AS count ${from} WHERE r.language != '' GROUP BY r.language ORDER BY count DESC LIMIT 24`,
  );
  const totals = (await db.one<{ issues: number; repos: number }>(
    'SELECT (SELECT COUNT(*)::int FROM gfi_issues) AS issues, (SELECT COUNT(*)::int FROM gfi_repos) AS repos',
  ))!;
  const status = await getMeta<{ state: string; lastSyncAt?: string; source?: string }>(db, 'status');

  return {
    items: rows.map(toIssue),
    total,
    page,
    pageSize,
    facets: { languages },
    totals,
    status,
    /** labels and assignment are only known when synced from GitHub */
    hasLabels: status?.source === 'github',
    attribution: { name: 'goodfirstissue.dev', url: 'https://goodfirstissue.dev', list: 'https://github.com/DeepSourceCorp/good-first-issue' },
  };
}
