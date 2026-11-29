import { Link, useParams } from 'react-router';
import type { PublicEvent, PublicProject } from '../../shared/schema.ts';
import { ExternalButton, ProjectMark, Spinner, Tag } from '../components/ui.tsx';
import { HeroPill, PageHero } from '../components/PageHero.tsx';
import { WHATSAPP_URL } from '../lib/links.ts';
import { formatDate, useApi, usePageMeta } from '../lib/api.ts';
import NotFound from './NotFound.tsx';

type SprintData = PublicEvent & { projects: Record<string, PublicProject> };

const STATUS_LABEL: Record<string, string> = { upcoming: 'Upcoming', ongoing: 'Happening now', completed: 'Completed' };

export default function Sprint() {
  const { slug } = useParams();
  const { data: e, loading, error } = useApi<SprintData>(`/api/events/${slug}`);
  usePageMeta(e ? `${e.title} — OSS Circle` : 'Sprint — OSS Circle', e?.description);

  if (loading && !e) return <div className="container-page"><Spinner /></div>;
  if (error || !e) return <NotFound />;

  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHero
        size="md"
        eyebrow={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <HeroPill tone={e.status === 'ongoing' ? 'lime' : 'default'}>{STATUS_LABEL[e.status]}</HeroPill>
            {e.startDate && (
              <HeroPill>
                {formatDate(e.startDate)}
                {e.endDate && ` – ${formatDate(e.endDate)}`}
              </HeroPill>
            )}
          </div>
        }
        title={e.title}
        intro={e.description ? <span className="whitespace-pre-line">{e.description}</span> : undefined}
        actions={
          e.status !== 'completed' && (e.registrationUrl || e.meetingUrl) ? (
            <>
              {e.registrationUrl && (
                <ExternalButton href={e.registrationUrl} variant="dark" size="lg" className="h-[60px] px-7 text-[16px]">
                  Register for the sprint
                </ExternalButton>
              )}
              <ExternalButton href={e.meetingUrl || WHATSAPP_URL} size="lg" className="h-[60px] px-7 text-[16px]">
                {e.meetingUrl ? 'Community call link' : 'Join the WhatsApp group'}
              </ExternalButton>
            </>
          ) : undefined
        }
      />

      {e.participation && (
        <section className="px-4 pt-16">
          <div className="mx-auto max-w-[1100px] rounded-[22px] bg-muted p-6 sm:p-8">
            <h2 className="text-[18px] font-medium tracking-[-0.02em]">How to take part</h2>
            <p className="mt-3 max-w-[70ch] text-[15.5px] whitespace-pre-line text-sub-strong">{e.participation}</p>
          </div>
        </section>
      )}

      <section className="section-gap px-4" aria-labelledby="schedule">
        <div className="mx-auto max-w-[1100px]">
          <h2 id="schedule" className="display text-[clamp(30px,4vw,52px)]">
            Daily schedule
          </h2>
          {e.days.length === 0 ? (
            <p className="mt-6 text-[16px] text-sub-strong">The schedule will be published once all maintainers have confirmed.</p>
          ) : (
            <ol className="mt-10 space-y-4">
              {[...e.days]
                .sort((a, b) => a.day - b.day)
                .map((d) => {
                  const p = d.projectSlug ? e.projects[d.projectSlug] : undefined;
                  const isToday = d.date === today;
                  return (
                    <li key={d.day} className={`grid gap-6 rounded-[22px] border bg-surface p-6 shadow-[0_30px_60px_-40px_rgb(0_0_0/0.4)] sm:p-8 md:grid-cols-[150px_1fr] ${isToday ? 'border-ink' : 'border-line'}`}>
                      <div>
                        <p className="display text-[44px] leading-none text-ink">{String(d.day).padStart(2, '0')}</p>
                        <p className="mt-2 font-mono text-[12px] text-sub">Day {d.day} of {e.days.length}</p>
                        {d.date && <p className="mt-1 text-[15px] font-medium">{formatDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>}
                        {isToday && <span className="mt-2 inline-block rounded-full bg-lime px-2 py-0.5 font-mono text-[11px] text-on-accent">Today</span>}
                      </div>
                      <div>
                        {p ? (
                          <div className="flex items-start gap-4">
                            <ProjectMark name={p.name} logoUrl={p.logoUrl} size={44} />
                            <div>
                              <h3 className="text-[20px] font-semibold tracking-tight">
                                <Link to={`/projects/${p.slug}`} className="hover:underline">
                                  {p.name}
                                </Link>
                              </h3>
                              <p className="mt-1 text-[15px] text-sub-strong">{p.shortDescription}</p>
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {p.languages.map((l) => (
                                  <Tag key={l}>{l}</Tag>
                                ))}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <h3 className="text-[18px] font-medium text-sub-strong">Project to be announced</h3>
                        )}
                        <dl className="mt-6 grid gap-5 text-[15px] sm:grid-cols-2">
                          {d.maintainerIntro && (
                            <div>
                              <dt className="font-medium">Meet the maintainer</dt>
                              <dd className="mt-1 whitespace-pre-line text-sub-strong">{d.maintainerIntro}</dd>
                            </div>
                          )}
                          {d.walkthrough && (
                            <div>
                              <dt className="font-medium">Repository walkthrough</dt>
                              <dd className="mt-1 whitespace-pre-line text-sub-strong">{d.walkthrough}</dd>
                            </div>
                          )}
                          {d.gettingStarted && (
                            <div className="sm:col-span-2">
                              <dt className="font-medium">Getting started</dt>
                              <dd className="mt-1 whitespace-pre-line text-sub-strong">{d.gettingStarted}</dd>
                            </div>
                          )}
                        </dl>
                        {(d.sessionAt || d.meetingUrl || p) && (
                          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
                            {d.sessionAt && <span className="font-mono text-[13px] text-sub-strong">Session: {d.sessionAt}</span>}
                            {d.meetingUrl && e.status !== 'completed' && (
                              <ExternalButton href={d.meetingUrl} size="sm">
                                Join the session
                              </ExternalButton>
                            )}
                            {p && (
                              <Link to={`/projects/${p.slug}#contribute`} className="text-[14px] font-medium underline underline-offset-4">
                                Contribution opportunities
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
            </ol>
          )}
          <p className="mt-10 text-[15px] text-sub-strong">
            Every sprint project stays in the{' '}
            <Link to="/projects" className="font-medium text-ink underline underline-offset-4">
              project directory
            </Link>{' '}
            after the sprint ends, so you can keep contributing.
          </p>
        </div>
      </section>
    </>
  );
}
