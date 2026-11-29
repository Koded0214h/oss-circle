import { useEffect, useState } from 'react';
import { OPPORTUNITY_CATEGORIES, OPPORTUNITY_STATUSES, type PublicOpportunity } from '../../../shared/schema.ts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { Checkbox, SelectField, TextArea, TextField } from '../../components/fields.tsx';
import { Button, EmptyState, ErrorNote, Spinner } from '../../components/ui.tsx';
import { api, ApiError, formatDate, useApi } from '../../lib/api.ts';
import { PageTitle, Panel, Toast } from './common.tsx';

type Form = Omit<PublicOpportunity, 'id' | 'updatedAt'> & { id?: number };
const EMPTY: Form = {
  title: '',
  organisation: '',
  description: '',
  category: 'Mentorship programme',
  eligibility: '',
  compensation: '',
  deadline: '',
  applicationUrl: '',
  status: 'upcoming',
  verified: false,
};

export function OpportunitiesAdmin() {
  const { data, loading, error, reload } = useApi<{ items: PublicOpportunity[] }>('/api/admin/opportunities');
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState('');
  const [deleting, setDeleting] = useState<PublicOpportunity | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  async function save() {
    if (!form) return;
    const { id, ...body } = form;
    try {
      await api(id ? `/api/admin/opportunities/${id}` : '/api/admin/opportunities', { method: id ? 'PUT' : 'POST', json: body });
      setForm(null);
      setErrors({});
      setToast('Opportunity saved');
      reload();
    } catch (e) {
      setErrors((e as ApiError).fields);
    }
  }

  async function remove() {
    if (!deleting) return;
    await api(`/api/admin/opportunities/${deleting.id}`, { method: 'DELETE' }).catch(() => undefined);
    setDeleting(null);
    setToast('Opportunity deleted');
    reload();
  }

  return (
    <>
      <PageTitle title="Opportunities">
        <Button onClick={() => setForm({ ...EMPTY })}>Add opportunity</Button>
      </PageTitle>
      <p className="-mt-3 mb-6 max-w-2xl text-[14px] text-sub-strong">
        Only entries marked verified appear publicly. Entries whose deadline has passed show as closed automatically.
      </p>

      {form && (
        <div className="mb-8">
          <Panel title={form.id ? 'Edit opportunity' : 'New opportunity'}>
            <form
              className="grid gap-5 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <TextField label="Name" name="title" required value={form.title} onChange={set('title')} error={errors.title} />
              <TextField label="Organisation" name="organisation" required value={form.organisation} onChange={set('organisation')} error={errors.organisation} />
              <div className="sm:col-span-2">
                <TextArea label="Description" name="description" required rows={3} value={form.description} onChange={set('description')} error={errors.description} />
              </div>
              <SelectField label="Category" name="category" options={OPPORTUNITY_CATEGORIES} value={form.category} onChange={(v) => set('category')(v as Form['category'])} error={errors.category} />
              <SelectField
                label="Status"
                name="status"
                options={OPPORTUNITY_STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))}
                value={form.status}
                onChange={(v) => set('status')(v as Form['status'])}
                error={errors.status}
              />
              <TextArea label="Eligibility" name="eligibility" rows={2} value={form.eligibility} onChange={set('eligibility')} />
              <TextArea label="Compensation or stipend" name="compensation" rows={2} optional value={form.compensation} onChange={set('compensation')} />
              <TextField label="Application deadline" name="deadline" type="date" optional value={form.deadline} onChange={set('deadline')} error={errors.deadline} />
              <TextField label="Official application link" name="applicationUrl" required value={form.applicationUrl} onChange={set('applicationUrl')} error={errors.applicationUrl} />
              <div className="sm:col-span-2">
                <Checkbox name="verified" checked={form.verified} onChange={set('verified')}>
                  I've checked these details against the official source
                </Checkbox>
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" variant="dark">
                  Save opportunity
                </Button>
                <Button type="button" variant="secondary" onClick={() => setForm(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      {error && <ErrorNote>{error.message}</ErrorNote>}
      {loading && !data ? (
        <Spinner />
      ) : !data?.items.length ? (
        <EmptyState title="No opportunities yet." body="Add verified programmes, grants and mentorships." />
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-line bg-surface">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-line text-[13px] text-sub">
              <tr>
                <th className="px-4 py-3 font-medium">Opportunity</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Deadline</th>
                <th className="px-4 py-3 font-medium">Public</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3">
                    <span className="font-medium">{o.title}</span>
                    <span className="block text-[13px] text-sub">{o.organisation}</span>
                  </td>
                  <td className="px-4 py-3 capitalize">{o.status}</td>
                  <td className="px-4 py-3 font-mono text-[12px]">{formatDate(o.deadline) || '—'}</td>
                  <td className="px-4 py-3">{o.verified ? 'Yes' : <span className="text-warning">Unverified</span>}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" onClick={() => setForm({ ...o })}>
                      Edit
                    </Button>
                    <Button variant="ghost" size="sm" className="text-error" onClick={() => setDeleting(o)}>
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog open={!!deleting} title={`Delete ${deleting?.title}?`} confirmLabel="Delete" danger onCancel={() => setDeleting(null)} onConfirm={remove}>
        <p>This removes the opportunity permanently.</p>
      </ConfirmDialog>
      <Toast message={toast} />
    </>
  );
}
