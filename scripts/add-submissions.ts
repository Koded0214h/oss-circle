/**
 * Queues projects for admin review (status pending_review), as if submitted through the form.
 * Matching is by repository URL, so it is safe to run repeatedly.
 *   DATABASE_URL=postgres://… node scripts/add-submissions.ts
 *   node scripts/add-submissions.ts data/pglite [data/demo-pglite …]
 */
import { openDatabase } from '../server/db.ts';
import { addReviewerNote, createSubmission } from '../server/repo.ts';
import { checkGithubRepo } from '../server/lib/github.ts';
import { submissionSchema, type SubmissionInput } from '../shared/schema.ts';

const submitter = {
  submitterName: 'Koded',
  submitterGithub: 'Koded0214h',
  submitterEmail: 'Koded0214h@users.noreply.github.com',
  isAuthorised: 'yes',
  canSupportContributors: 'depends',
  walkthroughAvailability: 'possibly',
  confirmOpenSource: true,
  confirmAccurate: true,
  confirmReview: true,
  confirmPublic: true,
} as const;

const ENTRIES: { input: SubmissionInput; note: string }[] = [
  {
    note: 'Added by an admin for review. Not submitted by the maintainers: confirm before publishing.',
    input: {
      ...submitter,
      submitterRole: 'Authorised contributor submitting on behalf of the project',
      projectName: 'First Contributions',
      shortDescription: 'A hands-on tutorial repository that walks beginners through their first open-source pull request.',
      fullDescription:
        'First Contributions helps people make their first contribution to open source. The README walks through forking the repository, cloning it, creating a branch, adding your name to Contributors.md, committing, pushing and opening a pull request. Guides are translated into many languages, and there are tutorials for GUI tools as well as the command line.',
      repositoryUrl: 'https://github.com/firstcontributions/first-contributions',
      websiteUrl: 'https://firstcontributions.github.io',
      category: 'Education',
      languages: ['Markdown'],
      technologies: ['Git', 'GitHub'],
      projectStage: 'Maintenance mode',
      contributionAreas: ['Documentation', 'Community and developer relations'],
      contributorWork:
        'Make a first pull request by adding your name to Contributors.md, improve or translate the tutorials, and fix typos or outdated steps in the guides.',
      hasBeginnerIssues: 'yes',
      documentationUrl: 'https://github.com/firstcontributions/first-contributions#readme',
    },
  },
  {
    note: 'Added by an admin for review (KodedLabs project).',
    input: {
      ...submitter,
      submitterRole: 'Project owner',
      projectName: 'Ship',
      shortDescription: 'A CLI that deploys your app to your own VPS: it generates Docker, Compose and Nginx config, shows it to you, then deploys over SSH.',
      fullDescription:
        'Ship takes a project from your laptop to a running app on a server you own. It detects your stack, generates a Dockerfile, a docker-compose.yml and an Nginx config, shows you every file, and only then deploys over SSH. It works with or without AI. Ship is early software: HTTPS, CI/CD generation, installing Docker, rollbacks and multiple apps per server are not supported yet.',
      repositoryUrl: 'https://github.com/Koded0214h/ship-it',
      websiteUrl: 'https://ship-it.kodedlabs.com',
      category: 'Infrastructure and DevOps',
      languages: ['Go'],
      technologies: ['Docker', 'Docker Compose', 'Nginx', 'SSH', 'GoReleaser'],
      projectStage: 'Early development',
      contributionAreas: ['Backend development', 'DevOps and infrastructure', 'Testing and QA', 'Documentation'],
      contributorWork:
        'Features on the roadmap (HTTPS, rollbacks, more than one app per server), stack detection and templates for more frameworks, tests against real servers, and docs and examples.',
      hasBeginnerIssues: 'not_sure',
      issueLinks: ['https://github.com/Koded0214h/ship-it/issues/40'],
      documentationUrl: 'https://github.com/Koded0214h/ship-it/blob/main/docs/README.md',
    },
  },
  {
    note: 'Added by an admin for review on behalf of the maintainer. His GitHub email is private: replace the no-reply address once he shares one.',
    input: {
      ...submitter,
      submitterName: 'Ridwanullah Baruwa',
      submitterGithub: 'DanonymousCoder',
      submitterEmail: '128502434+DanonymousCoder@users.noreply.github.com',
      submitterRole: 'Maintainer',
      projectName: 'Relic',
      shortDescription: 'A self-hosted, format-aware photo archive that saves storage losslessly and restores every file bit for bit.',
      fullDescription:
        'Relic shrinks a photo library without losing a pixel. Every upload is fingerprinted with BLAKE3, exact duplicates are stored once, and each format (JPEG, RAW, TIFF, PNG) is routed to its own lossless compressor. Every compressed file is decompressed and compared in memory before it is saved, and a SQLite index lets you restore a single photo without unpacking the archive. It has a web interface with a timeline and search. Status: early and experimental.',
      repositoryUrl: 'https://github.com/Relic-OSS-org/relic',
      websiteUrl: '',
      category: 'Data and Analytics',
      languages: ['TypeScript', 'Go'],
      technologies: ['React', 'Expo', 'SQLite', 'BLAKE3'],
      projectStage: 'Early development',
      contributionAreas: ['Backend development', 'Frontend development', 'Mobile development', 'Testing and QA', 'Documentation'],
      contributorWork:
        'Format-specific compressors, the benchmark suite that will publish real savings numbers, the web and mobile interfaces, and integrity tests for restores.',
      hasBeginnerIssues: 'not_sure',
      documentationUrl: 'https://github.com/Relic-OSS-org/relic/tree/main/docs',
    },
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
  let added = 0;
  for (const { input, note } of ENTRIES) {
    const data = submissionSchema.parse(input);
    const exists = await db.one<{ id: number }>(`SELECT id FROM submissions WHERE lower(submission_data->>'repositoryUrl') = lower($1)`, [data.repositoryUrl]);
    if (exists) {
      // keep the submission and its review history; refresh what it says
      await db.run(
        `UPDATE submissions SET submission_data = $2, project_name = $3, submitter_name = $4, submitter_email = $5,
           submitter_github = $6, updated_at = $7 WHERE id = $1`,
        [exists.id, JSON.stringify(data), data.projectName, data.submitterName, data.submitterEmail, data.submitterGithub, new Date().toISOString()],
      );
      continue;
    }
    const id = await createSubmission(db, data, '', await checkGithubRepo(data.repositoryUrl));
    await addReviewerNote(db, id, note);
    added++;
  }
  console.log(`${target.url ? 'DATABASE_URL' : target.path}: queued ${added}, refreshed ${ENTRIES.length - added}`);
  await db.close();
}
