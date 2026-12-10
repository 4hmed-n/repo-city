import type { RepoRef } from '../types';

const OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;
const HTTPS_PREFIX = /^https:\/\//i;
const OTHER_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

/**
 * Accepts `owner/repo` or an `https://github.com/owner/repo[/anything]` URL.
 * Returns null for anything else, so callers can show an error without a request.
 */
export function parseRepoInput(input: string): RepoRef | null {
  const text = input.trim().replace(/\/+$/, '');
  if (text === '') return null;

  let segments: string[];
  const isUrl = HTTPS_PREFIX.test(text);
  if (isUrl) {
    const rest = text.slice('https://'.length);
    const slash = rest.indexOf('/');
    if (slash < 0) return null;
    if (rest.slice(0, slash).toLowerCase() !== 'github.com') return null;
    segments = rest.slice(slash + 1).split('/');
  } else {
    if (OTHER_SCHEME.test(text)) return null;
    segments = text.split('/');
  }

  if (segments.length < 2) return null;
  if (!isUrl && segments.length !== 2) return null;

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');
  if (!OWNER.test(owner)) return null;
  if (!REPO.test(repo)) return null;
  if (repo === '.' || repo === '..') return null;

  return { owner, repo };
}
