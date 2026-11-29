import type { PublicOpportunity } from '../../shared/schema.ts';
import { formatDate } from '../lib/api.ts';
import { ExternalIcon } from './ui.tsx';

const STATUS: Record<string, { label: string; cls: string }> = {
  open: { label: 'Open', cls: 'bg-lime text-on-accent' },
  upcoming: { label: 'Upcoming', cls: 'bg-info/10 text-info' },
  ongoing: { label: 'Ongoing', cls: 'bg-success/10 text-success' },
  closed: { label: 'Closed', cls: 'bg-muted text-sub-strong' },
};

export function OpportunityCard({ item }: { item: PublicOpportunity }) {
  const s = STATUS[item.status] ?? STATUS.closed;
  const closed = item.status === 'closed';
  return (
    <article className={`flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6 ${closed ? 'opacity-75' : ''}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] text-sub">{item.category}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${s.cls}`}>{s.label}</span>
      </div>
      <h3 className="mt-3 text-[19px] font-semibold tracking-tight">{item.title}</h3>
      <p className="text-[14px] text-sub-strong">{item.organisation}</p>
      <p className="mt-3 text-[15px] text-sub-strong">{item.description}</p>
      <dl className="mt-4 mb-5 space-y-2 text-[14px]">
        {item.eligibility && (
          <div>
            <dt className="font-medium">Eligibility</dt>
            <dd className="text-sub-strong">{item.eligibility}</dd>
          </div>
        )}
        {item.compensation && (
          <div>
            <dt className="font-medium">Compensation</dt>
            <dd className="text-sub-strong">{item.compensation}</dd>
          </div>
        )}
      </dl>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
        <span className="font-mono text-[12px] text-sub">
          {item.deadline ? `${closed ? 'Closed' : 'Deadline'} ${formatDate(item.deadline)}` : 'No fixed deadline'}
        </span>
        {!closed && (
          <a
            href={item.applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium underline underline-offset-4 hover:decoration-2"
          >
            Official page <ExternalIcon />
            <span className="sr-only">for {item.title} (opens in a new tab)</span>
          </a>
        )}
      </div>
    </article>
  );
}
