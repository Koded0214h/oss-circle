import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { SUBMISSION_STATUSES, SUBMISSION_STATUS_LABELS, type Submission, type SubmissionStatus } from '../../../shared/schema.ts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { TextArea } from '../../components/fields.tsx';
import { Button, EmptyState, ErrorNote, ExternalIcon, LinkButton, Spinner, Tag } from '../../components/ui.tsx';
import { api, ApiError, formatDate, useApi } from '../../lib/api.ts';
import { PageTitle, Panel, SubmissionStatusBadge, Toast } from './common.tsx';

interface ListItem {
  id: number;
  projectName: string;
  submitterName: string;
  submitterGithub: string;
  category: string;
  languages: string[];
  status: SubmissionStatus;
  submittedAt: string;
}

export function SubmissionsList() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const { data, loading, error } = useApi<{ items: ListItem[] }>(`/api/admin/submissions${status ? `?status=${status}` : ''}`);

  return (
    <>
      <PageTitle title="Submissions" />
      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {['', ...SUBMISSION_STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            aria-pressed={status === s}
            onClick={() => setParams(s ? { status: s } : {})}
            className={`rounded-full px-3 py-1 text-[13px] ${status === s ? 'bg-ink text-contrast' : 'bg-surface text-sub-strong ring-1 ring-line hover:ring-ink'}`}
          >
            {s ? SUBMISSION_STATUS_LABELS[s as SubmissionStatus] : 'All'}
          </button>
        ))}
      </div>
      {error && <ErrorNote>{error.message}</ErrorNote>}
      {loading && !data ? (
        <Spinner />
      ) : !data?.items.length ? (
        <EmptyState title="No submissions here." body={status ? 'Try another status filter.' : 'New project submissions will appear here.'} />
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-line bg-surface">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-line text-[13px] text-sub">
              <tr>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Submitted by</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((s) => (
                <tr key={s.id} className="hover:bg-bg">
                  <td className="px-4 py-3">
                    <Link to={`/admin/submissions/${s.id}`} className="font-medium hover:underline">
                      {s.projectName}
                    </Link>
                    <div className="mt-1 flex gap-1">
                      {s.languages.slice(0, 3).map((l) => (
                        <Tag key={l}>{l}</Tag>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {s.submitterName}
                    <span className="block font-mono text-[12px] text-sub">@{s.submitterGithub}</span>
                  </td>
                  <td className="px-4 py-3 text-sub-strong">{s.category}</td>
                  <td className="px-4 py-3">
                    <SubmissionStatusBadge status={s.status} />
                  </td>
                  <td className="px-4 py-3 font-mono text-[12px] whitespace-nowrap text-sub">{formatDate(s.submittedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

interface Detail {
  id: number;
  status: SubmissionStatus;
  data: Submission;
  submitterEmail: string;
  logoPath: string;
  repoCheck: { verified: boolean; exists?: boolean; isPublic?: boolean; license?: string | null; archived?: boolean; reason?: string };
  reviewerNotes: string;
  projectId: number | null;
  submittedAt: string;
  events: { id: number; kind: string; body: string; fromStatus: string | null; toStatus: string | null; createdAt: string }[];
}

const CHECKLIST = [
  'The repository is public and accessible',
  'The project has an OSI-approved licence',
  'The project has a clear description',
  'The repository has usable documentation',
  'Setup instructions are available',
  'Contribution guidelines exist or can be established',
  'There are genuine contribution opportunities',
  'Maintainer contact details are valid',
  'The maintainer is willing to engage with contributors',
  'The project is not malicious, deceptive or otherwise unsuitable',
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === '' || children === undefined || children === null) return null;
  return (
    <div className="grid gap-1 py-2.5 sm:grid-cols-[200px_1fr]">
      <dt className="text-[13px] text-sub">{label}</dt>
      <dd className="text-[14px] break-words whitespace-pre-line">{children}</dd>
    </div>
  );
}

const ext = (url: string) =>
  url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
      {url} <ExternalIcon className="size-3" />
    </a>
  ) : (
    ''
  );

const ANSWERS: Record<string, string> = { yes: 'Yes', no: 'No', not_sure: 'Not sure', depends: 'Depends on availability', possibly: 'Possibly' };

type Action = { status: SubmissionStatus; label: string; needsMessage?: boolean; danger?: boolean };
const ACTIONS: Action[] = [
  { status: 'under_review', label: 'Start review' },
  { status: 'needs_info', label: 'Request more information', needsMessage: true },
  { status: 'approved', label: 'Approve' },
  { status: 'rejected', label: 'Reject', danger: true },
];

export function SubmissionDetail() {
  const { id } = useParams();
  const { data: s, loading, error, setData } = useApi<Detail>(`/api/admin/submissions/${id}`);
  const [note, setNote] = useState('');
  const [action, setAction] = useState<Action | null>(null);
  const [message, setMessage] = useState('');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [actionError, setActionError] = useState('');
  const [checked, setChecked] = useState<boolean[]>(() => CHECKLIST.map(() => false));

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  if (loading && !s) return <Spinner />;
  if (error || !s) return <ErrorNote>{error?.message ?? 'Submission not found'}</ErrorNote>;
  const d = s.data;

  async function runAction() {
    if (!action) return;
    setBusy(true);
    setActionError('');
    try {
      const res = await api<Detail>(`/api/admin/submissions/${s!.id}/status`, { method: 'POST', json: { status: action.status, message, notify } });
      setData(res);
      setToast(`${SUBMISSION_STATUS_LABELS[action.status]}${notify && action.status !== 'under_review' ? ' — maintainer emailed' : ''}`);
      setAction(null);
      setMessage('');
    } catch (e) {
      setActionError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function publishNow() {
    setBusy(true);
    try {
      await api(`/api/admin/projects/${s!.projectId}/publish`, { method: 'POST' });
      setData(await api<Detail>(`/api/admin/submissions/${s!.id}`));
      setToast('Published');
    } catch (e) {
      setToast((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function addNote() {
    if (!note.trim()) return;
    try {
      setData(await api<Detail>(`/api/admin/submissions/${s!.id}/notes`, { method: 'POST', json: { note } }));
      setNote('');
      setToast('Note added');
    } catch (e) {
      setToast((e as ApiError).message);
    }
  }

  const rc = s.repoCheck;
  const repoLine = !rc.verified
    ? `Not verified automatically (${rc.reason ?? 'unknown'}) — check manually`
    : rc.isPublic
      ? `Public repository${rc.license ? `, licence detected: ${rc.license}` : ', no licence detected'}${rc.archived ? ', archived' : ''}`
      : 'Not public or not found';

  return (
    <>
      <Link to="/admin" className="text-[13px] text-sub hover:text-ink">
        All submissions
      </Link>
      <PageTitle title={d.projectName}>
        <div className="flex items-center gap-3">
          <SubmissionStatusBadge status={s.status} />
          {s.projectId && (
            <LinkButton to={`/admin/projects/${s.projectId}`} variant="secondary" size="sm">
              Edit project listing
            </LinkButton>
          )}
        </div>
      </PageTitle>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Panel title="Project">
            <dl className="divide-y divide-line">
              <Row label="Short description">{d.shortDescription}</Row>
              <Row label="Full description">{d.fullDescription}</Row>
              <Row label="Repository">{ext(d.repositoryUrl)}</Row>
              <Row label="Repository check">
                <span className={rc.verified && rc.isPublic && rc.license ? 'text-success' : 'text-warning'}>{repoLine}</span>
              </Row>
              <Row label="Website">{ext(d.websiteUrl)}</Row>
              <Row label="Logo">{s.logoPath ? <img src={s.logoPath} alt="Submitted logo" className="size-16 rounded-[8px] border border-line object-contain" /> : ''}</Row>
              <Row label="Category">{d.category}</Row>
            </dl>
          </Panel>
          <Panel title="Technical">
            <dl className="divide-y divide-line">
              <Row label="Languages">{d.languages.join(', ')}</Row>
              <Row label="Technologies">{d.technologies.join(', ')}</Row>
              <Row label="Stage">{d.projectStage}</Row>
              <Row label="Looking for">{d.contributionAreas.join(', ')}</Row>
            </dl>
          </Panel>
          <Panel title="Contribution opportunities">
            <dl className="divide-y divide-line">
              <Row label="Contributors would work on">{d.contributorWork}</Row>
              <Row label="Beginner-friendly issues">{ANSWERS[d.hasBeginnerIssues]}</Row>
              <Row label="Selected issues">
                {d.issueLinks.length ? (
                  <ul className="space-y-1">
                    {d.issueLinks.map((l) => (
                      <li key={l}>{ext(l)}</li>
                    ))}
                  </ul>
                ) : (
                  ''
                )}
              </Row>
              <Row label="Documentation">{ext(d.documentationUrl)}</Row>
            </dl>
          </Panel>
          <Panel title="Maintainer (private)">
            <dl className="divide-y divide-line">
              <Row label="Name">{d.submitterName}</Row>
              <Row label="GitHub">{ext(`https://github.com/${d.submitterGithub}`)}</Row>
              <Row label="Email">
                <a href={`mailto:${s.submitterEmail}`} className="underline underline-offset-2">
                  {s.submitterEmail}
                </a>
              </Row>
              <Row label="Role">{d.submitterRole}</Row>
              <Row label="Authorised">{ANSWERS[d.isAuthorised]}</Row>
              <Row label="Can support contributors">{ANSWERS[d.canSupportContributors]}</Row>
              <Row label="Walkthrough availability">{ANSWERS[d.walkthroughAvailability]}</Row>
              <Row label="Community channel">{ext(d.publicContactUrl)}</Row>
            </dl>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Decision">
            <div className="grid gap-2">
              {ACTIONS.filter((a) => a.status !== s.status).map((a) => (
                <Button
                  key={a.status}
                  variant={a.danger ? 'danger' : a.status === 'approved' ? 'primary' : 'secondary'}
                  onClick={() => {
                    setAction(a);
                    setActionError('');
                    setNotify(true);
                  }}
                  disabled={s.status === 'published' || s.status === 'unlisted'}
                >
                  {a.label}
                </Button>
              ))}
            </div>
            {s.status === 'approved' && s.projectId && (
              <div className="mt-4 rounded-xl bg-success/10 p-3">
                <p className="text-[13px] text-sub-strong">Approved as a draft. It isn't on the site until you publish it.</p>
                <Button className="mt-2 w-full" onClick={publishNow} disabled={busy}>
                  Publish now
                </Button>
              </div>
            )}
            {(s.status === 'approved' || s.status === 'published' || s.status === 'unlisted') && s.projectId && (
              <p className="mt-4 text-[13px] text-sub-strong">
                Edit the listing, publish or unlist it on the{' '}
                <Link to={`/admin/projects/${s.projectId}`} className="font-medium text-ink underline">
                  project listing
                </Link>
                .
              </p>
            )}
          </Panel>

          <Panel title="Review checklist">
            <ul className="space-y-2">
              {CHECKLIST.map((c, i) => (
                <li key={c}>
                  <label className="flex items-start gap-2.5 text-[14px]">
                    <input type="checkbox" className="mt-1 size-4 accent-ink" checked={checked[i]} onChange={() => setChecked((x) => x.map((v, j) => (j === i ? !v : v)))} />
                    {c}
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-sub">Not based on popularity, stars or reputation. Record conclusions as a note.</p>
          </Panel>

          <Panel title="Internal notes">
            {s.reviewerNotes && <p className="mb-4 rounded-[10px] bg-muted p-3 text-[13px] whitespace-pre-line">{s.reviewerNotes}</p>}
            <TextArea label="Add a note" name="note" rows={3} value={note} onChange={setNote} hint="Visible to reviewers only." />
            <Button variant="secondary" size="sm" className="mt-3" onClick={addNote} disabled={!note.trim()}>
              Add note
            </Button>
          </Panel>

          <Panel title="History">
            <ol className="space-y-3 text-[13px]">
              <li>
                <span className="font-mono text-sub">{formatDate(s.submittedAt)}</span> Submitted
              </li>
              {s.events.map((e) => (
                <li key={e.id}>
                  <span className="font-mono text-sub">{formatDate(e.createdAt)}</span>{' '}
                  {e.kind === 'status' && e.toStatus
                    ? `Status → ${SUBMISSION_STATUS_LABELS[e.toStatus as SubmissionStatus]}`
                    : e.kind === 'email'
                      ? `Emailed: ${e.body}`
                      : 'Note added'}
                  {e.kind === 'status' && e.body && <span className="mt-1 block text-sub-strong">“{e.body}”</span>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={!!action}
        title={action?.label ?? ''}
        confirmLabel={action?.label ?? ''}
        danger={action?.danger}
        busy={busy}
        onCancel={() => setAction(null)}
        onConfirm={runAction}
      >
        {action?.status === 'approved' && <p>This creates a draft listing. Publish it afterwards to show it on the site.</p>}
        {(action?.needsMessage || action?.status === 'rejected') && (
          <div className="mt-2">
            <TextArea
              label={action.needsMessage ? 'What do you need from the maintainer?' : 'Reason (included in the email)'}
              name="message"
              rows={4}
              value={message}
              onChange={setMessage}
              required={action.needsMessage}
            />
          </div>
        )}
        {action && action.status !== 'under_review' && (
          <label className="mt-4 flex items-center gap-2 text-[14px] text-ink">
            <input type="checkbox" className="size-4 accent-ink" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
            Email the maintainer
          </label>
        )}
        {actionError && (
          <div className="mt-3">
            <ErrorNote>{actionError}</ErrorNote>
          </div>
        )}
      </ConfirmDialog>
      <Toast message={toast} />
    </>
  );
}
