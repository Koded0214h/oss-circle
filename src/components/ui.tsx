import { Link, type LinkProps } from 'react-router';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { CONTRIBUTION_STATUSES, type ContributionStatus } from '../../shared/schema.ts';

type Variant = 'primary' | 'secondary' | 'ghost' | 'dark' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'btn-tex bg-lime text-on-accent border border-ink/15 hover:bg-lime-deep',
  secondary: 'btn-tex bg-surface text-ink border border-line-strong hover:border-ink',
  ghost: 'bg-transparent text-ink border border-transparent hover:bg-muted',
  dark: 'btn-tex btn-tex-dark bg-ink text-contrast border border-ink hover:opacity-90',
  danger: 'bg-surface text-error border border-error/40 hover:border-error hover:bg-error/5',
};

const sizes = {
  sm: 'h-8 px-3.5 text-[13px]',
  md: 'h-10 px-[18px] text-[14.5px]',
  lg: 'h-12 px-6 text-[15px]',
};

export function buttonClass(variant: Variant = 'primary', size: keyof typeof sizes = 'md', extra = '') {
  return `inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none ${variants[variant]} ${sizes[size]} ${extra}`;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: LinkProps & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function ExternalButton({
  href,
  children,
  variant = 'secondary',
  size = 'md',
  className = '',
}: {
  href: string;
  children: ReactNode;
  variant?: Variant;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass(variant, size, className)}>
      {children}
      <ExternalIcon />
    </a>
  );
}

export function ExternalIcon({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M6 3H3.5A.5.5 0 0 0 3 3.5v9a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V10M9 3h4v4M13 3 7.5 8.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Tag({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'dark' }) {
  return (
    <span
      className={`inline-flex items-center rounded-[6px] px-2 py-0.5 font-mono text-[12px] leading-5 ${
        tone === 'dark' ? 'bg-white/10 text-white/85' : 'bg-muted text-sub-strong'
      }`}
    >
      {children}
    </span>
  );
}

const statusStyle: Record<ContributionStatus, { dot: string; text: string }> = {
  active: { dot: 'bg-success', text: 'text-success' },
  limited: { dot: 'bg-warning', text: 'text-warning' },
  closed: { dot: 'bg-sub', text: 'text-sub-strong' },
};

export function ContributionBadge({ status, short = false }: { status: ContributionStatus; short?: boolean }) {
  const label = CONTRIBUTION_STATUSES.find((s) => s.value === status)?.label ?? status;
  const shortLabel = { active: 'Accepting contributors', limited: 'Limited availability', closed: 'Not accepting' }[status];
  const s = statusStyle[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${s.text}`}>
      <span className={`size-2 rounded-full ${s.dot}`} aria-hidden="true" />
      {short ? shortLabel : label}
    </span>
  );
}

export function DifficultyLabel({ value }: { value: string }) {
  if (!value) return null;
  const bars = { Beginner: 1, Intermediate: 2, Advanced: 3, 'All levels': 0 }[value] ?? 0;
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-sub-strong">
      {bars > 0 && (
        <span className="flex items-end gap-[2px]" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <span key={i} className={`w-[3px] rounded-sm ${i <= bars ? 'bg-ink' : 'bg-line-strong'}`} style={{ height: 4 + i * 3 }} />
          ))}
        </span>
      )}
      {value}
    </span>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="grid-paper rounded-[var(--radius-card)] border border-dashed border-line-strong px-6 py-14 text-center">
      <p className="text-[17px] font-medium">{title}</p>
      {body && <p className="mx-auto mt-2 max-w-md text-[15px] text-sub-strong">{body}</p>}
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-10 text-[14px] text-sub">
      <span className="size-4 animate-spin rounded-full border-2 border-line-strong border-t-ink" aria-hidden="true" />
      {label}…
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-[var(--radius-control)] border border-error/30 bg-error/5 px-4 py-3 text-[14px] text-error">
      {children}
    </div>
  );
}

export function SectionHeading({ title, intro, action }: { title: string; intro?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <h2 className="text-[28px] font-semibold sm:text-[34px]">{title}</h2>
        {intro && <p className="mt-3 text-[16px] text-sub-strong">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

export function GithubIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

/** Initial-based placeholder used when a project has no logo. */
export function ProjectMark({ name, logoUrl, size = 40 }: { name: string; logoUrl?: string; size?: number }) {
  if (logoUrl)
    return (
      <img
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 rounded-[8px] border border-line bg-surface object-contain"
        style={{ width: size, height: size }}
      />
    );
  const initials = name
    .split(/[\s-_]+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-[8px] bg-ink font-mono text-[13px] font-medium text-lime"
      style={{ width: size, height: size, fontSize: size * 0.34 }}
    >
      {initials}
    </span>
  );
}
