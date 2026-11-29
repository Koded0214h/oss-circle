import { useEffect, useState } from 'react';
import { Button, ErrorNote, Spinner } from '../../components/ui.tsx';
import { api, ApiError, formatDate, useApi } from '../../lib/api.ts';
import { PageTitle, Panel, Toast } from './common.tsx';

interface Status {
  configured: boolean;
  running: boolean;
  totals: { issues: number; repos: number };
  status: {
    state?: string;
    lastSyncAt?: string;
    source?: string;
    repos?: number;
    issues?: number;
    skipped?: number;
    durationMs?: number;
    lastError?: string;
    lastErrorAt?: string;
  } | null;
}

export function IssueFeedAdmin() {
  const { data, loading, error, reload } = useApi<Status>('/api/admin/issues/status');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  // refresh while a sync is running
  useEffect(() => {
    if (!data?.running) return;
    const t = setInterval(reload, 3000);
    return () => clearInterval(t);
  }, [data?.running, reload]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  async function sync() {
    setBusy(true);
    try {
      await api('/api/admin/issues/sync', { method: 'POST' });
      setToast('Sync started');
      reload();
    } catch (e) {
      setToast((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorNote>{error?.message ?? 'Could not load the feed status'}</ErrorNote>;
  const s = data.status;

  return (
    <>
      <PageTitle title="Good first issues feed">
        <Button onClick={sync} disabled={busy || data.running || !data.configured}>
          {data.running ? 'Syncing…' : 'Sync now'}
        </Button>
      </PageTitle>
      {!data.configured && (
        <div className="mb-6">
          <ErrorNote>Set GITHUB_TOKEN on the server to sync issues. A read-only token with public repository access is enough.</ErrorNote>
        </div>
      )}
      <div className="grid gap-6 md:grid-cols-3">
        <Panel title="Issues">
          <p className="text-[32px] font-semibold tracking-[-0.03em]">{data.totals.issues.toLocaleString()}</p>
          <p className="text-[13px] text-sub">across {data.totals.repos.toLocaleString()} repositories</p>
        </Panel>
        <Panel title="Last sync">
          <p className="text-[18px] font-medium">{s?.lastSyncAt ? formatDate(s.lastSyncAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Never'}</p>
          {s?.durationMs !== undefined && s.lastSyncAt && (
            <p className="mt-1 text-[13px] text-sub">
              {Math.round(s.durationMs / 1000)}s, {s.skipped ?? 0} repositories skipped, list from {s.source === 'upstream' ? 'goodfirstissue.dev' : 'bundled snapshot'}
            </p>
          )}
        </Panel>
        <Panel title="State">
          <p className={`text-[18px] font-medium capitalize ${s?.state === 'failed' ? 'text-error' : ''}`}>{data.running ? 'Running' : (s?.state ?? 'Not run yet')}</p>
          {s?.lastError && <p className="mt-1 text-[13px] text-error">{s.lastError}</p>}
        </Panel>
      </div>
      <p className="mt-6 max-w-2xl text-[13.5px] text-sub-strong">
        The sync follows goodfirstissue.dev: their curated repository list and labels, skipping archived repositories and those without a push in 90
        days, keeping each one's 10 newest labelled open issues. Published OSS Circle projects are always included. It runs every few hours
        automatically.
      </p>
      <Toast message={toast} />
    </>
  );
}
