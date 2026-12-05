import type { RepoRef, RepoSnapshot, LoadError, Result, FileEntry } from '../types.js';

export async function fetchSnapshot(
  ref: RepoRef,
  fetchFn: typeof fetch = fetch,
  now: () => number = () => Date.now()
): Promise<Result<RepoSnapshot, LoadError>> {
  try {
    // Step 1: Get repository metadata
    const repoUrl = `https://api.github.com/repos/${ref.owner}/${ref.repo}`;
    const repoResponse = await fetchFn(repoUrl, {
      headers: { 'Accept': 'application/vnd.github+json' }
    });

    // Check for errors after repo request
    const repoError = checkResponseError(repoResponse, now, false);
    if (repoError) return repoError;

    let repoData: { full_name?: string; default_branch?: string };
    try {
      repoData = await repoResponse.json();
    } catch {
      return { ok: false, error: { kind: 'network' } };
    }

    if (!repoData.full_name || !repoData.default_branch) {
      return { ok: false, error: { kind: 'network' } };
    }

    const fullName = repoData.full_name;
    const defaultBranch = repoData.default_branch;

    // Step 2: Get file tree
    const treeUrl = `https://api.github.com/repos/${fullName}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`;
    const treeResponse = await fetchFn(treeUrl, {
      headers: { 'Accept': 'application/vnd.github+json' }
    });

    // Check for errors after tree request (may be 409 for empty repo)
    const treeError = checkResponseError(treeResponse, now, true);
    if (treeError) return treeError;

    let treeData: { tree?: Array<{ type?: string; path?: string; size?: number; sha?: string }>; truncated?: boolean };
    try {
      treeData = await treeResponse.json();
    } catch {
      return { ok: false, error: { kind: 'network' } };
    }

    if (!Array.isArray(treeData.tree)) {
      return { ok: false, error: { kind: 'network' } };
    }

    // Extract blob entries
    const files: FileEntry[] = [];
    for (const entry of treeData.tree) {
      if (entry.type === 'blob' && entry.path && entry.sha) {
        files.push({
          path: entry.path,
          size: entry.size ?? 0,
          sha: entry.sha
        });
      }
    }

    // Check for empty repository
    if (files.length === 0) {
      return { ok: false, error: { kind: 'empty' } };
    }

    return {
      ok: true,
      value: {
        fullName,
        files,
        truncated: treeData.truncated === true,
        fetchedAt: now()
      }
    };

  } catch {
    // fetch throws
    return { ok: false, error: { kind: 'network' } };
  }
}

function checkResponseError(
  response: Response,
  now: () => number,
  isTreeRequest: boolean
): Result<never, LoadError> | null {
  if (response.ok) return null;

  const status = response.status;

  // 404
  if (status === 404) {
    return { ok: false, error: { kind: 'not_found' } };
  }

  // 429 or 403 with rate limit indicators
  if (status === 429 || (status === 403 && isRateLimitExceeded(response))) {
    const resetAt = getResetAt(response, now);
    return { ok: false, error: { kind: 'rate_limit', resetAt } };
  }

  // 409 on tree request = empty repo
  if (status === 409 && isTreeRequest) {
    return { ok: false, error: { kind: 'empty' } };
  }

  // Other non-2xx
  return { ok: false, error: { kind: 'http', status } };
}

function isRateLimitExceeded(response: Response): boolean {
  const remaining = response.headers.get('x-ratelimit-remaining');
  const retryAfter = response.headers.get('retry-after');
  return remaining === '0' || retryAfter !== null;
}

function getResetAt(response: Response, now: () => number): number | null {
  // Check retry-after first (seconds from now)
  const retryAfter = response.headers.get('retry-after');
  if (retryAfter) {
    const seconds = parseInt(retryAfter, 10);
    if (!isNaN(seconds)) {
      return now() + seconds * 1000;
    }
  }

  // Check x-ratelimit-reset (epoch seconds)
  const rateLimitReset = response.headers.get('x-ratelimit-reset');
  if (rateLimitReset) {
    const epochSeconds = parseInt(rateLimitReset, 10);
    if (!isNaN(epochSeconds)) {
      return epochSeconds * 1000;
    }
  }

  return null;
}
