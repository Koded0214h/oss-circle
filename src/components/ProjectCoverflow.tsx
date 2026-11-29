import { Link } from 'react-router';
import type { PublicOpportunity, PublicProject } from '../../shared/schema.ts';
import { formatDate } from '../lib/api.ts';
import { ArrowGlyph, CoverArt, CoverCard, Coverflow, roundArrowClass } from './Coverflow.tsx';
import { repoPath } from './ProjectCard.tsx';
import { ProjectMark } from './ui.tsx';

const STATUS: Record<string, { dot: string; text: string }> = {
  active: { dot: 'bg-success', text: 'Open to contributors' },
  limited: { dot: 'bg-warning', text: 'Limited' },
  closed: { dot: 'bg-sub', text: 'Paused' },
};

function Badge({ dot, children }: { dot: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2 py-0.5 text-[10.5px] font-medium text-ink backdrop-blur">
      <span className={`size-1.5 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

const GithubGlyph = (
  <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="currentColor" aria-hidden="true">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  </svg>
);

export function ProjectCoverCard({ p, seed = 0, active = true }: { p: PublicProject; seed?: number; active?: boolean }) {
  const i = seed;
  return (
        <CoverCard
          cover={
            <CoverArt seed={i} badge={<Badge dot={STATUS[p.contributionStatus].dot}>{STATUS[p.contributionStatus].text}</Badge>}>
              <ProjectMark name={p.name} logoUrl={p.logoUrl} size={64} />
            </CoverArt>
          }
          title={p.name}
          subtitle={
            <>
              {GithubGlyph}
              <span className="truncate font-mono">{repoPath(p.repositoryUrl)}</span>
            </>
          }
          description={p.shortDescription}
          stats={[
            ['Stack', p.languages[0] ?? '—'],
            ['Level', p.difficulty ? p.difficulty.replace('All levels', 'All') : '—'],
            ['Issues', String(p.issues.length)],
          ]}
          footLabel="Category"
          footValue={p.category}
          action={
            <Link to={`/projects/${p.slug}`} tabIndex={active ? 0 : -1} aria-label={`View ${p.name}`} className={roundArrowClass}>
              <ArrowGlyph />
            </Link>
          }
        />
  );
}

export function ProjectCoverflow({ projects }: { projects: PublicProject[] }) {
  return (
    <Coverflow
      items={projects}
      label="Featured projects"
      getKey={(p) => p.slug}
      getName={(p) => p.name}
      renderCard={(p, i, active) => <ProjectCoverCard p={p} seed={i} active={active} />}
    />
  );
}

const OPP_STATUS: Record<string, { dot: string; text: string }> = {
  open: { dot: 'bg-success', text: 'Open' },
  upcoming: { dot: 'bg-info', text: 'Upcoming' },
  ongoing: { dot: 'bg-lime', text: 'Ongoing' },
  closed: { dot: 'bg-sub', text: 'Closed' },
};

const OPP_ICON: Record<string, string> = {
  'Mentorship programme': 'M',
  'Paid open-source programme': '$',
  Grant: 'G',
  Sponsorship: 'S',
  Bounty: 'B',
  Fellowship: 'F',
  'Open-source internship': 'I',
  'Event or contribution initiative': 'E',
};

function daysLeft(deadline: string): string {
  if (!deadline) return 'Rolling';
  const d = Math.ceil((new Date(`${deadline}T23:59:59`).getTime() - Date.now()) / 864e5);
  return d < 0 ? 'Closed' : d === 0 ? 'Today' : `${d} days`;
}

export function OpportunityCoverCard({ o, seed = 0, active = true }: { o: PublicOpportunity; seed?: number; active?: boolean }) {
  const i = seed;
  return (
        <CoverCard
          cover={
            <CoverArt seed={i + 1} badge={<Badge dot={OPP_STATUS[o.status].dot}>{OPP_STATUS[o.status].text}</Badge>}>
              <span className="grid size-16 place-items-center rounded-[12px] bg-ink font-mono text-[26px] font-medium text-lime">
                {OPP_ICON[o.category] ?? o.organisation.slice(0, 1)}
              </span>
            </CoverArt>
          }
          title={o.title}
          subtitle={
            <>
              <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M2.5 14V5.5L8 2l5.5 3.5V14M6 14v-3.5h4V14M2 14h12" strokeLinejoin="round" />
              </svg>
              <span className="truncate">{o.organisation}</span>
            </>
          }
          description={o.description}
          stats={[
            ['Deadline', o.deadline ? formatDate(o.deadline, { day: 'numeric', month: 'short' }) : 'None'],
            ['Time left', daysLeft(o.deadline)],
            ['Stipend', o.compensation ? 'Yes' : '—'],
          ]}
          footLabel="Type"
          footValue={o.category}
          action={
            <a
              href={o.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={active ? 0 : -1}
              aria-label={`${o.title}: official page (opens in a new tab)`}
              className={roundArrowClass}
            >
              <ArrowGlyph />
            </a>
          }
        />
  );
}

export function OpportunityCoverflow({ items }: { items: PublicOpportunity[] }) {
  return (
    <Coverflow
      items={items}
      label="Open-source opportunities"
      getKey={(o) => o.id}
      getName={(o) => o.title}
      renderCard={(o, i, active) => <OpportunityCoverCard o={o} seed={i} active={active} />}
    />
  );
}
