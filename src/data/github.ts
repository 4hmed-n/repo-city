import type { FileEntry, LoadError, RepoRef, RepoSnapshot, Result } from '../types';

const API = 'https://api.github.com';
const HEADERS = { Accept: 'application/vnd.github+json' };

/**
 * Two unauthenticated requests: repository metadata, then its recursive tree.
 * Never retries and never throws; every failure becomes a LoadError.
 */
export async function fetchSnapshot(
  ref: RepoRef,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<Result<RepoSnapshot, LoadError>> {
  const repoUrl = `${API}/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}`;
  const repoResponse = await request(repoUrl, false, fetchFn, now);
  if (!repoResponse.ok) return repoResponse;

  const repoBody = parseRepoBody(await readJson(repoResponse.value));
  if (!repoBody) return { ok: false, error: { kind: 'network' } };

  const treePath = repoPath(repoBody.fullName, ref);
  const treeUrl = `${API}/repos/${treePath}/git/trees/${encodeURIComponent(repoBody.defaultBranch)}?recursive=1`;
  const treeResponse = await request(treeUrl, true, fetchFn, now);
  if (!treeResponse.ok) return treeResponse;

  const tree = parseTreeBody(await readJson(treeResponse.value));
  if (!tree) return { ok: false, error: { kind: 'network' } };
  if (tree.files.length === 0) return { ok: false, error: { kind: 'empty' } };

  return {
    ok: true,
    value: {
      fullName: repoBody.fullName,
      files: tree.files,
      truncated: tree.truncated,
      fetchedAt: now(),
    },
  };
}

async function request(
  url: string,
  isTree: boolean,
  fetchFn: typeof fetch,
  now: () => number,
): Promise<Result<Response, LoadError>> {
  let response: Response;
  try {
    response = await fetchFn(url, { headers: HEADERS });
  } catch {
    return { ok: false, error: { kind: 'network' } };
  }
  if (response.ok) return { ok: true, value: response };
  return { ok: false, error: errorFor(response, isTree, now) };
}

function errorFor(response: Response, isTree: boolean, now: () => number): LoadError {
  const status = response.status;
  if (status === 404) return { kind: 'not_found' };
  if (status === 429 || (status === 403 && isRateLimited(response))) {
    return { kind: 'rate_limit', resetAt: resetAt(response, now) };
  }
  if (status === 409 && isTree) return { kind: 'empty' };
  return { kind: 'http', status };
}

function isRateLimited(response: Response): boolean {
  return (
    response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after')
  );
}

function resetAt(response: Response, now: () => number): number | null {
  const retryAfter = headerNumber(response, 'retry-after');
  if (retryAfter !== null) return now() + retryAfter * 1000;
  const reset = headerNumber(response, 'x-ratelimit-reset');
  if (reset !== null) return reset * 1000;
  return null;
}

function headerNumber(response: Response, name: string): number | null {
  const raw = response.headers.get(name);
  if (raw === null || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function repoPath(fullName: string, ref: RepoRef): string {
  const parts = fullName.split('/');
  if (parts.length === 2 && parts.every((part) => part !== '')) {
    return parts.map(encodeURIComponent).join('/');
  }
  return `${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}`;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function parseRepoBody(value: unknown): { fullName: string; defaultBranch: string } | null {
  if (!isRecord(value)) return null;
  const fullName = value.full_name;
  const defaultBranch = value.default_branch;
  if (typeof fullName !== 'string' || typeof defaultBranch !== 'string') return null;
  return { fullName, defaultBranch };
}

function parseTreeBody(value: unknown): { files: FileEntry[]; truncated: boolean } | null {
  if (!isRecord(value) || !Array.isArray(value.tree)) return null;
  const files: FileEntry[] = [];
  for (const entry of value.tree) {
    if (!isRecord(entry) || typeof entry.path !== 'string' || typeof entry.type !== 'string') {
      return null;
    }
    if (entry.type !== 'blob') continue;
    const size = typeof entry.size === 'number' && Number.isFinite(entry.size) ? entry.size : 0;
    const sha = typeof entry.sha === 'string' ? entry.sha : '';
    files.push({ path: entry.path, size, sha });
  }
  return { files, truncated: value.truncated === true };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
