import type { RepoRef } from '../types';

/**
 * Parse repository input from user.
 * Accepts:
 * - owner/repo format
 * - https://github.com/owner/repo[/anything]
 * 
 * Returns null for invalid input.
 */
export function parseRepoInput(input: string): RepoRef | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let owner: string;
  let repo: string;

  // Check if it's a GitHub URL
  if (trimmed.startsWith('https://github.com/')) {
    const urlPath = trimmed.slice('https://github.com/'.length);
    const segments = urlPath.split('/');
    
    if (segments.length < 2) return null;
    
    owner = segments[0];
    repo = segments[1];
  } else if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    // Other hosts are rejected
    return null;
  } else {
    // Simple owner/repo format
    // Split and filter out empty segments (from trailing slash)
    const segments = trimmed.split('/').filter(s => s !== '');
    
    // Must be exactly two segments
    if (segments.length !== 2) return null;
    
    owner = segments[0];
    repo = segments[1];
  }

  // Strip trailing .git
  if (repo.endsWith('.git')) {
    repo = repo.slice(0, -4);
  }

  // Strip trailing slash
  if (repo.endsWith('/')) {
    repo = repo.slice(0, -1);
  }

  // Validate owner: ^[A-Za-z0-9][A-Za-z0-9-]{0,38}$
  if (!owner || owner.length > 39) return null;
  if (!/^[A-Za-z0-9]/.test(owner)) return null;
  if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(owner)) return null;

  // Validate repo: ^[A-Za-z0-9._-]{1,100}$, not . or ..
  if (!repo || repo.length < 1 || repo.length > 100) return null;
  if (repo === '.' || repo === '..') return null;
  if (!/^[A-Za-z0-9._-]+$/.test(repo)) return null;

  return { owner, repo };
}
