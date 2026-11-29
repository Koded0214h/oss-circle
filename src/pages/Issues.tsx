import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowGlyph, roundArrowClass } from '../components/Coverflow.tsx';
import { SearchIcon } from '../components/IconButton.tsx';
import { PageHero } from '../components/PageHero.tsx';
import { Button, EmptyState, ErrorNote } from '../components/ui.tsx';
import { api, formatDate, usePageMeta } from '../lib/api.ts';

export interface FeedIssue {
  id: string;
  number: number;
  title: string;
  url: string;
  createdAt: string;
  comments: number;
  assigned: boolean | null;
  labels: { name: string; color: string }[];
  repo: { fullName: string; owner: string; name: string; description: string; url: string; stars: number; language: string; onHub: boolean };
}

interface Feed {
  items: FeedIssue[];
  total: number;
  page: number;
  pageSize: number;
  facets: { languages: { value: string; count: number }[] };
  totals: { issues: number; repos: number };
  status: { state: string; lastSyncAt?: string; source?: string } | null;
  hasLabels: boolean;
  attribution: { name: string; url: string; list: string };
}

const LABELS = ['good first issue', 'help wanted', 'beginner', 'first-timers-only'];
const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'stars', label: 'Most stars' },
  { value: 'quiet', label: 'Quietest' },
] as const;

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)}d ago`;
  return formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });
}

const stars = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

/** GitHub label chip in its own colour, readable in both themes. */
export function LabelChip({ name, color }: { name: string; color: string }) {
  const c = /^[0-9a-f]{6}$/i.test(color) ? `#${color}` : '#8b8b8b';
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10.5px] leading-4 text-ink"
      style={{ borderColor: `color-mix(in srgb, ${c} 55%, transparent)`, background: `color-mix(in srgb, ${c} 16%, transparent)` }}
    >
      <span className="size-1.5 rounded-full" style={{ background: c }} />
      {name}
    </span>
  );
}

export function IssueCard({ issue, showRepo = true }: { issue: FeedIssue; showRepo?: boolean }) {
  const r = issue.repo;
  return (
    <article className="group relative flex h-full flex-col rounded-[22px] border border-line bg-surface p-5 shadow-[0_24px_50px_-36px_rgb(0_0_0/0.4)] transition-colors hover:border-line-strong sm:p-6">
      {showRepo && (
        <div className="flex items-center gap-3">
          <img
            src={`https://github.com/${r.owner}.png?size=80`}
            alt=""
            width={36}
            height={36}
            loading="lazy"
            className="size-9 shrink-0 rounded-[10px] border border-line bg-muted object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-[12.5px] text-ink">{r.fullName}</p>
            <p className="flex items-center gap-2 text-[11.5px] text-sub">
              {r.language && <span>{r.language}</span>}
              <span className="inline-flex items-center gap-1">
                <svg viewBox="0 0 16 16" className="size-3 text-warning" fill="currentColor" aria-hidden="true">
                  <path d="M8 1.5l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.1 4.1 13.3l.9-4.3-3.2-3 4.3-.5z" />
                </svg>
                {stars(r.stars)}
              </span>
              {r.onHub && <span className="rounded-full bg-lime px-1.5 font-medium text-on-accent">On OSS Circle</span>}
            </p>
          </div>
        </div>
      )}
      <h3 className={`${showRepo ? 'mt-4' : ''} text-[16.5px] leading-snug font-medium tracking-[-0.01em] text-ink`}>
        <a href={issue.url} target="_blank" rel="noopener noreferrer" className="after:absolute after:inset-0 after:content-['']">
          {issue.title}
        </a>
      </h3>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {issue.labels.slice(0, 4).map((l) => (
          <LabelChip key={l.name} {...l} />
        ))}
      </div>
      <div className="mt-auto flex items-center gap-4 pt-5 font-mono text-[11.5px] text-sub">
        <span>#{issue.number}</span>
        <span className="inline-flex items-center gap-1">
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" strokeLinejoin="round" />
          </svg>
          {issue.comments}
        </span>
        <span>{timeAgo(issue.createdAt)}</span>
        {issue.assigned === true && <span className="rounded-full bg-muted px-2 py-0.5 text-sub-strong">Assigned</span>}
        {issue.assigned === false && <span className="rounded-full bg-success/12 px-2 py-0.5 text-success">Open to take</span>}
        <span className={`${roundArrowClass} ml-auto size-9`} aria-hidden="true">
          <ArrowGlyph />
        </span>
      </div>
      <span className="sr-only"> (opens on GitHub)</span>
    </article>
  );
}

export default function Issues() {
  usePageMeta('Good first issues — OSS Circle', 'Fresh beginner-friendly issues from hundreds of active open-source projects, updated every few hours.');
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [items, setItems] = useState<FeedIssue[]>([]);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const language = params.get('language') ?? '';
  const label = params.get('label') ?? '';
  const sort = params.get('sort') ?? 'newest';
  const unassigned = params.get('unassigned') === '1';

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  // debounce the search box into the URL
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('q') ?? '') !== q.trim()) setParam('q', q.trim());
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // reload from page 1 whenever the filters change
  const filterKey = params.toString();
  useEffect(() => {
    setPage(1);
  }, [filterKey]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const query = new URLSearchParams(params);
    query.set('page', String(page));
    query.set('pageSize', '24');
    api<Feed>(`/api/issues?${query.toString()}`)
      .then((d) => {
        if (cancelled) return;
        setFeed(d);
        setItems((prev) => (page === 1 ? d.items : [...prev, ...d.items]));
        setError('');
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, page]);

  const notSynced = feed && feed.totals.issues === 0 && !feed.status?.lastSyncAt;
  const pill = (on: boolean) => `rounded-full px-3.5 py-1.5 text-[13.5px] transition-colors ${on ? 'bg-ink text-contrast' : 'bg-muted text-ink hover:bg-line'}`;

  return (
    <>
      <PageHero
        title="Good first issues."
        intro={
          <>
            {feed?.status?.source === 'github' ? 'Fresh beginner-friendly issues from active open-source projects, synced from GitHub every few hours.' : 'Beginner-friendly issues from active open-source projects.'}{' '}
            Built on the curated project list from{' '}
            <a href="https://goodfirstissue.dev" target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline underline-offset-4">
              goodfirstissue.dev
            </a>
            .
          </>
        }
      >
        <label htmlFor="issue-search" className="sr-only">
          Search issues
        </label>
        <div className="flex h-[64px] items-center gap-3 rounded-full border border-line bg-surface py-2 pr-5 pl-2 shadow-[0_10px_30px_-14px_rgb(0_0_0/0.22)] focus-within:border-ink">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#d8ff8a_0%,#b8f34a_45%,#93cf2a_100%)] text-on-accent shadow-[0_8px_18px_-6px_rgb(155_214_46/0.85),inset_0_1.5px_0_rgb(255_255_255/0.75),inset_0_-3px_0_rgb(0_0_0/0.14)]">
            <SearchIcon />
          </span>
          <input
            id="issue-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search issues, repositories or topics..."
            className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-sub"
          />
        </div>
      </PageHero>

      <div className="container-page pb-10">
        {notSynced ? (
          <EmptyState title="The issue feed hasn't synced yet." body="Issues appear here after the first sync with GitHub. Check back shortly." />
        ) : (
          <>
            <div className="mb-8 space-y-4 rounded-[22px] border border-line bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Language">
                <button type="button" aria-pressed={!language} onClick={() => setParam('language', '')} className={pill(!language)}>
                  All languages
                </button>
                {(feed?.facets.languages ?? []).slice(0, 14).map((l) => (
                  <button key={l.value} type="button" aria-pressed={language === l.value} onClick={() => setParam('language', language === l.value ? '' : l.value)} className={pill(language === l.value)}>
                    {l.value} <span className="font-mono text-[11px] opacity-60">{l.count}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-4">
                {feed?.hasLabels !== false && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Label">
                  {LABELS.map((l) => (
                    <button key={l} type="button" aria-pressed={label === l} onClick={() => setParam('label', label === l ? '' : l)} className={`${pill(label === l)} font-mono text-[12px]`}>
                      {l}
                    </button>
                  ))}
                </div>}
                {feed?.hasLabels !== false && <label className="flex items-center gap-2 text-[13.5px] text-sub-strong">
                  <input type="checkbox" className="size-4 accent-ink" checked={unassigned} onChange={(e) => setParam('unassigned', e.target.checked ? '1' : '')} />
                  Unassigned only
                </label>}
                <div className="ml-auto flex rounded-full bg-muted p-1" role="group" aria-label="Sort">
                  {SORTS.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      aria-pressed={sort === s.value}
                      onClick={() => setParam('sort', s.value === 'newest' ? '' : s.value)}
                      className={`rounded-full px-3.5 py-1.5 text-[13px] transition-colors ${sort === s.value ? 'bg-surface text-ink shadow-sm' : 'text-sub-strong hover:text-ink'}`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 font-mono text-[12.5px] text-sub">
              <span aria-live="polite">{feed ? `${feed.total.toLocaleString()} issues across ${feed.totals.repos.toLocaleString()} projects` : ' '}</span>
              {feed?.status?.lastSyncAt && (
                <span>
                  {feed.status.source === 'goodfirstissue.dev' ? 'Imported from goodfirstissue.dev' : 'Synced from GitHub'} {timeAgo(feed.status.lastSyncAt)}
                </span>
              )}
            </div>

            {error && <ErrorNote>{error}</ErrorNote>}
            {loading && !items.length ? (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-[230px] animate-pulse rounded-[22px] bg-muted" />
                ))}
              </div>
            ) : feed && feed.total === 0 ? (
              <EmptyState
                title="No issues match."
                body="Try another language or label, or clear the search."
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setQ('');
                      setParams(new URLSearchParams(), { replace: true });
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <>
                <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {items.map((i) => (
                    <li key={i.id}>
                      <IssueCard issue={i} />
                    </li>
                  ))}
                </ul>
                {feed && items.length < feed.total && (
                  <div className="mt-10 flex justify-center">
                    <Button variant="secondary" size="lg" onClick={() => setPage((p) => p + 1)} disabled={loading}>
                      {loading ? 'Loading…' : `Load more (${(feed.total - items.length).toLocaleString()} left)`}
                    </Button>
                  </div>
                )}
              </>
            )}
            <p className="mt-12 text-center text-[12.5px] text-sub">
              Project list and labels from{' '}
              <a href="https://github.com/DeepSourceCorp/good-first-issue" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
                DeepSource's good-first-issue
              </a>{' '}
              (MIT). Issues come straight from GitHub.
            </p>
          </>
        )}
      </div>
    </>
  );
}
