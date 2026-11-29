import { Link } from 'react-router';
import type { PublicProject } from '../../shared/schema.ts';
import { ContributionBadge, DifficultyLabel, ProjectMark, Tag } from './ui.tsx';

export function repoPath(url: string) {
  return url.replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '');
}

export function ProjectCard({ project, headingLevel = 3 }: { project: PublicProject; headingLevel?: 2 | 3 }) {
  const H = `h${headingLevel}` as 'h2' | 'h3';
  const tags = [...project.languages, ...project.technologies].slice(0, 4);
  return (
    <article className="group relative flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 transition-colors hover:border-ink sm:p-6">
      <div className="flex items-start gap-4">
        <ProjectMark name={project.name} logoUrl={project.logoUrl} size={44} />
        <div className="min-w-0 flex-1">
          <H className="text-[19px] font-semibold tracking-tight">
            <Link to={`/projects/${project.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
              {project.name}
            </Link>
          </H>
          <p className="mt-0.5 truncate font-mono text-[12px] text-sub">{repoPath(project.repositoryUrl)}</p>
        </div>
        <span className="hidden shrink-0 text-[12.5px] text-sub sm:block">{project.category}</span>
      </div>
      <p className="mt-4 line-clamp-3 text-[15px] text-sub-strong">{project.shortDescription}</p>
      <div className="mt-4 mb-5 flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <Tag key={t}>{t}</Tag>
        ))}
      </div>
      <div className="mt-auto flex items-center gap-x-4 gap-y-2 border-t border-line pt-4">
        <ContributionBadge status={project.contributionStatus} short />
        <DifficultyLabel value={project.difficulty} />
        <span className="ml-auto text-[13.5px] font-medium whitespace-nowrap text-ink underline-offset-4 group-hover:underline" aria-hidden="true">
          View Project
        </span>
      </div>
    </article>
  );
}
