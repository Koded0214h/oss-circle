import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { EVENT_STATUSES, type PublicEvent, type PublicProject } from '../../../shared/schema.ts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { SelectField, TextArea, TextField } from '../../components/fields.tsx';
import { Button, EmptyState, ErrorNote, Spinner } from '../../components/ui.tsx';
import { api, ApiError, formatDate, useApi } from '../../lib/api.ts';
import { PageTitle, Panel, Toast } from './common.tsx';

type Form = Omit<PublicEvent, 'id'> & { id?: number };
type Day = Form['days'][number];

const SEVEN_DAY_TEMPLATE = (): Form => ({
  slug: '7-days-7-projects',
  title: '7 Days. 7 Projects. Real Contributions.',
  description:
    'Seven selected open-source projects will be introduced over seven days. Contributors will meet maintainers, explore repositories and work on real contribution opportunities.',
  eventType: 'sprint',
  startDate: '',
  endDate: '',
  participation: '',
  registrationUrl: '',
  meetingUrl: '',
  status: 'draft',
  days: Array.from({ length: 7 }, (_, i) => emptyDay(i + 1)),
});

const emptyDay = (day: number): Day => ({ day, date: '', projectSlug: '', maintainerIntro: '', walkthrough: '', sessionAt: '', meetingUrl: '', gettingStarted: '' });

export function EventsAdmin() {
  const { data, loading, error, reload } = useApi<{ items: PublicEvent[] }>('/api/admin/events');
  const projects = useApi<{ items: (PublicProject & { visibility: string })[] }>('/api/admin/projects');
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState('');
  const [deleting, setDeleting] = useState<PublicEvent | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const setDay = (i: number, patch: Partial<Day>) => form && set('days')(form.days.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const published = (projects.data?.items ?? []).filter((p) => p.visibility === 'published');

  async function save() {
    if (!form) return;
    const { id, ...body } = form;
    try {
      await api(id ? `/api/admin/events/${id}` : '/api/admin/events', { method: id ? 'PUT' : 'POST', json: body });
      setForm(null);
      setErrors({});
      setToast('Event saved');
      reload();
    } catch (e) {
      setErrors((e as ApiError).fields);
    }
  }

  async function remove() {
    if (!deleting) return;
    await api(`/api/admin/events/${deleting.id}`, { method: 'DELETE' }).catch(() => undefined);
    setDeleting(null);
    setToast('Event deleted');
    reload();
  }

  return (
    <>
      <PageTitle title="Sprints & events">
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setForm(SEVEN_DAY_TEMPLATE())}>
            New 7-day sprint
          </Button>
          <Button onClick={() => setForm({ ...SEVEN_DAY_TEMPLATE(), slug: '', title: '', description: '', days: [] })}>Add event</Button>
        </div>
      </PageTitle>
      <p className="-mt-3 mb-6 max-w-2xl text-[14px] text-sub-strong">Drafts stay private. Upcoming and ongoing sprints are promoted on the home page.</p>

      {form && (
        <form
          className="mb-8 space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Panel title={form.id ? 'Edit event' : 'New event'}>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Title" name="title" required value={form.title} onChange={set('title')} error={errors.title} />
              <TextField label="URL slug" name="slug" required value={form.slug} onChange={set('slug')} error={errors.slug} hint={form.slug && `/sprints/${form.slug}`} />
              <div className="sm:col-span-2">
                <TextArea label="Description" name="description" rows={3} value={form.description} onChange={set('description')} />
              </div>
              <TextField label="Start date" name="startDate" type="date" value={form.startDate} onChange={set('startDate')} error={errors.startDate} />
              <TextField label="End date" name="endDate" type="date" value={form.endDate} onChange={set('endDate')} error={errors.endDate} />
              <SelectField
                label="Status"
                name="status"
                options={EVENT_STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))}
                value={form.status}
                onChange={(v) => set('status')(v as Form['status'])}
              />
              <SelectField
                label="Type"
                name="eventType"
                options={[
                  { value: 'sprint', label: 'Contribution sprint' },
                  { value: 'showcase', label: 'Project showcase' },
                  { value: 'session', label: 'Maintainer session' },
                ]}
                value={form.eventType}
                onChange={(v) => set('eventType')(v as Form['eventType'])}
              />
              <TextField label="Registration link" name="registrationUrl" optional value={form.registrationUrl} onChange={set('registrationUrl')} error={errors.registrationUrl} />
              <TextField label="Main meeting link" name="meetingUrl" optional value={form.meetingUrl} onChange={set('meetingUrl')} error={errors.meetingUrl} />
              <div className="sm:col-span-2">
                <TextArea label="Participation instructions" name="participation" rows={3} value={form.participation} onChange={set('participation')} />
              </div>
            </div>
          </Panel>

          <Panel
            title="Daily schedule"
            actions={
              <Button type="button" variant="secondary" size="sm" onClick={() => set('days')([...form.days, emptyDay(form.days.length + 1)])}>
                Add day
              </Button>
            }
          >
            {form.days.length === 0 && <p className="text-[14px] text-sub">No days yet.</p>}
            <div className="space-y-4">
              {form.days.map((d, i) => (
                <div key={i} className="rounded-[12px] border border-line p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="font-mono text-[13px]">Day {d.day}</p>
                    <Button type="button" variant="ghost" size="sm" className="text-error" onClick={() => set('days')(form.days.filter((_, j) => j !== i).map((x, j) => ({ ...x, day: j + 1 })))}>
                      Remove
                    </Button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <TextField label="Date" name={`days.${i}.date`} type="date" value={d.date} onChange={(v) => setDay(i, { date: v })} />
                    <SelectField
                      label="Featured project"
                      name={`days.${i}.projectSlug`}
                      placeholder="To be announced"
                      options={published.map((p) => ({ value: p.slug, label: p.name }))}
                      value={d.projectSlug}
                      onChange={(v) => setDay(i, { projectSlug: v })}
                      hint={published.length ? undefined : 'Publish projects to select them'}
                    />
                    <TextField label="Session time" name={`days.${i}.sessionAt`} placeholder="18:00 WAT" value={d.sessionAt} onChange={(v) => setDay(i, { sessionAt: v })} />
                    <div className="sm:col-span-3">
                      <TextField label="Session meeting link" name={`days.${i}.meetingUrl`} optional value={d.meetingUrl} onChange={(v) => setDay(i, { meetingUrl: v })} error={errors[`days.${i}.meetingUrl`]} />
                    </div>
                    <TextArea label="Maintainer introduction" name={`days.${i}.maintainerIntro`} rows={3} value={d.maintainerIntro} onChange={(v) => setDay(i, { maintainerIntro: v })} />
                    <TextArea label="Repository walkthrough" name={`days.${i}.walkthrough`} rows={3} value={d.walkthrough} onChange={(v) => setDay(i, { walkthrough: v })} />
                    <TextArea label="Getting started" name={`days.${i}.gettingStarted`} rows={3} value={d.gettingStarted} onChange={(v) => setDay(i, { gettingStarted: v })} />
                  </div>
                </div>
              ))}
            </div>
          </Panel>
          <div className="flex gap-2">
            <Button type="submit" variant="dark">
              Save event
            </Button>
            <Button type="button" variant="secondary" onClick={() => setForm(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {error && <ErrorNote>{error.message}</ErrorNote>}
      {loading && !data ? (
        <Spinner />
      ) : !data?.items.length ? (
        <EmptyState title="No events yet." body="Start with the 7-day sprint template." />
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-line bg-surface">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-line text-[13px] text-sub">
              <tr>
                <th className="px-4 py-3 font-medium">Event</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Dates</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3">
                    <span className="font-medium">{e.title}</span>
                    {e.status !== 'draft' && (
                      <Link to={`/sprints/${e.slug}`} target="_blank" className="block font-mono text-[12px] text-sub hover:underline">
                        /sprints/{e.slug}
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3 capitalize">{e.status}</td>
                  <td className="px-4 py-3 font-mono text-[12px]">
                    {formatDate(e.startDate) || '—'}
                    {e.endDate && ` – ${formatDate(e.endDate)}`}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" onClick={() => setForm({ ...e })}>
                      Edit
                    </Button>
                    <Button variant="ghost" size="sm" className="text-error" onClick={() => setDeleting(e)}>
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
        <p>This removes the event and its schedule permanently.</p>
      </ConfirmDialog>
      <Toast message={toast} />
    </>
  );
}
