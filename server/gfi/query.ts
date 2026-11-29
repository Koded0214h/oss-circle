import type { DB } from '../db.ts';
import { getMeta } from './sync.ts';

export interface FeedIssue {
  id: string;
  number: number;
  title: string;
  url: string;
  createdAt: string;
  comments: number;
  assigned: boolean;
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
  assigned: number;
  labels: string;
  full_name: string;
  owner: string;
  name: string;
  description: string;
  repo_url: string;
  stars: number;
  language: string;
  on_hub: number;
}

const toIssue = (r: Row): FeedIssue => ({
  id: r.id,
  number: r.number,
  title: r.title,
  url: r.url,
  createdAt: r.created_at,
  comments: r.comments,
  assigned: !!r.assigned,
  labels: JSON.parse(r.labels),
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
export function queryFeed(db: DB, query: FeedQuery) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (query.q) {
    for (const term of query.q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)) {
      where.push('(LOWER(i.title) LIKE ? OR LOWER(r.full_name) LIKE ? OR LOWER(r.description) LIKE ?)');
      const like = `%${term.replace(/[%_]/g, '')}%`;
      params.push(like, like, like);
    }
  }
  if (query.language?.length) {
    where.push(`r.language IN (${query.language.map(() => '?').join(',')})`);
    params.push(...query.language);
  }
  if (query.label) {
    where.push("EXISTS (SELECT 1 FROM json_each(i.labels) WHERE LOWER(json_extract(value, '$.name')) = ?)");
    params.push(query.label.toLowerCase());
  }
  if (query.repo) {
    where.push('LOWER(r.full_name) = ?');
    params.push(query.repo.toLowerCase());
  }
  if (query.unassigned) where.push('i.assigned = 0');
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = 'FROM gfi_issues i JOIN gfi_repos r ON r.id = i.repo_id';

  const pageSize = Math.min(50, Math.max(1, query.pageSize ?? 20));
  const page = Math.max(1, query.page ?? 1);
  const total = (db.prepare(`SELECT COUNT(*) AS n ${from} ${clause}`).get(...params) as { n: number }).n;
  const rows = db
    .prepare(
      `SELECT i.*, r.full_name, r.owner, r.name, r.description, r.url AS repo_url, r.stars, r.language, r.on_hub
       ${from} ${clause} ORDER BY ${ORDER[query.sort ?? 'newest']} LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, (page - 1) * pageSize) as unknown as Row[];

  const languages = db
    .prepare(`SELECT r.language AS value, COUNT(*) AS count ${from} WHERE r.language != '' GROUP BY r.language ORDER BY count DESC LIMIT 24`)
    .all() as { value: string; count: number }[];
  const totals = db.prepare('SELECT (SELECT COUNT(*) FROM gfi_issues) AS issues, (SELECT COUNT(*) FROM gfi_repos) AS repos').get() as {
    issues: number;
    repos: number;
  };

  return {
    items: rows.map(toIssue),
    total,
    page,
    pageSize,
    facets: { languages },
    totals,
    status: getMeta<{ state: string; lastSyncAt?: string }>(db, 'status'),
    attribution: { name: 'goodfirstissue.dev', url: 'https://goodfirstissue.dev', list: 'https://github.com/DeepSourceCorp/good-first-issue' },
  };
}
