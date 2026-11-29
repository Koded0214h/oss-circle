import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  CATEGORIES,
  CONTRIBUTION_AREAS,
  LANGUAGE_SUGGESTIONS,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  MAINTAINER_ROLES,
  PROJECT_STAGES,
  fieldErrors,
  submissionSchema,
} from '../../shared/schema.ts';
import { Checkbox, ChoiceGroup, MultiChoice, SelectField, TagInput, TextArea, TextField } from '../components/fields.tsx';
import { Button, ErrorNote, LinkButton } from '../components/ui.tsx';
import { HeroPill, PageHero } from '../components/PageHero.tsx';
import { ApiError, api, usePageMeta } from '../lib/api.ts';

const EMPTY = {
  projectName: '',
  shortDescription: '',
  fullDescription: '',
  repositoryUrl: '',
  websiteUrl: '',
  category: '',
  languages: [] as string[],
  technologies: [] as string[],
  projectStage: '',
  contributionAreas: [] as string[],
  contributorWork: '',
  hasBeginnerIssues: '',
  issueLinks: [''] as string[],
  documentationUrl: '',
  submitterName: '',
  submitterGithub: '',
  submitterEmail: '',
  submitterRole: '',
  isAuthorised: '',
  canSupportContributors: '',
  walkthroughAvailability: '',
  publicContactUrl: '',
  confirmOpenSource: false,
  confirmAccurate: false,
  confirmReview: false,
  confirmPublic: false,
};
type Form = typeof EMPTY;

const STEPS: { title: string; fields: (keyof Form | 'logo')[] }[] = [
  { title: 'Project', fields: ['projectName', 'shortDescription', 'fullDescription', 'repositoryUrl', 'websiteUrl', 'logo', 'category'] },
  { title: 'Technical', fields: ['languages', 'technologies', 'projectStage', 'contributionAreas'] },
  {
    title: 'Opportunities',
    fields: ['contributorWork', 'hasBeginnerIssues', 'issueLinks', 'documentationUrl'],
  },
  {
    title: 'Maintainer',
    fields: ['submitterName', 'submitterGithub', 'submitterEmail', 'submitterRole', 'isAuthorised', 'canSupportContributors', 'walkthroughAvailability', 'publicContactUrl'],
  },
  { title: 'Confirm', fields: ['confirmOpenSource', 'confirmAccurate', 'confirmReview', 'confirmPublic'] },
];

const DRAFT_KEY = 'osshub:submission-draft';

function loadDraft(): Form {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) return { ...EMPTY, ...JSON.parse(raw), confirmOpenSource: false, confirmAccurate: false, confirmReview: false, confirmPublic: false };
  } catch {
    /* storage unavailable */
  }
  return EMPTY;
}

const payloadOf = (f: Form) => ({ ...f, issueLinks: f.issueLinks.map((l) => l.trim()).filter(Boolean) });

function stepOfField(key: string): number {
  const root = key.split('.')[0];
  const i = STEPS.findIndex((s) => s.fields.includes(root as keyof Form));
  return i === -1 ? 0 : i;
}

export default function Submit() {
  usePageMeta('Submit a project — OSS Circle');
  const [form, setForm] = useState<Form>(loadDraft);
  const [logo, setLogo] = useState<File | null>(null);
  const [step, setStep] = useState(() => (typeof window !== 'undefined' && window.location.hash === '#start' ? 0 : -1)); // -1 = intro
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState(false);
  const [company, setCompany] = useState(''); // honeypot
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      /* ignore */
    }
  }, [form]);

  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k as string]) setErrors(({ [k as string]: _, ...rest }) => rest);
  };

  function stepErrors(i: number): Record<string, string> {
    const result = submissionSchema.safeParse(payloadOf(form));
    const all = result.success ? {} : fieldErrors(result.error);
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(all)) if (stepOfField(k) === i) out[k.split('.')[0]] = v;
    if (i === 0 && logo) {
      if (!LOGO_TYPES.includes(logo.type as (typeof LOGO_TYPES)[number])) out.logo = 'Logos must be PNG, JPG, SVG or WebP images';
      else if (logo.size > LOGO_MAX_BYTES) out.logo = 'Logos must be 1 MB or smaller';
    }
    return out;
  }

  function focusFirstError(errs: Record<string, string>) {
    requestAnimationFrame(() => {
      const key = Object.keys(errs)[0];
      const el = formRef.current?.querySelector<HTMLElement>(`[data-field="${key}"] input, [data-field="${key}"] textarea, [data-field="${key}"] select`);
      el?.focus();
    });
  }

  function goTo(i: number) {
    setStep(i);
    setFormError('');
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  function next() {
    const errs = stepErrors(step);
    setErrors(errs);
    if (Object.keys(errs).length) return focusFirstError(errs);
    goTo(step + 1);
  }

  async function submit() {
    const errs = stepErrors(step);
    setErrors(errs);
    if (Object.keys(errs).length) return focusFirstError(errs);
    setSubmitting(true);
    setFormError('');
    try {
      const body = new FormData();
      body.set('payload', JSON.stringify(payloadOf(form)));
      body.set('company', company);
      if (logo) body.set('logo', logo);
      await api('/api/submissions', { method: 'POST', body });
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (e) {
      const err = e as ApiError;
      const fields = Object.fromEntries(Object.entries(err.fields ?? {}).map(([k, v]) => [k.split('.')[0], v]));
      setErrors(fields);
      setFormError(err.message);
      const first = Object.keys(fields)[0];
      if (first) {
        setStep(stepOfField(first));
        focusFirstError(fields);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (done)
    return (
      <div className="container-page max-w-2xl py-20" role="status">
        <div className="inline-flex size-12 items-center justify-center rounded-full bg-lime">
          <svg viewBox="0 0 16 16" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h1 className="mt-6 text-[38px] font-semibold">Your project has been submitted!</h1>
        <p className="mt-4 text-[17px]">Thank you for bringing your project to OSS Circle.</p>
        <p className="mt-2 text-[16px] text-sub-strong">
          Our team will review the submission and contact you using the email address provided. Reviews check that a project is
          accessible and suitable for contributors, so approval isn't guaranteed.
        </p>
        <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3 py-1 font-mono text-[13px]">
          <span className="size-2 rounded-full bg-warning" aria-hidden="true" />
          Submission status: Pending Review
        </p>
        <div className="mt-10 flex gap-3">
          <LinkButton to="/projects">Explore Projects</LinkButton>
          <LinkButton to="/" variant="secondary">
            Back to home
          </LinkButton>
        </div>
      </div>
    );

  return (
    <>
      <PageHero
        title="Bring your project to the community."
        intro="Have an open-source project looking for contributors? Submit it to the hub and connect with developers interested in working on real projects."
        eyebrow={<HeroPill>Every submission is reviewed by a person</HeroPill>}
      />

      <div className="container-page grid gap-8 pb-12 lg:grid-cols-12" ref={formRef} style={{ scrollMarginTop: 96 }}>
        <aside className="lg:col-span-4">
          <div className="rounded-[22px] border border-line bg-surface p-6 lg:sticky lg:top-24">
            <h2 className="text-[18px] font-semibold">Before you submit</h2>
            <ul className="mt-4 space-y-2.5 text-[14px] text-sub-strong">
              {[
                'A public source-code repository',
                'An OSI-approved open-source licence',
                'A useful README',
                'Clear setup instructions or documentation',
                'A maintainer willing to receive and support contributors',
                'Contribution opportunities that are available or easy to identify',
              ].map((r) => (
                <li key={r} className="flex gap-2.5">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                  {r}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-line pt-5 text-[14px] text-sub-strong">
              Your project doesn't need to be large, popular or backed by an organisation. The review only checks that listed projects are
              accessible and genuinely suitable for contributors.
            </p>
          </div>
        </aside>

        <div className="lg:col-span-8">
          {step === -1 ? (
            <div className="rounded-[22px] border border-line bg-surface p-6 sm:p-8">
              <h2 className="text-[22px] font-semibold">How the review works</h2>
              <ol className="mt-5 space-y-4 text-[15px]">
                {[
                  ['Submit', 'Fill in five short sections about the project, its needs and you. It takes about 10 minutes. Your progress is saved on this device.'],
                  ['Review', 'A reviewer checks the repository, licence, documentation and contribution opportunities. We may email you for more information.'],
                  ['Publish', "Once approved, your project gets its own page in the directory, ready to share."],
                ].map(([t, b], i) => (
                  <li key={t} className="flex gap-4">
                    <span className="font-mono text-[13px] text-sub">0{i + 1}</span>
                    <div>
                      <p className="font-medium">{t}</p>
                      <p className="text-sub-strong">{b}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <Button size="lg" className="mt-8" onClick={() => goTo(0)}>
                Submit Your Project
              </Button>
            </div>
          ) : (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (step < STEPS.length - 1) next();
                else void submit();
              }}
            >
              <ol className="mb-8 flex gap-1.5" aria-label="Form progress">
                {STEPS.map((s, i) => (
                  <li key={s.title} className="flex-1">
                    <button
                      type="button"
                      onClick={() => i < step && goTo(i)}
                      disabled={i > step}
                      aria-current={i === step ? 'step' : undefined}
                      className="group w-full text-left disabled:cursor-default"
                    >
                      <span className={`block h-1 rounded-full ${i <= step ? 'bg-ink' : 'bg-line'}`} />
                      <span className={`mt-2 hidden text-[13px] sm:block ${i === step ? 'font-medium text-ink' : 'text-sub'} ${i < step ? 'group-hover:underline' : ''}`}>
                        {s.title}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
              <p className="font-mono text-[13px] text-sub">
                Step {step + 1} of {STEPS.length}
              </p>
              <h2 className="mt-1 mb-8 text-[26px] font-semibold">
                {['Project information', 'Technical information', 'Contribution opportunities', 'Maintainer information', 'Final confirmation'][step]}
              </h2>

              {formError && Object.keys(errors).length === 0 && (
                <div className="mb-6">
                  <ErrorNote>{formError}</ErrorNote>
                </div>
              )}

              <div className="space-y-7">
                {step === 0 && (
                  <>
                    <TextField label="Project name" name="projectName" required value={form.projectName} onChange={set('projectName')} error={errors.projectName} />
                    <TextArea
                      label="Short description"
                      name="shortDescription"
                      required
                      rows={2}
                      maxLength={300}
                      hint="One or two sentences shown on project cards."
                      value={form.shortDescription}
                      onChange={set('shortDescription')}
                      error={errors.shortDescription}
                    />
                    <TextArea
                      label="Full project description"
                      name="fullDescription"
                      required
                      rows={6}
                      hint="Explain what the project does, the problem it solves and who it's for."
                      value={form.fullDescription}
                      onChange={set('fullDescription')}
                      error={errors.fullDescription}
                    />
                    <TextField
                      label="GitHub repository URL"
                      name="repositoryUrl"
                      type="url"
                      inputMode="url"
                      required
                      placeholder="https://github.com/owner/repo"
                      hint="We'll check that the repository is public."
                      value={form.repositoryUrl}
                      onChange={set('repositoryUrl')}
                      error={errors.repositoryUrl}
                    />
                    <TextField label="Project website" name="websiteUrl" type="url" inputMode="url" optional placeholder="https://" value={form.websiteUrl} onChange={set('websiteUrl')} error={errors.websiteUrl} />
                    <div data-field="logo">
                      <label htmlFor="logo" className="mb-1.5 block text-[14px] font-medium">
                        Project logo <span className="ml-1.5 font-normal text-sub">Optional</span>
                      </label>
                      <input
                        id="logo"
                        type="file"
                        accept={LOGO_TYPES.join(',')}
                        onChange={(e) => {
                          setLogo(e.target.files?.[0] ?? null);
                          setErrors(({ logo: _, ...rest }) => rest);
                        }}
                        aria-invalid={errors.logo ? true : undefined}
                        aria-describedby="logo-hint"
                        className="block w-full text-[14px] text-sub-strong file:mr-4 file:rounded-[8px] file:border file:border-line-strong file:bg-surface file:px-4 file:py-2 file:text-[14px] file:font-medium file:text-ink hover:file:border-ink"
                      />
                      <p id="logo-hint" className="mt-1.5 text-[13px] text-sub-strong">
                        PNG, JPG, SVG or WebP, up to 1 MB. A square image works best.
                      </p>
                      {errors.logo && <p className="mt-1.5 text-[13px] font-medium text-error">{errors.logo}</p>}
                    </div>
                    <SelectField label="Project category" name="category" required options={CATEGORIES} value={form.category} onChange={set('category')} error={errors.category} />
                  </>
                )}

                {step === 1 && (
                  <>
                    <TagInput
                      label="Primary programming languages"
                      name="languages"
                      required
                      max={10}
                      suggestions={LANGUAGE_SUGGESTIONS}
                      placeholder="Type a language and press Enter"
                      value={form.languages}
                      onChange={set('languages')}
                      error={errors.languages}
                    />
                    <TagInput
                      label="Frameworks and technologies"
                      name="technologies"
                      optional
                      placeholder="React, PostgreSQL, Docker…"
                      value={form.technologies}
                      onChange={set('technologies')}
                      error={errors.technologies}
                    />
                    <ChoiceGroup label="Project stage" name="projectStage" required columns={2} options={PROJECT_STAGES} value={form.projectStage} onChange={set('projectStage')} error={errors.projectStage} />
                    <MultiChoice
                      label="What kind of contributions are you looking for?"
                      name="contributionAreas"
                      required
                      options={CONTRIBUTION_AREAS}
                      value={form.contributionAreas}
                      onChange={set('contributionAreas')}
                      error={errors.contributionAreas}
                    />
                  </>
                )}

                {step === 2 && (
                  <>
                    <TextArea
                      label="What would contributors work on?"
                      name="contributorWork"
                      required
                      rows={5}
                      hint="Describe current needs and a few tasks someone new could take on."
                      value={form.contributorWork}
                      onChange={set('contributorWork')}
                      error={errors.contributorWork}
                    />
                    <ChoiceGroup
                      label="Do you have beginner-friendly issues?"
                      name="hasBeginnerIssues"
                      required
                      columns={3}
                      options={[
                        { value: 'yes', label: 'Yes' },
                        { value: 'no', label: 'No' },
                        { value: 'not_sure', label: 'Not sure' },
                      ]}
                      value={form.hasBeginnerIssues}
                      onChange={set('hasBeginnerIssues')}
                      error={errors.hasBeginnerIssues}
                    />
                    <fieldset data-field="issueLinks">
                      <legend className="mb-1.5 text-[14px] font-medium">
                        Links to selected issues <span className="ml-1.5 font-normal text-sub">Optional</span>
                      </legend>
                      <p className="mb-3 text-[13px] text-sub-strong">A few well-described issues help contributors get started faster.</p>
                      <div className="space-y-2">
                        {form.issueLinks.map((link, i) => (
                          <div key={i} className="flex gap-2">
                            <label className="sr-only" htmlFor={`issue-${i}`}>
                              Issue link {i + 1}
                            </label>
                            <input
                              id={`issue-${i}`}
                              type="url"
                              inputMode="url"
                              value={link}
                              placeholder="https://github.com/owner/repo/issues/123"
                              onChange={(e) => set('issueLinks')(form.issueLinks.map((l, j) => (j === i ? e.target.value : l)))}
                              aria-invalid={errors.issueLinks ? true : undefined}
                              className="field-input"
                            />
                            {form.issueLinks.length > 1 && (
                              <Button type="button" variant="ghost" aria-label={`Remove issue link ${i + 1}`} onClick={() => set('issueLinks')(form.issueLinks.filter((_, j) => j !== i))}>
                                Remove
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                      {form.issueLinks.length < 10 && (
                        <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => set('issueLinks')([...form.issueLinks, ''])}>
                          Add another issue
                        </Button>
                      )}
                      {errors.issueLinks && <p className="mt-1.5 text-[13px] font-medium text-error">{errors.issueLinks}</p>}
                    </fieldset>
                    <TextField label="Project documentation" name="documentationUrl" type="url" inputMode="url" optional value={form.documentationUrl} onChange={set('documentationUrl')} error={errors.documentationUrl} />
                  </>
                )}

                {step === 3 && (
                  <>
                    <div className="grid gap-7 sm:grid-cols-2">
                      <TextField label="Your name" name="submitterName" required autoComplete="name" value={form.submitterName} onChange={set('submitterName')} error={errors.submitterName} />
                      <TextField label="GitHub username" name="submitterGithub" required autoComplete="username" placeholder="octocat" value={form.submitterGithub} onChange={set('submitterGithub')} error={errors.submitterGithub} />
                    </div>
                    <TextField
                      label="Email address"
                      name="submitterEmail"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      hint="Only used to contact you about this submission. It's never shown publicly."
                      value={form.submitterEmail}
                      onChange={set('submitterEmail')}
                      error={errors.submitterEmail}
                    />
                    <SelectField label="Your role" name="submitterRole" required options={MAINTAINER_ROLES} value={form.submitterRole} onChange={set('submitterRole')} error={errors.submitterRole} />
                    <ChoiceGroup
                      label="Are you authorised to submit this project?"
                      name="isAuthorised"
                      required
                      columns={2}
                      options={[
                        { value: 'yes', label: 'Yes' },
                        { value: 'no', label: 'No' },
                      ]}
                      value={form.isAuthorised}
                      onChange={set('isAuthorised')}
                      error={errors.isAuthorised}
                    />
                    <ChoiceGroup
                      label="Can you support contributors who join through the hub?"
                      name="canSupportContributors"
                      required
                      columns={3}
                      options={[
                        { value: 'yes', label: 'Yes' },
                        { value: 'no', label: 'No' },
                        { value: 'depends', label: 'Depends on availability' },
                      ]}
                      value={form.canSupportContributors}
                      onChange={set('canSupportContributors')}
                      error={errors.canSupportContributors}
                    />
                    <ChoiceGroup
                      label="Are you available for a project walkthrough or community session?"
                      name="walkthroughAvailability"
                      required
                      columns={3}
                      options={[
                        { value: 'yes', label: 'Yes' },
                        { value: 'no', label: 'No' },
                        { value: 'possibly', label: 'Possibly' },
                      ]}
                      value={form.walkthroughAvailability}
                      onChange={set('walkthroughAvailability')}
                      error={errors.walkthroughAvailability}
                    />
                    <TextField
                      label="Public community channel"
                      name="publicContactUrl"
                      type="url"
                      inputMode="url"
                      optional
                      hint="Discord, Slack, GitHub Discussions or similar. Shown on your project page."
                      value={form.publicContactUrl}
                      onChange={set('publicContactUrl')}
                      error={errors.publicContactUrl}
                    />
                  </>
                )}

                {step === 4 && (
                  <div className="space-y-4 rounded-[22px] border border-line bg-surface p-5 sm:p-6">
                    <Checkbox name="confirmOpenSource" checked={form.confirmOpenSource} onChange={set('confirmOpenSource')} error={errors.confirmOpenSource}>
                      I confirm that this project is open source and that I am authorised to submit it.
                    </Checkbox>
                    <Checkbox name="confirmAccurate" checked={form.confirmAccurate} onChange={set('confirmAccurate')} error={errors.confirmAccurate}>
                      I confirm that the information provided is accurate.
                    </Checkbox>
                    <Checkbox name="confirmReview" checked={form.confirmReview} onChange={set('confirmReview')} error={errors.confirmReview}>
                      I understand that submissions are reviewed before publication.
                    </Checkbox>
                    <Checkbox name="confirmPublic" checked={form.confirmPublic} onChange={set('confirmPublic')} error={errors.confirmPublic}>
                      I agree that the project information may be displayed publicly if approved.
                    </Checkbox>
                    <p className="border-t border-line pt-4 text-[14px] text-sub-strong">
                      Read how we handle your information in the{' '}
                      <Link to="/privacy" target="_blank" className="font-medium text-ink underline underline-offset-4">
                        Privacy Policy
                      </Link>
                      .
                    </p>
                  </div>
                )}
              </div>

              {/* honeypot: hidden from people and assistive tech */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label>
                  Company
                  <input tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
                </label>
              </div>

              {formError && Object.keys(errors).length > 0 && (
                <div className="mt-8">
                  <ErrorNote>{formError}</ErrorNote>
                </div>
              )}

              <div className="mt-10 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
                {step > 0 ? (
                  <Button type="button" variant="secondary" size="lg" onClick={() => goTo(step - 1)}>
                    Back
                  </Button>
                ) : (
                  <span />
                )}
                {step < STEPS.length - 1 ? (
                  <Button type="submit" size="lg" variant="dark">
                    Continue to {STEPS[step + 1].title.toLowerCase()}
                  </Button>
                ) : (
                  <Button type="submit" size="lg" disabled={submitting}>
                    {submitting ? 'Submitting…' : 'Submit Project for Review'}
                  </Button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
