import { Link } from 'react-router';
import type { PublicEvent } from '../../shared/schema.ts';
import { ArrowGlyph, roundArrowClass } from '../components/Coverflow.tsx';
import { PageHero } from '../components/PageHero.tsx';
import { EmptyState, ErrorNote, LinkButton, Spinner } from '../components/ui.tsx';
import { formatDate, useApi, usePageMeta } from '../lib/api.ts';

const ORDER: Record<string, number> = { ongoing: 0, upcoming: 1, completed: 2 };
const LABEL: Record<string, string> = { ongoing: 'Happening now', upcoming: 'Upcoming', completed: 'Completed' };
const TYPE: Record<string, string> = { sprint: 'Contribution sprint', showcase: 'Project showcase', session: 'Maintainer session' };

/** One cell per day: lime when a project is scheduled, outlined for today. */
function DayStrip({ e }: { e: PublicEvent }) {
  const today = new Date().toISOString().slice(0, 10);
  const days = [...e.days].sort((a, b) => a.day - b.day);
  if (!days.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5" aria-hidden="true">
      {days.map((d) => (
        <span
          key={d.day}
          className={`grid size-9 place-items-center rounded-[8px] font-mono text-[11px] ${
            d.date === today ? 'bg-lime text-on-accent ring-2 ring-ink' : d.projectSlug ? 'bg-lime/60 text-on-accent' : 'bg-muted text-sub'
          }`}
        >
          {d.day}
        </span>
      ))}
    </div>
  );
}

export default function Sprints() {
  usePageMeta('Sprints and events — OSS Circle', 'Community contribution sprints, project showcases and maintainer sessions.');
  const { data, loading, error } = useApi<{ items: PublicEvent[] }>('/api/events');
  const items = [...(data?.items ?? [])].sort((a, b) => ORDER[a.status] - ORDER[b.status] || (b.startDate || '').localeCompare(a.startDate || ''));

  return (
    <>
      <PageHero
        title="Sprints and events."
        intro="Organised ways to get started: contribution sprints, project showcases and live sessions with maintainers."
      />

      <div className="container-page pb-10">
        {loading && !data ? (
          <Spinner label="Loading events" />
        ) : error ? (
          <ErrorNote>{error.message}</ErrorNote>
        ) : items.length === 0 ? (
          <EmptyState
            title="No events announced yet."
            body="The first 7-day sprint will be announced here once maintainers confirm."
            action={<LinkButton to="/projects">Explore Projects</LinkButton>}
          />
        ) : (
          <ul className="grid gap-5 lg:grid-cols-2">
            {items.map((e) => (
              <li key={e.id}>
                <article
                  className={`group relative flex h-full flex-col rounded-[22px] border bg-surface p-6 shadow-[0_30px_60px_-36px_rgb(0_0_0/0.4)] transition-colors sm:p-7 ${
                    e.status === 'ongoing' ? 'border-ink' : 'border-line hover:border-line-strong'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2.5 text-[12.5px]">
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${e.status === 'ongoing' ? 'bg-lime text-on-accent' : 'bg-muted text-sub-strong'}`}>
                      {LABEL[e.status]}
                    </span>
                    <span className="text-sub">{TYPE[e.eventType]}</span>
                  </div>
                  <h2 className="mt-4 text-[clamp(24px,2.6vw,32px)] font-medium tracking-[-0.03em]">
                    <Link to={`/sprints/${e.slug}`} className="after:absolute after:inset-0 after:content-['']">
                      {e.title}
                    </Link>
                  </h2>
                  {e.description && <p className="mt-2 line-clamp-2 max-w-[56ch] text-[15px] text-sub-strong">{e.description}</p>}
                  <div className="mt-6">
                    <DayStrip e={e} />
                  </div>
                  <div className="mt-auto flex items-end justify-between gap-4 pt-6">
                    <div>
                      <p className="text-[11px] text-sub">Dates</p>
                      <p className="font-mono text-[14px] font-medium text-ink">
                        {e.startDate ? formatDate(e.startDate, { day: 'numeric', month: 'short' }) : 'To be announced'}
                        {e.endDate && ` – ${formatDate(e.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}`}
                      </p>
                    </div>
                    <span className={roundArrowClass} aria-hidden="true">
                      <ArrowGlyph />
                    </span>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
