import { Link, useParams } from 'react-router';
import type { PublicProject } from '../../shared/schema.ts';
import { repoPath } from '../components/ProjectCard.tsx';
import { ProjectCoverCard } from '../components/ProjectCoverflow.tsx';
import { CursorIcon } from '../components/IconButton.tsx';
import { IssueCard, timeAgo, type FeedIssue } from './Issues.tsx';
import {
  ContributionBadge,
  DifficultyLabel,
  ExternalButton,
  ExternalIcon,
  GithubIcon,
  ProjectMark,
  Spinner,
  Tag,
} from '../components/ui.tsx';
import { formatDate, useApi, usePageMeta } from '../lib/api.ts';
import NotFound from './NotFound.tsx';

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4 hover:decoration-2">
      {children}
      <ExternalIcon />
    </a>
  );
}

/** Hero-style button with a lime key, for external links. */
function ExternalKeyButton({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex h-[60px] items-center gap-3.5 rounded-full border border-line bg-surface py-2 pr-7 pl-2 text-[16px] font-medium text-ink shadow-[0_1px_0_rgb(0_0_0/0.04),0_10px_30px_-14px_rgb(0_0_0/0.22)] transition-[transform,box-shadow] hover:-translate-y-0.5 [:root[data-theme=dark]_&]:bg-black"
    >
      <span
        aria-hidden="true"
        className="grid size-11 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#d8ff8a_0%,#b8f34a_45%,#93cf2a_100%)] text-on-accent shadow-[0_8px_18px_-6px_rgb(155_214_46/0.85),inset_0_1.5px_0_rgb(255_255_255/0.75),inset_0_-3px_0_rgb(0_0_0/0.14)] transition-transform group-hover:-rotate-12"
      >
        {icon}
      </span>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** This project's open good-first / help-wanted issues, from the synced GitHub feed. */
function LiveIssues({ repositoryUrl }: { repositoryUrl: string }) {
  const repo = repositoryUrl.replace(/^https:\/\/github\.com\//, '').replace(/\.git$|\/$/g, '');
  const { data } = useApi<{ items: FeedIssue[]; total: number; status: { lastSyncAt?: string } | null }>(
    `/api/issues?repo=${encodeURIComponent(repo)}&pageSize=6`,
  );
  if (!data || data.total === 0) return null;
  return (
    <Section id="live-issues" title="Live from GitHub">
      <p className="mb-5 text-[14px] text-sub-strong">
        Open issues labelled for newcomers in this repository
        {data.status?.lastSyncAt ? `, updated ${timeAgo(data.status.lastSyncAt)}` : ''}.
      </p>
      <ul className="grid gap-4 md:grid-cols-2">
        {data.items.map((i) => (
          <li key={i.id}>
            <IssueCard issue={i} showRepo={false} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-24 rounded-[22px] border border-line bg-surface p-6 sm:p-8">
      <h2 id={id} className="text-[22px] font-medium tracking-[-0.03em] sm:text-[26px]">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const SUPPORT = {
  yes: 'Maintainers are available to support new contributors.',
  depends: 'Maintainers support contributors depending on their availability.',
  no: 'Maintainers have limited time to support new contributors — the docs are the best place to start.',
};

export default function ProjectDetail() {
  const { slug } = useParams();
  const { data, loading, error } = useApi<{ project: PublicProject; related: PublicProject[] }>(`/api/projects/${slug}`);
  const p = data?.project;
  usePageMeta(p ? `${p.name} — contribute on OSS Circle` : 'Project — OSS Circle', p?.shortDescription);

  if (loading && !data) return <div className="container-page"><Spinner label="Loading project" /></div>;
  if (error?.status === 404 || !p) return error && error.status !== 404 ? <div className="container-page py-20">{error.message}</div> : <NotFound />;

  const gettingStarted = [
    { label: 'Contribution guidelines', url: p.contributionGuidelinesUrl },
    { label: 'Setup instructions', url: p.setupGuideUrl },
    { label: 'Documentation', url: p.documentationUrl },
    { label: 'Testing instructions', url: p.testingUrl },
    { label: 'Pull request process', url: p.pullRequestUrl },
  ].filter((x) => x.url);

  const goodFirst = `${p.repositoryUrl.replace(/\/$/, '')}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`;
  const helpWanted = `${p.repositoryUrl.replace(/\/$/, '')}/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22`;

  return (
    <article>
      <header className="relative overflow-hidden border-b border-line">
        <div className="grid-paper pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" aria-hidden="true" />
        <div className="pointer-events-none absolute -top-24 -left-10 size-[420px] rounded-full bg-lime/25 blur-3xl" aria-hidden="true" />
        <div className="relative container-page py-[clamp(40px,8vh,88px)]">
          <nav aria-label="Breadcrumb" className="mb-10 flex items-center gap-2 font-mono text-[12.5px] text-sub-strong">
            <Link to="/projects" className="rounded-full border border-line bg-surface px-3 py-1 hover:border-ink hover:text-ink">
              Projects
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-ink">{p.slug}</span>
          </nav>
          <div className="flex flex-col gap-7 lg:flex-row lg:items-end">
            <div className="w-fit rotate-[-4deg] rounded-[22px] bg-surface p-2.5 shadow-[0_18px_40px_-14px_rgb(0_0_0/0.35)]">
              <ProjectMark name={p.name} logoUrl={p.logoUrl} size={96} />
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[12.5px]">
                  <ContributionBadge status={p.contributionStatus} short />
                </span>
                {p.difficulty && (
                  <span className="rounded-full border border-line bg-surface px-3 py-1">
                    <DifficultyLabel value={p.difficulty} />
                  </span>
                )}
                <span className="rounded-full border border-line bg-surface px-3 py-1 text-[12.5px] text-sub-strong">{p.category}</span>
              </div>
              <h1 className="display mt-4 text-[clamp(44px,7vw,96px)] leading-[0.98]">{p.name}</h1>
              <p className="mt-4 max-w-2xl text-[17px] text-sub-strong sm:text-[19px]">{p.shortDescription}</p>
              <p className="mt-3 flex items-center gap-2 font-mono text-[13px] text-sub">
                <GithubIcon className="size-4" />
                {repoPath(p.repositoryUrl)}
                <span aria-hidden="true">·</span>
                <span>
                  by{' '}
                  {p.maintainerGithub ? (
                    <a href={`https://github.com/${p.maintainerGithub}`} target="_blank" rel="noopener noreferrer" className="text-ink hover:underline">
                      {p.maintainerName}
                    </a>
                  ) : (
                    <span className="text-ink">{p.maintainerName}</span>
                  )}
                </span>
              </p>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap gap-1.5">
            {[...p.languages, ...p.technologies].map((t) => (
              <Tag key={t}>{t}</Tag>
            ))}
          </div>
          <div className="mt-8 flex flex-col gap-3.5 sm:flex-row">
            <ExternalKeyButton href={p.repositoryUrl} icon={<GithubIcon className="size-5" />}>
              View Repository
            </ExternalKeyButton>
            {p.contributionGuidelinesUrl && (
              <ExternalKeyButton href={p.contributionGuidelinesUrl} icon={<CursorIcon />}>
                Contribution Guidelines
              </ExternalKeyButton>
            )}
            {p.websiteUrl && (
              <ExternalButton href={p.websiteUrl} size="lg" variant="ghost">
                Website
              </ExternalButton>
            )}
          </div>
        </div>
      </header>

      <div className="container-page grid gap-6 py-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {p.fullDescription && (
            <Section id="about" title="About the project">
              <div className="prose-body max-w-[68ch] text-[16px] whitespace-pre-line text-ink/85">{p.fullDescription}</div>
            </Section>
          )}

          <Section id="contribute" title="Contribution opportunities">
            {p.contributorWork && <p className="max-w-[68ch] text-[16px] whitespace-pre-line text-ink/85">{p.contributorWork}</p>}
            {p.issues.length > 0 ? (
              <ul className="mt-6 divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
                {p.issues.map((issue) => (
                  <li key={issue.url} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <a href={issue.url} target="_blank" rel="noopener noreferrer" className="text-[16px] font-medium hover:underline">
                        {issue.title}
                      </a>
                      <span className="font-mono text-[12px] text-sub">{issue.url.replace(/^https:\/\/github\.com\//, '')}</span>
                    </div>
                    {issue.description && <p className="mt-1.5 text-[14px] text-sub-strong">{issue.description}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <DifficultyLabel value={issue.difficulty} />
                      {issue.contributionType && <span className="text-[13px] text-sub-strong">{issue.contributionType}</span>}
                      {issue.skills.map((s) => (
                        <Tag key={s}>{s}</Tag>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-[15px]">
              <Ext href={goodFirst}>Issues labelled “good first issue”</Ext>
              <Ext href={helpWanted}>Issues labelled “help wanted”</Ext>
            </div>
            <p className="mt-3 text-[13px] text-sub">Labels are set by the maintainers. Read each issue before you start, and comment to say you're picking it up.</p>
          </Section>

          <LiveIssues repositoryUrl={p.repositoryUrl} />

          {(p.architecture || p.devRequirements || p.technologies.length > 0) && (
            <Section id="technical" title="Technical overview">
              <dl className="grid gap-6 sm:grid-cols-2">
                <div>
                  <dt className="text-[14px] font-medium">Languages</dt>
                  <dd className="mt-2 flex flex-wrap gap-1.5">
                    {p.languages.map((l) => (
                      <Tag key={l}>{l}</Tag>
                    ))}
                  </dd>
                </div>
                {p.technologies.length > 0 && (
                  <div>
                    <dt className="text-[14px] font-medium">Frameworks and libraries</dt>
                    <dd className="mt-2 flex flex-wrap gap-1.5">
                      {p.technologies.map((l) => (
                        <Tag key={l}>{l}</Tag>
                      ))}
                    </dd>
                  </div>
                )}
                {p.architecture && (
                  <div className="sm:col-span-2">
                    <dt className="text-[14px] font-medium">Architecture</dt>
                    <dd className="mt-2 text-[15px] whitespace-pre-line text-ink/85">{p.architecture}</dd>
                  </div>
                )}
                {p.devRequirements && (
                  <div className="sm:col-span-2">
                    <dt className="text-[14px] font-medium">Development requirements</dt>
                    <dd className="mt-2 font-mono text-[13px] whitespace-pre-line text-ink/85">{p.devRequirements}</dd>
                  </div>
                )}
              </dl>
            </Section>
          )}

          {gettingStarted.length > 0 && (
            <Section id="getting-started" title="Getting started">
              <p className="max-w-[68ch] text-[15px] text-sub-strong">
                The project's own documentation is the authoritative guide. Start with these, in order.
              </p>
              <ol className="mt-5 space-y-3">
                {gettingStarted.map((g, i) => (
                  <li key={g.label} className="flex items-center gap-4">
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-line-strong font-mono text-[12px]">
                      {i + 1}
                    </span>
                    <Ext href={g.url}>{g.label}</Ext>
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-24 space-y-5">
            <div className="rounded-[22px] border border-line bg-surface p-6">
              <h2 className="text-[16px] font-semibold">Maintainer</h2>
              <p className="mt-3 text-[15px] font-medium">{p.maintainerName}</p>
              {p.maintainerGithub && (
                <a
                  href={`https://github.com/${p.maintainerGithub}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 font-mono text-[13px] text-sub-strong hover:text-ink"
                >
                  <GithubIcon className="size-3.5" />@{p.maintainerGithub}
                </a>
              )}
              <p className="mt-4 text-[14px] text-sub-strong">{SUPPORT[p.maintainerSupport]}</p>
              {p.publicContactUrl && (
                <div className="mt-4 text-[14px]">
                  <Ext href={p.publicContactUrl}>Community channel</Ext>
                </div>
              )}
            </div>
            <dl className="rounded-[22px] border border-line bg-surface p-6 font-mono text-[13px]">
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-sub">repo</dt>
                <dd className="truncate">{repoPath(p.repositoryUrl)}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-sub">stage</dt>
                <dd>{p.projectStage}</dd>
              </div>
              {p.publishedAt && (
                <div className="flex justify-between gap-4 py-1.5">
                  <dt className="text-sub">listed</dt>
                  <dd>{formatDate(p.publishedAt)}</dd>
                </div>
              )}
            </dl>
          </div>
        </aside>
      </div>

      {data.related.length > 0 && (
        <section className="section-gap container-page" aria-labelledby="related">
          <h2 id="related" className="display mb-8 text-[clamp(28px,3.8vw,48px)]">
            Related projects.
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.related.map((r, i) => (
              <div key={r.slug} className="h-[500px]">
                <ProjectCoverCard p={r} seed={i + 1} />
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
