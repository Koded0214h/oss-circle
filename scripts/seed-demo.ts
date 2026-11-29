/**
 * Fills a SEPARATE demo database with clearly fictional data so every page can
 * be reviewed with content. Never point this at the real database.
 *
 *   npm run dev:demo      (uses data/demo.db)
 */
import { openDatabase, now } from '../server/db.ts';
import { projectSchema, opportunitySchema, eventSchema } from '../shared/schema.ts';
import { saveEvent, saveOpportunity } from '../server/repo.ts';

const file = process.env.DATABASE_PATH ?? '';
if (process.env.DATABASE_URL || !/demo/i.test(file)) {
  console.error('Refusing to seed: use a local demo database (DATABASE_PATH containing "demo", no DATABASE_URL).');
  process.exit(1);
}

const db = await openDatabase({ path: file });
const existing = (await db.one<{ n: number }>('SELECT COUNT(*)::int AS n FROM projects'))!.n;
if (existing > 0) {
  console.log(`Demo database already has ${existing} projects; leaving it as is.`);
  await db.close();
  process.exit(0);
}

const gh = (repo: string) => `https://github.com/demo-org/${repo}`;
const issue = (repo: string, n: number, title: string, difficulty: string, type: string, skills: string[], description = '') => ({
  title,
  url: `${gh(repo)}/issues/${n}`,
  difficulty,
  contributionType: type,
  skills,
  description,
});

const PROJECTS = [
  {
    slug: 'lantern-docs',
    name: 'Lantern Docs',
    shortDescription: 'A fast static documentation generator with built-in search, versioning and a plugin system.',
    fullDescription:
      'Lantern turns a folder of Markdown files into a documentation site that loads instantly and works offline.\n\nIt exists because most documentation tools are either too heavy for small projects or too limited for growing ones. Lantern aims to be the tool you never have to migrate away from.',
    category: 'Developer Tools',
    languages: ['Go', 'TypeScript'],
    technologies: ['Markdown', 'Preact', 'esbuild'],
    projectStage: 'Active development',
    contributionAreas: ['Backend development', 'Frontend development', 'Documentation'],
    contributionStatus: 'active',
    difficulty: 'Beginner',
    featured: true,
    contributorWork: 'We need help improving the search index, writing theme documentation and adding small quality-of-life features to the CLI.',
    architecture: 'A Go CLI parses Markdown into an intermediate tree, renders HTML with templates, and emits a prebuilt search index consumed by a small Preact client.',
    devRequirements: 'Go 1.22+\nNode 20+ (for the theme)\nmake',
    maintainerName: 'Demo Maintainer',
    maintainerGithub: 'demo-maintainer',
    maintainerSupport: 'yes',
    issues: [
      issue('lantern-docs', 214, 'Add a dark theme toggle to the default theme', 'Beginner', 'Frontend development', ['CSS', 'Preact'], 'Respect the system preference and remember the choice.'),
      issue('lantern-docs', 198, 'Document every plugin configuration option', 'Beginner', 'Documentation', ['Writing']),
      issue('lantern-docs', 187, 'Stream large files during build to cut memory use', 'Intermediate', 'Backend development', ['Go']),
    ],
  },
  {
    slug: 'tidepool',
    name: 'Tidepool',
    shortDescription: 'Lightweight job queue for Python services, backed by PostgreSQL with no extra infrastructure.',
    fullDescription: 'Tidepool lets Python teams run background jobs using the PostgreSQL database they already have, with retries, scheduling and a small web dashboard.',
    category: 'Infrastructure and DevOps',
    languages: ['Python'],
    technologies: ['PostgreSQL', 'FastAPI'],
    projectStage: 'Production-ready',
    contributionAreas: ['Backend development', 'Testing and QA', 'Documentation'],
    contributionStatus: 'active',
    difficulty: 'Intermediate',
    featured: true,
    contributorWork: 'Help us widen test coverage, add a Django integration and improve the dashboard.',
    maintainerName: 'Demo Collective',
    maintainerGithub: 'demo-collective',
    maintainerSupport: 'depends',
    issues: [issue('tidepool', 92, 'Add integration tests for scheduled jobs', 'Intermediate', 'Testing and QA', ['Python', 'pytest'])],
  },
  {
    slug: 'kora-ui',
    name: 'Kora UI',
    shortDescription: 'Accessible, unstyled React components for forms, dialogs and menus.',
    fullDescription: 'Kora UI provides the behaviour and accessibility of common components without imposing styles, so teams can match their own design systems.',
    category: 'Web Development',
    languages: ['TypeScript'],
    technologies: ['React', 'Vitest', 'Storybook'],
    projectStage: 'Active development',
    contributionAreas: ['Frontend development', 'UI/UX design', 'Documentation'],
    contributionStatus: 'active',
    difficulty: 'All levels',
    featured: true,
    contributorWork: 'Write Storybook stories, audit components with screen readers, and build the combobox.',
    maintainerName: 'Demo Maintainer',
    maintainerGithub: 'demo-maintainer',
    maintainerSupport: 'yes',
    issues: [issue('kora-ui', 51, 'Screen reader audit of the Dialog component', 'Beginner', 'Testing and QA', ['Accessibility'])],
  },
  {
    slug: 'fieldnotes',
    name: 'Fieldnotes',
    shortDescription: 'Offline-first mobile app for recording community health survey data in low-connectivity areas.',
    fullDescription: 'Fieldnotes helps volunteers collect survey data without a connection and syncs it securely when they are back online.',
    category: 'Mobile Development',
    languages: ['Dart'],
    technologies: ['Flutter', 'SQLite'],
    projectStage: 'Early development',
    contributionAreas: ['Mobile development', 'UI/UX design', 'Research'],
    contributionStatus: 'limited',
    difficulty: 'Intermediate',
    featured: false,
    contributorWork: 'Design the sync conflict screen and help research how volunteers use the app in the field.',
    maintainerName: 'Demo Health Lab',
    maintainerGithub: 'demo-health-lab',
    maintainerSupport: 'depends',
    issues: [],
  },
  {
    slug: 'sentinel-scan',
    name: 'Sentinel Scan',
    shortDescription: 'Static analysis that flags leaked secrets and risky dependencies in pull requests.',
    fullDescription: 'Sentinel Scan runs in CI and comments on pull requests when it finds credentials, unsafe dependency versions or misconfigured workflows.',
    category: 'Security',
    languages: ['Rust'],
    technologies: ['GitHub Actions', 'tree-sitter'],
    projectStage: 'Active development',
    contributionAreas: ['Backend development', 'DevOps and infrastructure', 'Documentation'],
    contributionStatus: 'active',
    difficulty: 'Advanced',
    featured: false,
    contributorWork: 'Add new detection rules, reduce false positives, and write rule-authoring docs.',
    maintainerName: 'Demo Security Guild',
    maintainerGithub: 'demo-security-guild',
    maintainerSupport: 'yes',
    issues: [issue('sentinel-scan', 33, 'Detection rule for cloud storage access keys', 'Intermediate', 'Backend development', ['Rust', 'Regex'])],
  },
  {
    slug: 'learnpath',
    name: 'LearnPath',
    shortDescription: 'Open curriculum builder for coding bootcamps and community study groups.',
    fullDescription: 'LearnPath lets organisers assemble learning tracks from open resources, track progress and share them with study groups.',
    category: 'Education',
    languages: ['JavaScript'],
    technologies: ['Node.js', 'Express', 'PostgreSQL'],
    projectStage: 'Maintenance mode',
    contributionAreas: ['Documentation', 'Community and developer relations', 'Frontend development'],
    contributionStatus: 'closed',
    difficulty: 'Beginner',
    featured: false,
    contributorWork: 'Not accepting code changes right now; translations and documentation fixes are welcome.',
    maintainerName: 'Demo Educators',
    maintainerGithub: 'demo-educators',
    maintainerSupport: 'no',
    issues: [],
  },
];

const ts = now();
for (const p of PROJECTS) {
  const data = projectSchema.parse({
    ...p,
    repositoryUrl: gh(p.slug),
    contributionGuidelinesUrl: `${gh(p.slug)}/blob/main/CONTRIBUTING.md`,
    setupGuideUrl: `${gh(p.slug)}#development`,
    documentationUrl: p.slug === 'lantern-docs' ? `${gh(p.slug)}/wiki` : '',
  });
  await db.run(
    `INSERT INTO projects (slug, name, visibility, featured, data, created_at, updated_at, published_at) VALUES ($1, $2, 'published', $3, $4, $5, $6, $7)`,
    [data.slug, data.name, data.featured, JSON.stringify(data), ts, ts, ts],
  );
}

const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

for (const o of [
  {
    title: 'Demo Mentorship Programme',
    organisation: 'Example Foundation',
    description: 'A 12-week remote mentorship pairing new contributors with maintainers of established projects.',
    category: 'Mentorship programme',
    eligibility: 'Open to students and early-career developers worldwide.',
    compensation: 'Stipend provided',
    deadline: inDays(21),
    applicationUrl: 'https://example.org/mentorship',
    status: 'open',
    verified: true,
  },
  {
    title: 'Demo Maintainer Grant',
    organisation: 'Example Fund',
    description: 'Small grants for independent maintainers to spend focused time on documentation and onboarding.',
    category: 'Grant',
    eligibility: 'Maintainers of OSI-licensed projects.',
    compensation: 'Up to a fixed grant amount',
    deadline: inDays(45),
    applicationUrl: 'https://example.org/grants',
    status: 'upcoming',
    verified: true,
  },
  {
    title: 'Demo Docs Fellowship',
    organisation: 'Example Writers Guild',
    description: 'A fellowship for technical writers improving open-source documentation.',
    category: 'Fellowship',
    eligibility: 'Writers with a portfolio of technical writing.',
    compensation: '',
    deadline: inDays(-10),
    applicationUrl: 'https://example.org/fellowship',
    status: 'open',
    verified: true,
  },
]) {
  await saveOpportunity(db, null, opportunitySchema.parse(o));
}

const slugs = PROJECTS.map((p) => p.slug);
await saveEvent(
  db,
  null,
  eventSchema.parse({
    slug: '7-days-7-projects',
    title: '7 Days. 7 Projects. Real Contributions.',
    description:
      'Seven selected open-source projects will be introduced over seven days. Contributors will meet maintainers, explore repositories and work on real contribution opportunities.',
    eventType: 'sprint',
    startDate: inDays(-2),
    endDate: inDays(4),
    participation:
      'Join the community chat, pick a project each day, and attend the live walkthrough. Comment on an issue before starting so maintainers know who is working on what.',
    registrationUrl: 'https://example.org/register',
    status: 'ongoing',
    days: Array.from({ length: 7 }, (_, i) => ({
      day: i + 1,
      date: inDays(i - 2),
      projectSlug: slugs[i] ?? '',
      maintainerIntro: slugs[i] ? 'The maintainer shares why the project exists and where help is most needed.' : '',
      walkthrough: slugs[i] ? 'A live tour of the repository layout, local setup and the review process.' : '',
      sessionAt: slugs[i] ? '18:00 WAT' : '',
      meetingUrl: slugs[i] ? 'https://example.org/meet' : '',
      gettingStarted: slugs[i] ? 'Follow the setup guide, run the tests, then pick an issue from the project page.' : '',
    })),
  }),
);

console.log(`Seeded ${PROJECTS.length} demo projects, 3 opportunities and 1 sprint into ${file}`);
await db.close();
