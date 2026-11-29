import type { ReactNode } from 'react';
import { IconButton, CalendarIcon, CursorIcon } from '../components/IconButton.tsx';
import { PageHero, SectionTitle } from '../components/PageHero.tsx';
import { SprintGraph } from '../components/SprintGraph.tsx';
import { usePageMeta } from '../lib/api.ts';

function Key({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-11 shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#d8ff8a_0%,#b8f34a_45%,#93cf2a_100%)] text-on-accent shadow-[0_8px_18px_-6px_rgb(155_214_46/0.85),inset_0_1.5px_0_rgb(255_255_255/0.75),inset_0_-3px_0_rgb(0_0_0/0.14)]"
    >
      {children}
    </span>
  );
}

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const PRINCIPLES: [ReactNode, string, string][] = [
  [svg('M9 12l2 2 4-4M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z'), 'Reviewed, not scraped', 'Every project is submitted by its maintainers and checked by a person before it appears. Popularity is not a requirement.'],
  [svg('M12 3v18M3 12h18'), 'Honest information', "We don't label an issue beginner-friendly just because its title says so, and we don't show numbers we can't verify."],
  [svg('M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9'), 'GitHub is the source of truth', 'Contributions happen in the repository. We point you to the project’s own docs instead of copying them.'],
  [svg('M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0zM12 8v4l3 2'), 'Long-term, not one-off', 'Sprints introduce projects, but every listed project stays discoverable afterwards.'],
];

export default function About() {
  usePageMeta('About — OSS Circle');
  return (
    <>
      <PageHero
        title="A bridge between projects and people."
        intro="OSS Circle connects open-source projects with the developers who want to contribute to them, with a clear path from discovering a project to making a contribution."
        actions={
          <>
            <IconButton to="/projects" icon={<CursorIcon />}>
              Find a project
            </IconButton>
            <IconButton to="/sprints" icon={<CalendarIcon />}>
              See the sprints
            </IconButton>
          </>
        }
      />

      <section className="container-page">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-[22px] border border-line bg-surface p-7 sm:p-9">
            <p className="font-mono text-[12.5px] text-sub">For contributors</p>
            <p className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-ink">Finding a project shouldn't be the hard part.</p>
            <p className="mt-3 text-[15.5px] text-sub-strong">
              It's hard to tell which projects want contributors, which issues are genuinely approachable, and how to reach the people maintaining
              them. The hub answers those questions before you open the repository.
            </p>
          </div>
          <div className="rounded-[22px] border border-line bg-surface p-7 sm:p-9">
            <p className="font-mono text-[12.5px] text-sub">For maintainers</p>
            <p className="mt-3 text-[20px] font-medium tracking-[-0.02em] text-ink">Help that arrives ready to start.</p>
            <p className="mt-3 text-[15.5px] text-sub-strong">
              Maintainers want help but struggle to reach and onboard contributors. A reviewed listing, curated issues and walkthrough sessions bring
              people in who know where to begin.
            </p>
          </div>
        </div>
      </section>

      <section className="section-gap container-page">
        <SectionTitle title="How we run it." />
        <div className="grid gap-5 sm:grid-cols-2">
          {PRINCIPLES.map(([icon, t, b]) => (
            <div key={t} className="flex gap-4 rounded-[22px] bg-muted p-6 sm:p-7">
              <Key>{icon}</Key>
              <div>
                <h3 className="text-[17px] font-medium tracking-[-0.02em]">{t}</h3>
                <p className="mt-1.5 text-[15px] text-sub-strong">{b}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="sprint" className="section-gap scroll-mt-24 container-page">
        <div className="h-[min(78svh,640px)] min-h-[480px] overflow-hidden rounded-[28px] border border-line bg-bg">
          <SprintGraph>
            <p className="rounded-full bg-panel px-4 py-1.5 font-mono text-[15px] tracking-[0.04em] text-lime ring-1 ring-line">7-day sprint</p>
            <p className="mt-4 max-w-[46ch] rounded-[16px] bg-bg/85 px-4 py-2 text-[15px] text-sub-strong backdrop-blur">
              Seven projects over seven days, each with a maintainer introduction, a repository walkthrough and real issues to work on.
            </p>
            <div className="mt-5">
              <IconButton to="/sprints" icon={<CalendarIcon />}>
                Learn about the sprint
              </IconButton>
            </div>
          </SprintGraph>
        </div>
      </section>
    </>
  );
}
