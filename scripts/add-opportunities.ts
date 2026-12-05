/**
 * Adds or updates verified opportunities (checked against each official page on 2026-11-29).
 * Matching is by title, so it is safe to run repeatedly.
 *   DATABASE_URL=postgres://… node scripts/add-opportunities.ts
 *   node scripts/add-opportunities.ts data/pglite [data/demo-pglite …]
 */
import { openDatabase } from '../server/db.ts';
import { listOpportunities, saveOpportunity } from '../server/repo.ts';
import { opportunitySchema } from '../shared/schema.ts';

const ENTRIES = [
  {
    title: 'Google Summer of Code',
    organisation: 'Google',
    description:
      'A global, online programme focused on bringing new contributors into open source. Contributors work with an open-source organisation on a 12+ week programming project under the guidance of mentors.',
    category: 'Mentorship programme',
    eligibility:
      'New contributors working with a participating open-source organisation. Reach out to organisations early and read their contribution guidelines and AI policy before opening pull requests.',
    compensation: '',
    deadline: '',
    applicationUrl: 'https://summerofcode.withgoogle.com/',
    status: 'upcoming',
    verified: true,
  },
  {
    title: 'Claude for Open Source',
    organisation: 'Anthropic',
    description:
      "Anthropic's thank-you to the people who keep the open-source ecosystem running: six months of complimentary Claude Ultra for qualifying maintainers and contributors.",
    category: 'Sponsorship',
    eligibility:
      'Any one of: maintainers of projects with 500+ dependent repos, 100+ dependent packages or 200,000+ monthly downloads; listed committers on a recognised foundation or language project; 100+ merged PRs to repos you don’t own in the last 12 months; 20+ external contributors with merged PRs in the last 12 months; or an OpenSSF criticality score of 0.4+. Others are invited to apply anyway.',
    compensation: '6 months of complimentary Claude Ultra',
    deadline: '',
    applicationUrl: 'https://claude.com/contact-sales/claude-for-oss',
    status: 'open',
    verified: true,
  },
  {
    title: 'Neon Open Source Program',
    organisation: 'Neon',
    description:
      'Neon commits at least $200,000 a year to cash sponsorships for open-source maintainers, paid monthly through GitHub Sponsors for renewable six-month terms. Projects do not need to use Neon or Postgres. In return, the project shows the Neon logo, labelled as a sponsorship, in one place it chooses.',
    category: 'Sponsorship',
    eligibility:
      'A public repository under an OSI-approved licence, active development (recent releases, commits or issue triage) and GitHub Sponsors enabled. Neon then reviews popularity, uniqueness and activity. Commercial open source qualifies when the community is substantial and the project can be self-hosted.',
    compensation:
      'Fixed monthly GitHub Sponsors amount for a six-month term (set during review, renewal reviewed near the end), plus optional Neon and AI Gateway credits of up to $5,000 each',
    deadline: '',
    applicationUrl: 'https://neon.com/programs/open-source#openSource-form',
    status: 'open',
    verified: true,
  },
  {
    // checked against openssf.org/blog/2026/12/04 on 2026-12-06
    title: 'OpenSSF Mentorship: Winter–Spring 2027',
    organisation: 'Open Source Security Foundation (OpenSSF)',
    description:
      'A 12-week mentorship (18 Jan – 9 Apr 2027) on real open-source security tooling with the maintainers who build it. Nine projects are looking for mentees, covering supply-chain risk research, AI-driven vulnerability discovery, SBOM enrichment (for example BOMHort’s Dependency Intelligence work in Go), compliance tooling, remediation, Git security, developer education and secure releases.',
    category: 'Mentorship programme',
    eligibility:
      'Students and anyone getting into open source. Each project lists its own skills (often Go or Python, Git, and an interest in supply-chain security). Apply on LFX Mentorship with a profile and a project-specific cover letter; up to three applications at a time. Decisions on 8 January 2027.',
    compensation: '',
    deadline: '2026-12-17',
    applicationUrl: 'https://openssf.org/blog/2026/12/04/apply-now-openssf-winter-spring-2027-mentorship-opportunities/',
    status: 'open',
    verified: true,
  },
  // The entries below were checked against each official page on 2026-12-06.
  {
    title: 'Outreachy',
    organisation: 'Software Freedom Conservancy',
    description:
      'Paid, remote, three-month internships in open source: programming, documentation, design, data science, community work and more. Cohorts run May to August and December to March, and applicants make small contributions to a project before they are selected.',
    category: 'Open-source internship',
    eligibility:
      'Anyone who faces underrepresentation, systemic bias or discrimination in the tech industry where they live. No previous open-source experience is needed. Applications for the May cohort have opened in early February.',
    compensation: '$7,000 USD total stipend',
    deadline: '',
    applicationUrl: 'https://www.outreachy.org/apply/',
    status: 'upcoming',
    verified: true,
  },
  {
    title: 'LFX Mentorship',
    organisation: 'The Linux Foundation',
    description:
      'Paid, mentored contributions to Linux Foundation and CNCF projects such as Kubernetes and OpenSSF tools. Programmes run in several terms a year, each with its own project, mentors and dates.',
    category: 'Mentorship programme',
    eligibility:
      'Open to mentees worldwide. Create an LFX profile, pick a programme and send a cover letter for that project. You can have up to three applications open at once.',
    compensation:
      'Stipend for funded programmes, adjusted by country (between $1,000 and $6,600 USD), paid in two instalments after the midterm and final evaluations',
    deadline: '',
    applicationUrl: 'https://mentorship.linuxfoundation.org/',
    status: 'ongoing',
    verified: true,
  },
  {
    title: 'MLH Fellowship: Open Source track',
    organisation: 'Major League Hacking',
    description:
      'A 12-week, remote internship alternative where you contribute to open-source projects that companies depend on, in a pod of about 10 fellows with code reviews, pair programming and career training. The Spring 2027 batch runs 25 January to 16 April 2027, 20 hours a week.',
    category: 'Fellowship',
    eligibility: 'Aspiring software engineers. Batches run in schedules that suit most major time zones.',
    compensation: 'Educational stipend in select programmes',
    deadline: '',
    applicationUrl: 'https://fellowship.mlh.com/programs/open-source',
    status: 'open',
    verified: true,
  },
  {
    title: 'Summer of Bitcoin',
    organisation: 'Summer of Bitcoin',
    description:
      'A 12-week summer internship on open-source Bitcoin projects, with developer and designer tracks. Selected applicants first take part in a hands-on Bitcoin bootcamp, then write a proposal with an organisation. Last cycle, applications closed in mid-February.',
    category: 'Open-source internship',
    eligibility:
      'Students enrolled in a university or high-school programme, with strong programming or design skills, some open-source experience and full-time availability over the summer.',
    compensation: 'Stipend paid in bitcoin, adjusted by country (from $3,000 to $6,600 USD; $3,000 for Nigeria)',
    deadline: '',
    applicationUrl: 'https://www.summerofbitcoin.org/',
    status: 'upcoming',
    verified: true,
  },
  {
    title: 'European Summer of Code',
    organisation: 'European Summer of Code',
    description:
      'Funds stipends for contributors new to open source anywhere in the world, and matches them with open-source projects and applied AI projects in Europe. Projects are released in batches, each with its own timeline and terms.',
    category: 'Paid open-source programme',
    eligibility:
      'Contributors new to open source, worldwide. Register with ESoC, then follow the application steps on each project card. Last cycle, applications opened in February.',
    compensation: 'Stipend (varies by project)',
    deadline: '',
    applicationUrl: 'https://www.esoc.dev/',
    status: 'upcoming',
    verified: true,
  },
  {
    title: 'Igalia Coding Experience',
    organisation: 'Igalia',
    description:
      'A grant programme that gives people their first professional experience, working hand in hand with Igalia engineers on open-source projects such as browsers, graphics and multimedia. The 2026 selection is closed; watch Igalia for the next round.',
    category: 'Grant',
    eligibility:
      'People studying computer science, IT or free software, formally (for example at a university) or self-taught.',
    compensation: '',
    deadline: '',
    applicationUrl: 'https://www.igalia.com/coding-experience/',
    status: 'upcoming',
    verified: true,
  },
  {
    title: 'OpenSats grants',
    organisation: 'OpenSats',
    description:
      'A non-profit that funds free and open-source contributors to Bitcoin, nostr and related projects. It has allocated over $21 million to 252 grantees in 40 countries. The board reviews applications for impact on Bitcoin, open-source licensing, and transparency and education.',
    category: 'Grant',
    eligibility:
      'Contributors and projects with a proper open-source licence whose work benefits Bitcoin, nostr or related free software. Code and documents from funded work must be public.',
    compensation: 'Grant funding (amount set per application)',
    deadline: '',
    applicationUrl: 'https://opensats.org/apply',
    status: 'open',
    verified: true,
  },
];

const targets: { url?: string; path?: string }[] = process.env.DATABASE_URL
  ? [{ url: process.env.DATABASE_URL }]
  : process.argv.slice(2).map((path) => ({ path }));
if (!targets.length) {
  console.error('Pass PGlite data directories, or set DATABASE_URL.');
  process.exit(1);
}

for (const target of targets) {
  const db = await openDatabase(target);
  const existing = new Map((await listOpportunities(db, { publicOnly: false })).map((o) => [o.title.toLowerCase(), o.id]));
  let added = 0;
  let updated = 0;
  for (const entry of ENTRIES) {
    const id = existing.get(entry.title.toLowerCase()) ?? null;
    await saveOpportunity(db, id, opportunitySchema.parse(entry));
    if (id) updated++;
    else added++;
  }
  console.log(`${target.url ? 'DATABASE_URL' : target.path}: added ${added}, updated ${updated}`);
  await db.close();
}
