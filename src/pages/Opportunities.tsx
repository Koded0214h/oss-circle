import { useState } from 'react';
import { OPPORTUNITY_CATEGORIES, type PublicOpportunity } from '../../shared/schema.ts';
import { PageHero } from '../components/PageHero.tsx';
import { OpportunityCoverCard } from '../components/ProjectCoverflow.tsx';
import { EmptyState, ErrorNote, Spinner } from '../components/ui.tsx';
import { useApi, usePageMeta } from '../lib/api.ts';

export default function Opportunities() {
  usePageMeta('Open-source opportunities — OSS Circle', 'Mentorships, paid programmes, grants, fellowships and contribution initiatives in open source.');
  const { data, loading, error } = useApi<{ items: PublicOpportunity[] }>('/api/opportunities');
  const [category, setCategory] = useState('');
  const [showClosed, setShowClosed] = useState(false);

  const all = data?.items ?? [];
  const items = all.filter((o) => (!category || o.category === category) && (showClosed || o.status !== 'closed'));
  const present = new Set(all.map((o) => o.category));

  return (
    <>
      <PageHero
        title="Programmes, grants and mentorships."
        intro="Every entry is checked against its official source. You apply on the programme's own site."
      />

      <div className="container-page pb-10">
        {loading && !data ? (
          <Spinner label="Loading opportunities" />
        ) : error ? (
          <ErrorNote>{error.message}</ErrorNote>
        ) : all.length === 0 ? (
          <EmptyState title="No opportunities listed yet." body="We only publish opportunities once their details and deadlines are verified. Check back soon." />
        ) : (
          <>
            <div className="mb-8 flex flex-wrap items-center gap-2 rounded-[22px] border border-line bg-surface p-2.5" role="group" aria-label="Filter by category">
              {['', ...OPPORTUNITY_CATEGORIES.filter((c) => present.has(c))].map((c) => (
                <button
                  key={c || 'all'}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-4 py-2 text-[14px] transition-colors ${category === c ? 'bg-ink text-contrast' : 'text-ink hover:bg-muted'}`}
                >
                  {c || 'All'}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={showClosed}
                onClick={() => setShowClosed((v) => !v)}
                className={`ml-auto rounded-full px-4 py-2 text-[14px] transition-colors ${showClosed ? 'bg-muted text-ink' : 'text-sub-strong hover:bg-muted'}`}
              >
                {showClosed ? 'Hide closed' : 'Show closed'}
              </button>
            </div>
            {items.length ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((o, i) => (
                  <div key={o.id} className={`h-[500px] ${o.status === 'closed' ? 'opacity-70' : ''}`}>
                    <OpportunityCoverCard o={o} seed={i} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="Nothing open in this category right now." body="Try another category, or include closed opportunities." />
            )}
          </>
        )}
      </div>
    </>
  );
}
