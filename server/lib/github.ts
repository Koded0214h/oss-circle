import { config } from '../config.ts';
import { parseGithubRepo } from '../../shared/schema.ts';

export interface RepoCheck {
  verified: boolean;          // true when GitHub confirmed the repo is public
  exists?: boolean;
  isPublic?: boolean;
  license?: string | null;    // SPDX id when GitHub detects one
  archived?: boolean;
  defaultBranch?: string;
  reason?: string;            // why verification could not complete
  checkedAt: string;
}

export type RepoChecker = (url: string) => Promise<RepoCheck>;

/**
 * Confirm a repository is public via the GitHub API. Network failures and rate
 * limits produce an unverified result rather than rejecting the maintainer.
 */
export const checkGithubRepo: RepoChecker = async (url) => {
  const checkedAt = new Date().toISOString();
  const parsed = parseGithubRepo(url);
  if (!parsed) return { verified: false, exists: false, reason: 'not_a_github_repo_url', checkedAt };
  try {
    const res = await fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'oss-hub',
        ...(config.githubToken ? { Authorization: `Bearer ${config.githubToken}` } : {}),
      },
      signal: AbortSignal.timeout(4000),
    });
    if (res.status === 404) return { verified: true, exists: false, isPublic: false, checkedAt };
    if (!res.ok) return { verified: false, reason: `github_status_${res.status}`, checkedAt };
    const body = (await res.json()) as {
      private?: boolean;
      archived?: boolean;
      default_branch?: string;
      license?: { spdx_id?: string } | null;
    };
    return {
      verified: true,
      exists: true,
      isPublic: body.private === false,
      archived: !!body.archived,
      defaultBranch: body.default_branch,
      license: body.license?.spdx_id && body.license.spdx_id !== 'NOASSERTION' ? body.license.spdx_id : null,
      checkedAt,
    };
  } catch (err) {
    return { verified: false, reason: err instanceof Error ? err.name : 'error', checkedAt };
  }
};
