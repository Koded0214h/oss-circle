import { useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  CATEGORIES,
  CONTRIBUTION_STATUSES,
  CONTRIBUTION_TYPES,
  DIFFICULTIES,
  type PublicProject,
} from '../../shared/schema.ts';
import { ProjectCoverCard } from '../components/ProjectCoverflow.tsx';
import { PageHero } from '../components/PageHero.tsx';
import { SearchIcon } from '../components/IconButton.tsx';
import { Button, EmptyState, ErrorNote, LinkButton } from '../components/ui.tsx';
import { useApi, usePageMeta } from '../lib/api.ts';

interface SearchResult {
  items: PublicProject[];
  total: number;
  page: number;
  pageSize: number;
  directorySize: number;
  facets: { technologies: { value: string; count: number }[]; categories: { value: string; count: number }[] };
}

const FILTER_KEYS = ['tech', 'category', 'difficulty', 'status', 'type'] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

function FilterGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: { value: string; label: string; count?: number }[];
  selected: string[];
  onToggle: (v: string) => void;
}) {
  const id = useId();
  if (!options.length) return null;
  return (
    <div role="group" aria-labelledby={id} className="border-b border-line py-5 first:pt-0 last:border-0 last:pb-0">
      <p id={id} className="mb-3 text-[13px] font-medium text-sub-strong">
        {title}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = selected.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(o.value)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] transition-colors ${
                on ? 'bg-ink text-contrast' : 'bg-muted text-ink hover:bg-line'
              }`}
            >
              {o.label}
              {o.count !== undefined && <span className={`font-mono text-[11px] ${on ? 'opacity-70' : 'text-sub'}`}>{o.count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Explore() {
  usePageMeta('Explore open-source projects — OSS Circle', 'Discover projects, explore technologies and find somewhere to make your next contribution.');
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [showFilters, setShowFilters] = useState(false);

  // debounce search into the URL so results are shareable
  useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(params);
      if (q.trim()) next.set('q', q.trim());
      else next.delete('q');
      next.delete('page');
      if (next.toString() !== params.toString()) setParams(next, { replace: true });
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const selected = (k: FilterKey) => params.get(k)?.split(',').filter(Boolean) ?? [];
  const toggle = (k: FilterKey, v: string) => {
    const cur = selected(k);
    const nextVals = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    const next = new URLSearchParams(params);
    if (nextVals.length) next.set(k, nextVals.join(','));
    else next.delete(k);
    next.delete('page');
    setParams(next, { replace: true });
  };
  const activeCount = FILTER_KEYS.reduce((n, k) => n + selected(k).length, 0);
  const reset = () => {
    setQ('');
    setParams(new URLSearchParams(), { replace: true });
  };

  const apiQuery = new URLSearchParams(params);
  const { data, loading, error } = useApi<SearchResult>(`/api/projects?${apiQuery.toString()}`);
  const page = Number(params.get('page') ?? 1);
  const pages = data ? Math.ceil(data.total / data.pageSize) : 1;
  const goPage = (p: number) => {
    const next = new URLSearchParams(params);
    next.set('page', String(p));
    setParams(next);
    window.scrollTo({ top: 0 });
  };

  const techOptions = (data?.facets.technologies ?? []).map((f) => ({ value: f.value, label: f.value, count: f.count }));
  const catCounts = new Map((data?.facets.categories ?? []).map((f) => [f.value, f.count]));
  const filters = (
    <>
      <FilterGroup title="Technology" options={techOptions} selected={selected('tech')} onToggle={(v) => toggle('tech', v)} />
      <FilterGroup
        title="Category"
        options={CATEGORIES.filter((c) => catCounts.has(c)).map((c) => ({ value: c, label: c, count: catCounts.get(c) }))}
        selected={selected('category')}
        onToggle={(v) => toggle('category', v)}
      />
      <FilterGroup
        title="Difficulty"
        options={DIFFICULTIES.map((d) => ({ value: d, label: d }))}
        selected={selected('difficulty')}
        onToggle={(v) => toggle('difficulty', v)}
      />
      <FilterGroup
        title="Contribution status"
        options={CONTRIBUTION_STATUSES.map((s) => ({ value: s.value, label: s.label }))}
        selected={selected('status')}
        onToggle={(v) => toggle('status', v)}
      />
      <FilterGroup
        title="Contribution type"
        options={Object.keys(CONTRIBUTION_TYPES).map((t) => ({ value: t, label: t }))}
        selected={selected('type')}
        onToggle={(v) => toggle('type', v)}
      />
    </>
  );

  const directoryEmpty = data && data.directorySize === 0;

  return (
    <>
      <PageHero
        title="Explore open-source projects."
        intro="Discover projects, explore technologies and find somewhere to make your next contribution."
      >
        <label htmlFor="project-search" className="sr-only">
          Search projects
        </label>
        <div className="flex h-[64px] items-center gap-3 rounded-full border border-line bg-surface py-2 pr-5 pl-2 shadow-[0_10px_30px_-14px_rgb(0_0_0/0.22)] focus-within:border-ink">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#d8ff8a_0%,#b8f34a_45%,#93cf2a_100%)] text-on-accent shadow-[0_8px_18px_-6px_rgb(155_214_46/0.85),inset_0_1.5px_0_rgb(255_255_255/0.75),inset_0_-3px_0_rgb(0_0_0/0.14)]">
            <SearchIcon />
          </span>
          <input
            id="project-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search projects, technologies or categories..."
            className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-sub"
          />
        </div>
      </PageHero>

      <div className="container-page pb-10">
        {directoryEmpty ? (
          <EmptyState
            title="We're getting things ready."
            body="Project submissions are open, and new projects will appear here soon."
            action={<LinkButton to="/submit">Submit a Project</LinkButton>}
          />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
            <aside aria-label="Filters">
              <div className="flex items-center justify-between gap-3 lg:hidden">
                <Button variant="secondary" aria-expanded={showFilters} aria-controls="filter-panel" onClick={() => setShowFilters((s) => !s)}>
                  Filters{activeCount > 0 && ` (${activeCount})`}
                </Button>
                {(activeCount > 0 || q) && (
                  <button type="button" onClick={reset} className="text-[14px] text-sub-strong underline underline-offset-4 hover:text-ink">
                    Reset filters
                  </button>
                )}
              </div>
              <div
                id="filter-panel"
                className={`${showFilters ? 'mt-4 block' : 'hidden'} rounded-[22px] border border-line bg-surface p-5 lg:sticky lg:top-24 lg:mt-0 lg:block`}
              >
                <div className="mb-4 hidden items-center justify-between lg:flex">
                  <p className="text-[16px] font-semibold tracking-[-0.02em]">Filters</p>
                  {(activeCount > 0 || q) && (
                    <button type="button" onClick={reset} className="text-[13px] text-sub-strong underline underline-offset-4 hover:text-ink">
                      Reset
                    </button>
                  )}
                </div>
                {filters}
              </div>
            </aside>

            <section aria-live="polite" aria-busy={loading}>
              <div className="mb-5 flex items-baseline justify-between">
                <p className="font-mono text-[13px] text-sub-strong">
                  {data ? `${data.total} ${data.total === 1 ? 'project' : 'projects'}` : '\u00a0'}
                </p>
              </div>
              {error && <ErrorNote>{error.message}</ErrorNote>}
              {loading && !data ? (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-[500px] animate-pulse rounded-[22px] bg-muted" />
                  ))}
                </div>
              ) : data && data.items.length === 0 ? (
                <EmptyState
                  title="No projects found."
                  body="Try changing your filters or explore all projects."
                  action={
                    <Button variant="secondary" onClick={reset}>
                      Explore all projects
                    </Button>
                  }
                />
              ) : (
                <div className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
                  {data?.items.map((p, i) => (
                    <div key={p.slug} className="h-[500px]">
                      <ProjectCoverCard p={p} seed={i} />
                    </div>
                  ))}
                </div>
              )}
              {pages > 1 && (
                <nav className="mt-10 flex items-center justify-between" aria-label="Pagination">
                  <Button variant="secondary" disabled={page <= 1} onClick={() => goPage(page - 1)}>
                    Previous
                  </Button>
                  <span className="font-mono text-[13px] text-sub">
                    Page {page} of {pages}
                  </span>
                  <Button variant="secondary" disabled={page >= pages} onClick={() => goPage(page + 1)}>
                    Next
                  </Button>
                </nav>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}
