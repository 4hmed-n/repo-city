import { toLoaded, type LoadedRepo } from '../core/cityView';
import type { LoadError, RepoRef, Result } from '../types';
import { readCache, writeCache } from './cache';
import { fetchSnapshot } from './github';

/** Cache first, then GitHub; a fresh snapshot is written back to the cache. */
export async function loadRepo(ref: RepoRef): Promise<Result<LoadedRepo, LoadError>> {
  const cached = readCache(ref);
  if (cached) return { ok: true, value: toLoaded(ref, cached) };
  const fetched = await fetchSnapshot(ref);
  if (!fetched.ok) return fetched;
  writeCache(ref, fetched.value);
  return { ok: true, value: toLoaded(ref, fetched.value) };
}
