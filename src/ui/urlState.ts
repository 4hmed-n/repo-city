import type { RepoRef } from '../types';

export interface UrlState {
  repoA: RepoRef | null;
  repoB: RepoRef | null;
}

/**
 * Parse URL parameters to extract repository references.
 * Supports ?a=owner/repo&b=owner/repo format.
 */
export function parseUrlState(): UrlState {
  const params = new URLSearchParams(window.location.search);
  
  const aParam = params.get('a');
  const bParam = params.get('b');
  
  return {
    repoA: parseUrlRepo(aParam),
    repoB: parseUrlRepo(bParam),
  };
}

/**
 * Parse a single repository parameter (owner/repo format only).
 */
function parseUrlRepo(param: string | null): RepoRef | null {
  if (!param) return null;
  
  const trimmed = param.trim();
  const parts = trimmed.split('/');
  
  if (parts.length !== 2) return null;
  
  const [owner, repo] = parts;
  
  // Basic validation
  if (!owner || !repo) return null;
  
  // Owner validation: alphanumeric, hyphens, 1-39 chars
  const ownerRegex = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
  if (!ownerRegex.test(owner)) return null;
  
  // Repo validation: alphanumeric, dots, hyphens, underscores, 1-100 chars, not . or ..
  const repoRegex = /^[A-Za-z0-9._-]{1,100}$/;
  if (!repoRegex.test(repo) || repo === '.' || repo === '..') return null;
  
  return { owner, repo };
}

/**
 * Update URL with current repository state using history.replaceState.
 */
export function updateUrlState(state: UrlState): void {
  const params = new URLSearchParams();
  
  if (state.repoA) {
    params.set('a', `${state.repoA.owner}/${state.repoA.repo}`);
  }
  
  if (state.repoB) {
    params.set('b', `${state.repoB.owner}/${state.repoB.repo}`);
  }
  
  const queryString = params.toString();
  const newUrl = queryString ? `?${queryString}` : window.location.pathname;
  
  history.replaceState(null, '', newUrl);
}
