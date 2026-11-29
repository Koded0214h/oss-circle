import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { openDatabase } from '../db.ts';
import { createApp, type AppState } from '../app.ts';
import type { RepoCheck } from '../lib/github.ts';
import type { Email } from '../lib/email.ts';

export async function makeApp(opts: { repo?: Partial<RepoCheck>; githubToken?: string; gfiFetch?: typeof fetch } = {}) {
  const db = await openDatabase(':memory:');
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'osshub-uploads-'));
  const sent: Email[] = [];
  const state: AppState = { shuttingDown: false };
  const app = createApp(
    {
      db,
      uploadDir,
      distDir: path.join(uploadDir, 'no-dist'),
      checkRepo: async () => ({ verified: true, exists: true, isPublic: true, license: 'MIT', checkedAt: new Date().toISOString(), ...opts.repo }),
      mailer: async (e) => {
        sent.push(e);
      },
      githubToken: opts.githubToken ?? '',
      gfiFetch: opts.gfiFetch,
    },
    state,
  );
  return { app, db, sent, state, uploadDir };
}

export function validSubmission(overrides: Record<string, unknown> = {}) {
  return {
    projectName: 'Lantern',
    shortDescription: 'A tiny static site generator for documentation.',
    fullDescription: 'Lantern turns a folder of Markdown files into a fast documentation site with search and versioning.',
    repositoryUrl: 'https://github.com/example/lantern',
    websiteUrl: '',
    category: 'Developer Tools',
    languages: ['Go'],
    technologies: ['Markdown'],
    projectStage: 'Active development',
    contributionAreas: ['Documentation', 'Backend development'],
    contributorWork: 'Improve the search index and write theme documentation.',
    hasBeginnerIssues: 'yes',
    issueLinks: ['https://github.com/example/lantern/issues/12'],
    documentationUrl: '',
    submitterName: 'Ada Maintainer',
    submitterGithub: 'ada-m',
    submitterEmail: 'ada@example.com',
    submitterRole: 'Project owner',
    isAuthorised: 'yes',
    canSupportContributors: 'yes',
    walkthroughAvailability: 'possibly',
    publicContactUrl: '',
    confirmOpenSource: true,
    confirmAccurate: true,
    confirmReview: true,
    confirmPublic: true,
    ...overrides,
  };
}

export const json = (body: unknown, headers: Record<string, string> = {}) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

export async function adminCookie(app: Awaited<ReturnType<typeof makeApp>>['app']) {
  const res = await app.request('/api/admin/login', json({ password: 'test-password' }));
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return res.headers.get('set-cookie')!.split(';')[0];
}

export const adminHeaders = (cookie: string) => ({ Cookie: cookie, 'X-Requested-With': 'oss-hub', 'Content-Type': 'application/json' });
