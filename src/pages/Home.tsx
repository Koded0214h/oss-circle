import { Link } from 'react-router';
import type { PublicEvent, PublicOpportunity, PublicProject } from '../../shared/schema.ts';
import { IconButton, CalendarIcon, CursorIcon, SearchIcon } from '../components/IconButton.tsx';
import { GridSnake } from '../components/GridSnake.tsx';
import { ExpandingWindow } from '../components/ExpandingWindow.tsx';
import { HeroWindow } from '../components/HeroWindow.tsx';
import { OpportunityCoverflow, ProjectCoverflow } from '../components/ProjectCoverflow.tsx';
import { SprintGraph } from '../components/SprintGraph.tsx';
import { EmptyState, LinkButton } from '../components/ui.tsx';
import { formatDate, useApi, usePageMeta } from '../lib/api.ts';

const STEPS = [
  {
    n: '01',
    title: 'Discover',
    body: 'Explore open-source projects across different technologies and categories.',
    visual: (
      <div className="flex flex-wrap gap-1.5">
        {['Go', 'Python', 'TypeScript', 'Rust', 'Developer Tools', 'Security', 'Education'].map((t, i) => (
          <span key={t} className={`rounded-full px-2.5 py-0.5 font-mono text-[11.5px] ${i === 2 ? 'bg-ink text-lime' : 'bg-surface text-sub-strong ring-1 ring-line'}`}>
            {t}
          </span>
        ))}
      </div>
    ),
  },
  {
    n: '02',
    title: 'Find your entry point',
    body: 'Understand what projects need, discover suitable issues and learn how to contribute.',
    visual: (
      <div className="space-y-1.5">
        {[
          ['good first issue', 'bg-lime text-on-accent'],
          ['documentation', 'bg-[#dbe6fd] text-[#1d4ed8]'],
          ['help wanted', 'bg-[#f6e7c8] text-[#8a5a12]'],
        ].map(([l, c]) => (
          <div key={l} className="flex items-center gap-2 rounded-[8px] bg-surface px-2.5 py-1.5 ring-1 ring-line">
            <span className="h-1.5 w-16 rounded-full bg-line" />
            <span className={`ml-auto rounded-full px-2 font-mono text-[10.5px] leading-[18px] ${c}`}>{l}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    n: '03',
    title: 'Contribute',
    body: 'Connect with maintainers, submit pull requests and become part of an open-source project.',
    visual: (
      <div className="rounded-[8px] bg-surface p-2.5 font-mono text-[11.5px] ring-1 ring-line">
        <p className="text-sub">$ git checkout -b fix/setup-docs</p>
        <p className="text-sub">$ git push origin fix/setup-docs</p>
        <p className="mt-1 text-success">✓ pull request opened</p>
      </div>
    ),
  },
];

const FAQ = [
  {
    q: 'Do I need an account to use the hub?',
    a: 'No. Browse projects, filter by technology and go straight to each repository. Contributions happen on GitHub, using your own GitHub account.',
  },
  {
    q: "I've never contributed to open source. Where do I start?",
    a: 'Filter the directory by Beginner difficulty, open a project page and read its contribution guidelines first. Pick an issue, comment to say you’re working on it, and ask the maintainer if anything is unclear.',
  },
  {
    q: 'How are projects reviewed?',
    a: 'A reviewer checks that the repository is public, uses an OSI-approved licence, has usable documentation and setup instructions, and has genuine contribution opportunities. Popularity and star counts are not part of the decision.',
  },
  {
    q: 'Does my project need to be big or backed by a company?',
    a: 'No. Independent projects are welcome. What matters is that contributors can get set up and that you’re willing to support them.',
  },
  {
    q: 'What is the 7 Days, 7 Projects sprint?',
    a: 'A community event introducing seven selected projects over seven days, with repository walkthroughs and maintainer sessions. Projects stay in the directory after the sprint, so you can keep contributing.',
  },
  {
    q: 'Is the hub free?',
    a: 'Yes, for contributors and maintainers.',
  },
];

export function Home() {
  usePageMeta('OSS Circle — Find your next open-source contribution');
  const featured = useApi<{ items: PublicProject[] }>('/api/projects/featured');
  const opps = useApi<{ items: PublicOpportunity[] }>('/api/opportunities');
  const events = useApi<{ items: PublicEvent[] }>('/api/events');

  const projects = featured.data?.items ?? [];
  const openOpps = (opps.data?.items ?? []).filter((o) => o.status !== 'closed').slice(0, 7);
  const sprint = (events.data?.items ?? []).find((e) => e.eventType === 'sprint' && e.status !== 'completed');

  return (
    <>
      {/* Hero */}
      <section data-nav-hero className="relative overflow-hidden px-4">
        <div className="grid-paper pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" aria-hidden="true" />
        <GridSnake className="[mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />
        <div className="pointer-events-none relative mx-auto flex min-h-[calc(100svh-76px-84px)] max-w-[1100px] flex-col items-center justify-center py-12 text-center sm:min-h-[calc(100svh-90px-96px)] [&_a]:pointer-events-auto">
          <h1 className="display text-[clamp(46px,8.4vw,116px)] leading-[0.98]">
            Find your next
            <br />
            contribution.
          </h1>
          <p className="mx-auto mt-7 max-w-[35rem] text-[15.5px] text-sub-strong sm:text-[19px]">
            Discover projects looking for contributors, connect with maintainers and start working on software that matters.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <IconButton to="/projects" icon={<SearchIcon />}>
              Explore Projects
            </IconButton>
            <IconButton to="/submit" icon={<CursorIcon />}>
              Submit Your Project
            </IconButton>
          </div>
        </div>
      </section>

      {/* Product window: peeks above the fold, then grows to fill the screen as you scroll */}
      <ExpandingWindow>
        <HeroWindow />
      </ExpandingWindow>

      {/* How it works */}
      <section className="section-gap px-4">
        <div className="mx-auto max-w-[1100px]">
          <h2 className="display max-w-[16ch] text-[clamp(34px,5vw,68px)]">From first look to first pull request.</h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="flex flex-col rounded-[18px] bg-muted p-2">
                <div className="flex min-h-[132px] items-center rounded-[13px] bg-bg p-4">{s.visual}</div>
                <div className="px-3 pt-4 pb-3">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-[12px] text-sub">{s.n}</span>
                    <h3 className="text-[16px] font-medium tracking-[-0.02em]">{s.title}</h3>
                  </div>
                  <p className="mt-1.5 text-[14.5px] text-sub-strong">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Featured projects */}
      <section className="section-gap px-4">
        <div className="mx-auto max-w-[1100px]">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="display max-w-[14ch] text-[clamp(34px,5vw,68px)]">Projects looking for you.</h2>
            {projects.length > 0 && (
              <Link to="/projects" className="text-[15px] font-medium underline underline-offset-4 hover:decoration-2">
                Browse the full directory
              </Link>
            )}
          </div>
          <div className="mt-12">
            {featured.loading ? (
              <div className="mx-auto h-[540px] w-[300px] animate-pulse rounded-[22px] bg-muted" aria-hidden="true" />
            ) : projects.length ? (
              <ProjectCoverflow projects={projects} />
            ) : (
              <EmptyState
                title="The first projects are being reviewed."
                body="Project submissions are open. Approved projects will appear here as soon as they're published."
                action={<LinkButton to="/submit">Submit a Project</LinkButton>}
              />
            )}
          </div>
        </div>
      </section>

      {/* Sprint: a full-height contribution graph that spells OSS CIRCLE */}
      <section className="mt-[clamp(96px,16vh,200px)] h-svh min-h-[560px] bg-bg" aria-labelledby="sprint-heading">
        <SprintGraph>
          <h2 id="sprint-heading" className="sr-only">
            OSS Circle
          </h2>
          <p className="rounded-full bg-panel px-4 py-1.5 font-mono text-[15px] tracking-[0.04em] text-lime ring-1 ring-line sm:text-[17px]">
            7-day sprint
            {sprint?.startDate && (
              <span className="ml-2 text-white/55">
                {formatDate(sprint.startDate, { day: 'numeric', month: 'short' })}
                {sprint.endDate && ` – ${formatDate(sprint.endDate, { day: 'numeric', month: 'short' })}`}
              </span>
            )}
          </p>
          <div className="mt-6">
            <IconButton to={sprint ? `/sprints/${sprint.slug}` : '/sprints'} icon={<CalendarIcon />}>
              Learn about the sprint
            </IconButton>
          </div>
        </SprintGraph>
      </section>

      {/* Opportunities: same fanned row as the projects */}
      {openOpps.length > 0 && (
        <section className="section-gap px-4">
          <div className="mx-auto max-w-[1100px]">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="display max-w-[16ch] text-[clamp(34px,5vw,68px)]">Programmes, grants and mentorships.</h2>
              <Link to="/opportunities" className="text-[15px] font-medium underline underline-offset-4 hover:decoration-2">
                All opportunities
              </Link>
            </div>
            <div className="mt-12">
              <OpportunityCoverflow items={openOpps} />
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="section-gap px-4">
        <div className="mx-auto grid max-w-[1100px] gap-10 md:grid-cols-[1fr_1.4fr]">
          <h2 className="display max-w-[12ch] text-[clamp(32px,4.2vw,56px)]">The things people ask first.</h2>
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[16.5px] font-medium tracking-[-0.01em] [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted transition-transform group-open:rotate-45" aria-hidden="true">
                    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <path d="M6 1.5v9M1.5 6h9" strokeLinecap="round" />
                    </svg>
                  </span>
                </summary>
                <p className="mt-3 max-w-[60ch] pr-10 text-[15px] text-sub-strong">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing maintainer CTA */}
      <section className="section-gap px-4">
        <div className="on-dark mx-auto max-w-[1100px] rounded-[28px] bg-panel px-6 py-[clamp(56px,9vh,96px)] text-center text-white">
          <h2 className="display text-[clamp(32px,4.6vw,62px)]">Building something in the open?</h2>
          <p className="mx-auto mt-5 max-w-xl text-[17px] text-white/70">
            Your project could be someone's first open-source contribution. Introduce it to developers looking to learn, collaborate and
            contribute.
          </p>
          <Link
            to="/submit"
            className="btn-tex mt-9 inline-flex h-12 items-center rounded-full bg-[#fafaf8] px-6 text-[15px] font-medium text-[#171717] hover:bg-white"
          >
            Submit Your Project
          </Link>
          <p className="mt-5 text-[13.5px] text-white/45">Reviewed before publishing. We'll email you at every step.</p>
        </div>
      </section>
    </>
  );
}
