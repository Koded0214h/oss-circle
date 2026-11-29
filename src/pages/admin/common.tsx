import type { ReactNode } from 'react';
import { SUBMISSION_STATUS_LABELS, type SubmissionStatus } from '../../../shared/schema.ts';

const STATUS_TONE: Record<SubmissionStatus, string> = {
  pending_review: 'bg-warning/12 text-warning',
  under_review: 'bg-info/10 text-info',
  needs_info: 'bg-warning/12 text-warning',
  approved: 'bg-success/10 text-success',
  rejected: 'bg-error/10 text-error',
  published: 'bg-lime text-on-accent',
  unlisted: 'bg-muted text-sub-strong',
};

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap ${STATUS_TONE[status]}`}>
      {SUBMISSION_STATUS_LABELS[status]}
    </span>
  );
}

export function VisibilityBadge({ visibility }: { visibility: 'draft' | 'published' | 'unlisted' }) {
  const cls = { draft: 'bg-muted text-sub-strong', published: 'bg-lime text-on-accent', unlisted: 'bg-warning/12 text-warning' }[visibility];
  const label = { draft: 'Draft', published: 'Published', unlisted: 'Unlisted' }[visibility];
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium ${cls}`}>{label}</span>;
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-[26px] font-semibold">{title}</h1>
      {children}
    </div>
  );
}

export function Panel({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="rounded-[14px] border border-line bg-surface p-5">
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Toast({ message, tone = 'success' }: { message: string; tone?: 'success' | 'error' }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className={`fixed right-4 bottom-4 z-50 rounded-full px-4 py-2.5 text-[14px] font-medium shadow-lg ${tone === 'success' ? 'bg-ink text-contrast' : 'bg-error text-white'}`}
    >
      {message}
    </div>
  );
}
