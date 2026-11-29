import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  CATEGORIES,
  CONTRIBUTION_AREAS,
  CONTRIBUTION_STATUSES,
  DIFFICULTIES,
  LANGUAGE_SUGGESTIONS,
  PROJECT_STAGES,
  type PublicProject,
} from '../../../shared/schema.ts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { Checkbox, ChoiceGroup, MultiChoice, SelectField, TagInput, TextArea, TextField } from '../../components/fields.tsx';
import { Button, EmptyState, ErrorNote, LinkButton, Spinner } from '../../components/ui.tsx';
import { api, ApiError, formatDate, useApi } from '../../lib/api.ts';
import { PageTitle, Panel, Toast, VisibilityBadge } from './common.tsx';

type AdminProject = PublicProject & { id: number; visibility: 'draft' | 'published' | 'unlisted'; submissionId: number | null; createdAt: string };
type Issue = PublicProject['issues'][number];

export function ProjectsList() {
  const { data, loading, error } = useApi<{ items: AdminProject[] }>('/api/admin/projects');
  return (
    <>
      <PageTitle title="Projects" />
      {error && <ErrorNote>{error.message}</ErrorNote>}
      {loading && !data ? (
        <Spinner />
      ) : !data?.items.length ? (
        <EmptyState title="No projects yet." body="Approving a submission creates a draft listing here." />
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-line bg-surface">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-line text-[13px] text-sub">
              <tr>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Visibility</th>
                <th className="px-4 py-3 font-medium">Featured</th>
                <th className="px-4 py-3 font-medium">Difficulty</th>
                <th className="px-4 py-3 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((p) => (
                <tr key={p.id} className="hover:bg-bg">
                  <td className="px-4 py-3">
                    <Link to={`/admin/projects/${p.id}`} className="font-medium hover:underline">
                      {p.name}
                    </Link>
                    <span className="block font-mono text-[12px] text-sub">/projects/{p.slug}</span>
                  </td>
                  <td className="px-4 py-3">
                    <VisibilityBadge visibility={p.visibility} />
                  </td>
                  <td className="px-4 py-3">{p.featured ? 'Yes' : ''}</td>
                  <td className="px-4 py-3 text-sub-strong">{p.difficulty || <span className="text-warning">Not set</span>}</td>
                  <td className="px-4 py-3 font-mono text-[12px] text-sub">{formatDate(p.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const emptyIssue = (): Issue => ({ title: '', url: '', difficulty: '', skills: [], contributionType: '', description: '' });

export function ProjectEdit() {
  const { id } = useParams();
  const { data, loading, error, setData } = useApi<AdminProject>(`/api/admin/projects/${id}`);
  const [form, setForm] = useState<AdminProject | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [confirm, setConfirm] = useState<'publish' | 'unlist' | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  if (loading && !form) return <Spinner />;
  if (error || !form) return <ErrorNote>{error?.message ?? 'Project not found'}</ErrorNote>;

  const set = <K extends keyof AdminProject>(k: K) => (v: AdminProject[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const setIssue = (i: number, patch: Partial<Issue>) => set('issues')(form.issues.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const dirty = JSON.stringify(form) !== JSON.stringify(data);

  async function save() {
    setSaving(true);
    setErrors({});
    try {
      const saved = await api<AdminProject>(`/api/admin/projects/${form!.id}`, { method: 'PUT', json: form });
      setData(saved);
      setToast('Changes saved');
      return true;
    } catch (e) {
      const err = e as ApiError;
      setErrors(err.fields);
      setToast(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function changeVisibility() {
    if (!confirm) return;
    setBusy(true);
    try {
      if (dirty && !(await save())) return;
      const res = await api<AdminProject>(`/api/admin/projects/${form!.id}/${confirm}`, { method: 'POST' });
      setData(res);
      setToast(confirm === 'publish' ? 'Published' : 'Unlisted');
    } catch (e) {
      setToast((e as ApiError).message);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  return (
    <>
      <Link to="/admin/projects" className="text-[13px] text-sub hover:text-ink">
        All projects
      </Link>
      <PageTitle title={form.name}>
        <div className="flex flex-wrap items-center gap-2">
          <VisibilityBadge visibility={data!.visibility} />
          {data!.visibility === 'published' && (
            <LinkButton to={`/projects/${data!.slug}`} target="_blank" variant="ghost" size="sm">
              View public page
            </LinkButton>
          )}
          {form.submissionId && (
            <LinkButton to={`/admin/submissions/${form.submissionId}`} variant="ghost" size="sm">
              Original submission
            </LinkButton>
          )}
          {data!.visibility === 'published' ? (
            <Button variant="danger" size="sm" onClick={() => setConfirm('unlist')}>
              Unlist
            </Button>
          ) : (
            <Button size="sm" onClick={() => setConfirm('publish')}>
              Publish
            </Button>
          )}
        </div>
      </PageTitle>

      <form
        className="grid gap-6 lg:grid-cols-[1fr_340px]"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="space-y-6">
          <Panel title="Listing">
            <div className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField label="Name" name="name" required value={form.name} onChange={set('name')} error={errors.name} />
                <TextField label="URL slug" name="slug" required value={form.slug} onChange={set('slug')} error={errors.slug} hint={`/projects/${form.slug}`} />
              </div>
              <TextArea label="Short description" name="shortDescription" rows={2} maxLength={300} value={form.shortDescription} onChange={set('shortDescription')} error={errors.shortDescription} />
              <TextArea label="Full description" name="fullDescription" rows={6} value={form.fullDescription} onChange={set('fullDescription')} error={errors.fullDescription} />
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField label="Repository URL" name="repositoryUrl" value={form.repositoryUrl} onChange={set('repositoryUrl')} error={errors.repositoryUrl} />
                <TextField label="Website" name="websiteUrl" optional value={form.websiteUrl} onChange={set('websiteUrl')} error={errors.websiteUrl} />
                <TextField label="Logo URL" name="logoUrl" optional value={form.logoUrl} onChange={set('logoUrl')} error={errors.logoUrl} />
                <SelectField label="Category" name="category" options={CATEGORIES} value={form.category} onChange={(v) => set('category')(v)} error={errors.category} />
              </div>
            </div>
          </Panel>

          <Panel title="Technical overview">
            <div className="space-y-5">
              <TagInput label="Languages" name="languages" suggestions={LANGUAGE_SUGGESTIONS} max={10} value={form.languages} onChange={set('languages')} error={errors.languages} />
              <TagInput label="Frameworks and technologies" name="technologies" value={form.technologies} onChange={set('technologies')} error={errors.technologies} />
              <SelectField label="Project stage" name="projectStage" options={PROJECT_STAGES} value={form.projectStage} onChange={set('projectStage')} error={errors.projectStage} />
              <TextArea label="Architecture" name="architecture" optional rows={4} value={form.architecture} onChange={set('architecture')} />
              <TextArea label="Development requirements" name="devRequirements" optional rows={3} value={form.devRequirements} onChange={set('devRequirements')} hint="e.g. Node 20+, Docker, PostgreSQL 16" />
            </div>
          </Panel>

          <Panel title="Contribution opportunities">
            <div className="space-y-5">
              <MultiChoice label="Contribution areas" name="contributionAreas" options={CONTRIBUTION_AREAS} value={form.contributionAreas} onChange={(v) => set('contributionAreas')(v as AdminProject['contributionAreas'])} />
              <TextArea label="What contributors would work on" name="contributorWork" rows={4} value={form.contributorWork} onChange={set('contributorWork')} />
              <div>
                <p className="mb-2 text-[14px] font-medium">Curated issues</p>
                <p className="mb-3 text-[13px] text-sub-strong">Read each issue before setting its difficulty. Don't rely on the title or labels alone.</p>
                <div className="space-y-3">
                  {form.issues.map((issue, i) => (
                    <div key={i} className="rounded-[12px] border border-line p-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <TextField label="Issue title" name={`issues.${i}.title`} value={issue.title} onChange={(v) => setIssue(i, { title: v })} error={errors[`issues.${i}.title`]} />
                        <TextField label="Issue URL" name={`issues.${i}.url`} value={issue.url} onChange={(v) => setIssue(i, { url: v })} error={errors[`issues.${i}.url`]} />
                        <SelectField label="Difficulty" name={`issues.${i}.difficulty`} options={DIFFICULTIES} placeholder="Not reviewed" value={issue.difficulty} onChange={(v) => setIssue(i, { difficulty: v as Issue['difficulty'] })} />
                        <SelectField label="Contribution type" name={`issues.${i}.type`} options={CONTRIBUTION_AREAS} placeholder="Not set" value={issue.contributionType} onChange={(v) => setIssue(i, { contributionType: v as Issue['contributionType'] })} />
                        <div className="sm:col-span-2">
                          <TagInput label="Required skills" name={`issues.${i}.skills`} max={10} value={issue.skills} onChange={(v) => setIssue(i, { skills: v })} />
                        </div>
                        <div className="sm:col-span-2">
                          <TextArea label="Short description" name={`issues.${i}.description`} rows={2} value={issue.description} onChange={(v) => setIssue(i, { description: v })} />
                        </div>
                      </div>
                      <Button type="button" variant="ghost" size="sm" className="mt-3 text-error" onClick={() => set('issues')(form.issues.filter((_, j) => j !== i))}>
                        Remove issue
                      </Button>
                    </div>
                  ))}
                </div>
                <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => set('issues')([...form.issues, emptyIssue()])}>
                  Add issue
                </Button>
              </div>
            </div>
          </Panel>

          <Panel title="Getting started links">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Contribution guidelines" name="contributionGuidelinesUrl" optional value={form.contributionGuidelinesUrl} onChange={set('contributionGuidelinesUrl')} error={errors.contributionGuidelinesUrl} />
              <TextField label="Setup guide" name="setupGuideUrl" optional value={form.setupGuideUrl} onChange={set('setupGuideUrl')} error={errors.setupGuideUrl} />
              <TextField label="Documentation" name="documentationUrl" optional value={form.documentationUrl} onChange={set('documentationUrl')} error={errors.documentationUrl} />
              <TextField label="Testing instructions" name="testingUrl" optional value={form.testingUrl} onChange={set('testingUrl')} error={errors.testingUrl} />
              <TextField label="Pull request process" name="pullRequestUrl" optional value={form.pullRequestUrl} onChange={set('pullRequestUrl')} error={errors.pullRequestUrl} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <div className="sticky top-20 space-y-6">
            <Panel title="Status">
              <div className="space-y-5">
                <SelectField
                  label="Contribution status"
                  name="contributionStatus"
                  options={CONTRIBUTION_STATUSES.map((s) => ({ value: s.value, label: s.label }))}
                  value={form.contributionStatus}
                  onChange={(v) => set('contributionStatus')(v as AdminProject['contributionStatus'])}
                />
                <SelectField
                  label="Difficulty"
                  name="difficulty"
                  options={DIFFICULTIES}
                  placeholder="Not verified (hidden)"
                  value={form.difficulty}
                  onChange={set('difficulty')}
                  hint="Based on maintainer information or reviewed issues."
                />
                <Checkbox name="featured" checked={form.featured} onChange={set('featured')}>
                  Feature on the home page
                </Checkbox>
              </div>
            </Panel>
            <Panel title="Maintainer (public)">
              <div className="space-y-5">
                <TextField label="Name or organisation" name="maintainerName" value={form.maintainerName} onChange={set('maintainerName')} error={errors.maintainerName} />
                <TextField label="GitHub username" name="maintainerGithub" value={form.maintainerGithub} onChange={set('maintainerGithub')} />
                <TextField label="Community channel URL" name="publicContactUrl" optional value={form.publicContactUrl} onChange={set('publicContactUrl')} error={errors.publicContactUrl} />
                <ChoiceGroup
                  label="Supports new contributors"
                  name="maintainerSupport"
                  options={[
                    { value: 'yes', label: 'Yes' },
                    { value: 'depends', label: 'Depends on availability' },
                    { value: 'no', label: 'No' },
                  ]}
                  value={form.maintainerSupport}
                  onChange={(v) => set('maintainerSupport')(v as AdminProject['maintainerSupport'])}
                />
              </div>
            </Panel>
            <Button type="submit" variant="dark" className="w-full" disabled={saving || !dirty}>
              {saving ? 'Saving…' : dirty ? 'Save changes' : 'No unsaved changes'}
            </Button>
            {Object.keys(errors).length > 0 && <ErrorNote>Some fields need attention.</ErrorNote>}
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={!!confirm}
        title={confirm === 'publish' ? `Publish ${form.name}?` : `Unlist ${form.name}?`}
        confirmLabel={confirm === 'publish' ? 'Publish' : 'Unlist'}
        danger={confirm === 'unlist'}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={changeVisibility}
      >
        {confirm === 'publish' ? (
          <p>The project page becomes public at /projects/{form.slug} and appears in the directory.{dirty && ' Unsaved changes will be saved first.'}</p>
        ) : (
          <p>The project disappears from the directory and its page stops loading. You can publish it again later.</p>
        )}
      </ConfirmDialog>
      <Toast message={toast} />
    </>
  );
}
