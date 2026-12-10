export interface RepoParams {
  a: string;
  b: string;
}

export function readRepoParams(search: string): RepoParams {
  const params = new URLSearchParams(search);
  return { a: params.get('a') ?? '', b: params.get('b') ?? '' };
}

/** Builds the query string, keeping slashes readable as in `?a=owner/repo`. */
export function repoQuery(a: string, b: string, search: string): string {
  const params = new URLSearchParams(search);
  if (a) params.set('a', a);
  else params.delete('a');
  if (b) params.set('b', b);
  else params.delete('b');
  return params.toString().replace(/%2F/g, '/');
}

/** Keeps the repositories in the address bar without adding a history entry. */
export function writeRepoParams(a: string, b: string): void {
  const query = repoQuery(a, b, window.location.search);
  window.history.replaceState(null, '', query === '' ? window.location.pathname : `?${query}`);
}
