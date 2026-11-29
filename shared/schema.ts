import { z } from 'zod';

export const CATEGORIES = [
  'Developer Tools',
  'Infrastructure and DevOps',
  'Web Development',
  'Mobile Development',
  'AI and Machine Learning',
  'Blockchain and Web3',
  'Data and Analytics',
  'Security',
  'Education',
  'Other',
] as const;

/** Suggestions only — technology filters are built from real project metadata. */
export const LANGUAGE_SUGGESTIONS = [
  'Go', 'Python', 'JavaScript', 'TypeScript', 'Java', 'Rust', 'C#', 'C', 'C++',
  'Kotlin', 'Swift', 'Dart', 'PHP', 'Ruby', 'Elixir', 'Scala', 'Shell', 'Solidity',
] as const;

export const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced', 'All levels'] as const;

export const CONTRIBUTION_STATUSES = [
  { value: 'active', label: 'Actively accepting contributors' },
  { value: 'limited', label: 'Limited availability' },
  { value: 'closed', label: 'Not currently accepting contributors' },
] as const;
export type ContributionStatus = (typeof CONTRIBUTION_STATUSES)[number]['value'];

/** What maintainers say they are looking for (submission form). */
export const CONTRIBUTION_AREAS = [
  'Backend development',
  'Frontend development',
  'Mobile development',
  'DevOps and infrastructure',
  'Testing and QA',
  'Documentation',
  'UI/UX design',
  'Research',
  'Community and developer relations',
  'Other',
] as const;

/** Directory filter groups, each covering one or more contribution areas. */
export const CONTRIBUTION_TYPES: Record<string, readonly string[]> = {
  Code: ['Backend development', 'Frontend development', 'Mobile development', 'DevOps and infrastructure'],
  Documentation: ['Documentation'],
  Testing: ['Testing and QA'],
  Design: ['UI/UX design'],
  Research: ['Research'],
  'Community and developer relations': ['Community and developer relations'],
};

export const PROJECT_STAGES = ['Early development', 'Active development', 'Production-ready', 'Maintenance mode'] as const;

export const MAINTAINER_ROLES = [
  'Project owner',
  'Maintainer',
  'Organisation representative',
  'Authorised contributor submitting on behalf of the project',
] as const;

export const SUBMISSION_STATUSES = [
  'pending_review',
  'under_review',
  'needs_info',
  'approved',
  'rejected',
  'published',
  'unlisted',
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];
export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  pending_review: 'Pending Review',
  under_review: 'Under Review',
  needs_info: 'Needs More Information',
  approved: 'Approved',
  rejected: 'Rejected',
  published: 'Published',
  unlisted: 'Unlisted',
};

export const OPPORTUNITY_CATEGORIES = [
  'Mentorship programme',
  'Paid open-source programme',
  'Grant',
  'Sponsorship',
  'Bounty',
  'Fellowship',
  'Open-source internship',
  'Event or contribution initiative',
] as const;
export const OPPORTUNITY_STATUSES = ['upcoming', 'open', 'ongoing', 'closed'] as const;

export const EVENT_STATUSES = ['draft', 'upcoming', 'ongoing', 'completed'] as const;

export const LOGO_MAX_BYTES = 1024 * 1024; // 1 MB
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'] as const;

// ---------- helpers ----------

const trimmed = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);
const required = (max: number, label: string) => trimmed(max).min(1, `${label} is required`);

export const httpUrl = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(500, 'This URL is too long')
    .refine((v) => {
      try {
        const u = new URL(v);
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        return false;
      }
    }, 'Enter a full URL starting with https://');

const optionalUrl = (label: string) => z.union([z.literal(''), httpUrl(label)]).optional().default('');

const GITHUB_REPO_RE = /^https:\/\/github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})\/?$/;

export function parseGithubRepo(url: string): { owner: string; repo: string } | null {
  const m = GITHUB_REPO_RE.exec(url.trim().replace(/\.git$/, ''));
  return m ? { owner: m[1], repo: m[2] } : null;
}

const GITHUB_USER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

const confirm = (msg: string) => z.literal(true, { error: msg });

// ---------- submission ----------

export const submissionSchema = z.object({
  // A — project
  projectName: required(100, 'Project name'),
  shortDescription: required(300, 'Short description'),
  fullDescription: trimmed(5000).min(40, 'Describe the project in at least a few sentences'),
  repositoryUrl: httpUrl('Repository URL').refine(
    (v) => parseGithubRepo(v) !== null,
    'Use a GitHub repository URL like https://github.com/owner/repo',
  ),
  websiteUrl: optionalUrl('Website'),
  category: z.enum(CATEGORIES, { error: 'Choose a category' }),
  // B — technical
  languages: z.array(trimmed(40).min(1)).min(1, 'Add at least one language').max(10),
  technologies: z.array(trimmed(40).min(1)).max(20).default([]),
  projectStage: z.enum(PROJECT_STAGES, { error: 'Choose a project stage' }),
  contributionAreas: z.array(z.enum(CONTRIBUTION_AREAS)).min(1, 'Choose at least one type of contribution'),
  // C — opportunities
  contributorWork: trimmed(3000).min(20, 'Describe what contributors could work on'),
  hasBeginnerIssues: z.enum(['yes', 'no', 'not_sure'], { error: 'Choose an answer' }),
  issueLinks: z
    .array(httpUrl('Issue link'))
    .max(10, 'Add up to 10 issue links')
    .default([])
    .refine((links) => links.every((l) => /^https:\/\/github\.com\/[^/]+\/[^/]+\/issues\/\d+\/?$/.test(l)), {
      message: 'Issue links should look like https://github.com/owner/repo/issues/123',
    }),
  documentationUrl: optionalUrl('Documentation URL'),
  // D — maintainer
  submitterName: required(100, 'Your name'),
  submitterGithub: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@/, ''))
    .refine((v) => GITHUB_USER_RE.test(v), 'Enter a valid GitHub username'),
  submitterEmail: z.email({ error: 'Enter a valid email address' }).max(200),
  submitterRole: z.enum(MAINTAINER_ROLES, { error: 'Choose your role' }),
  isAuthorised: z.enum(['yes', 'no'], { error: 'Choose an answer' }).refine((v) => v === 'yes', {
    message: 'Only people authorised to represent the project can submit it',
  }),
  canSupportContributors: z.enum(['yes', 'no', 'depends'], { error: 'Choose an answer' }),
  walkthroughAvailability: z.enum(['yes', 'no', 'possibly'], { error: 'Choose an answer' }),
  publicContactUrl: optionalUrl('Community channel'),
  // E — confirmations
  confirmOpenSource: confirm('Confirm the project is open source and you are authorised to submit it'),
  confirmAccurate: confirm('Confirm the information is accurate'),
  confirmReview: confirm('Confirm you understand submissions are reviewed'),
  confirmPublic: confirm('Confirm the project information may be displayed publicly'),
});

export type SubmissionInput = z.input<typeof submissionSchema>;
export type Submission = z.output<typeof submissionSchema>;

// ---------- admin-managed entities ----------

export const projectIssueSchema = z.object({
  title: required(200, 'Issue title'),
  url: httpUrl('Issue URL'),
  difficulty: z.union([z.enum(DIFFICULTIES), z.literal('')]).default(''),
  skills: z.array(trimmed(40)).max(10).default([]),
  contributionType: z.union([z.enum(CONTRIBUTION_AREAS), z.literal('')]).default(''),
  description: trimmed(600).default(''),
});

export const projectSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens')
    .max(80),
  name: required(100, 'Name'),
  shortDescription: required(300, 'Short description'),
  fullDescription: trimmed(5000).default(''),
  repositoryUrl: httpUrl('Repository URL'),
  websiteUrl: optionalUrl('Website'),
  logoUrl: z.string().trim().max(500).default(''),
  category: z.enum(CATEGORIES),
  languages: z.array(trimmed(40).min(1)).min(1).max(10),
  technologies: z.array(trimmed(40).min(1)).max(20).default([]),
  projectStage: z.enum(PROJECT_STAGES),
  contributionAreas: z.array(z.enum(CONTRIBUTION_AREAS)).default([]),
  contributionStatus: z.enum(['active', 'limited', 'closed']),
  difficulty: z.union([z.enum(DIFFICULTIES), z.literal('')]).default(''),
  contributorWork: trimmed(3000).default(''),
  architecture: trimmed(3000).default(''),
  devRequirements: trimmed(1500).default(''),
  contributionGuidelinesUrl: optionalUrl('Contribution guidelines URL'),
  setupGuideUrl: optionalUrl('Setup guide URL'),
  documentationUrl: optionalUrl('Documentation URL'),
  testingUrl: optionalUrl('Testing instructions URL'),
  pullRequestUrl: optionalUrl('Pull request process URL'),
  maintainerName: required(100, 'Maintainer name'),
  maintainerGithub: trimmed(39).default(''),
  publicContactUrl: optionalUrl('Contact URL'),
  maintainerSupport: z.enum(['yes', 'no', 'depends']).default('depends'),
  featured: z.boolean().default(false),
  issues: z.array(projectIssueSchema).max(30).default([]),
});
export type ProjectInput = z.input<typeof projectSchema>;

export const opportunitySchema = z.object({
  title: required(150, 'Title'),
  organisation: required(150, 'Organisation'),
  description: required(1500, 'Description'),
  category: z.enum(OPPORTUNITY_CATEGORIES),
  eligibility: trimmed(1000).default(''),
  compensation: trimmed(300).default(''),
  deadline: z.union([z.literal(''), z.iso.date()]).default(''),
  applicationUrl: httpUrl('Application link'),
  status: z.enum(OPPORTUNITY_STATUSES),
  verified: z.boolean().default(false),
});

export const eventDaySchema = z.object({
  day: z.number().int().min(1).max(31),
  date: z.union([z.literal(''), z.iso.date()]).default(''),
  projectSlug: trimmed(80).default(''),
  maintainerIntro: trimmed(1000).default(''),
  walkthrough: trimmed(1500).default(''),
  sessionAt: trimmed(40).default(''),
  meetingUrl: optionalUrl('Meeting link'),
  gettingStarted: trimmed(1500).default(''),
});

export const eventSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens').max(80),
  title: required(150, 'Title'),
  description: trimmed(3000).default(''),
  eventType: z.enum(['sprint', 'showcase', 'session']).default('sprint'),
  startDate: z.union([z.literal(''), z.iso.date()]).default(''),
  endDate: z.union([z.literal(''), z.iso.date()]).default(''),
  participation: trimmed(3000).default(''),
  registrationUrl: optionalUrl('Registration link'),
  meetingUrl: optionalUrl('Meeting link'),
  status: z.enum(EVENT_STATUSES),
  days: z.array(eventDaySchema).max(31).default([]),
});

/** Flatten Zod issues into { "path.to.field": "message" } for form display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

// ---------- public API shapes ----------

export interface PublicProject {
  slug: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  repositoryUrl: string;
  websiteUrl: string;
  logoUrl: string;
  category: string;
  languages: string[];
  technologies: string[];
  projectStage: string;
  contributionAreas: string[];
  contributionStatus: ContributionStatus;
  difficulty: string;
  contributorWork: string;
  architecture: string;
  devRequirements: string;
  contributionGuidelinesUrl: string;
  setupGuideUrl: string;
  documentationUrl: string;
  testingUrl: string;
  pullRequestUrl: string;
  maintainerName: string;
  maintainerGithub: string;
  publicContactUrl: string;
  maintainerSupport: 'yes' | 'no' | 'depends';
  featured: boolean;
  issues: z.output<typeof projectIssueSchema>[];
  publishedAt: string | null;
  updatedAt: string;
}

export interface PublicOpportunity extends z.output<typeof opportunitySchema> {
  id: number;
  updatedAt: string;
}

export interface PublicEvent extends z.output<typeof eventSchema> {
  id: number;
}
