import type { RepoRef, RepoSnapshot } from '../types';

const PREFIX = 'repo-city:v1:';
const TTL = 3600000; // 1 hour in ms

function cacheKey(ref: RepoRef): string {
  return `${PREFIX}${ref.owner.toLowerCase()}/${ref.repo.toLowerCase()}`;
}

function isValidSnapshot(value: unknown): value is RepoSnapshot {
  if (typeof value !== 'object' || value === null) return false;
  const obj = value as Record<string, unknown>;
  
  if (typeof obj.fullName !== 'string') return false;
  if (typeof obj.truncated !== 'boolean') return false;
  if (typeof obj.fetchedAt !== 'number') return false;
  
  if (!Array.isArray(obj.files)) return false;
  for (const file of obj.files) {
    if (typeof file !== 'object' || file === null) return false;
    const f = file as Record<string, unknown>;
    if (typeof f.path !== 'string') return false;
    if (typeof f.size !== 'number') return false;
    if (typeof f.sha !== 'string') return false;
  }
  
  return true;
}

export function readCache(
  ref: RepoRef,
  storage: Storage = window.localStorage,
  now: () => number = Date.now
): RepoSnapshot | null {
  try {
    const key = cacheKey(ref);
    const raw = storage.getItem(key);
    if (raw === null) return null;
    
    const parsed = JSON.parse(raw);
    if (!isValidSnapshot(parsed)) return null;
    
    const age = now() - parsed.fetchedAt;
    if (age > TTL) return null;
    
    return parsed;
  } catch {
    return null;
  }
}

export function writeCache(
  ref: RepoRef,
  snapshot: RepoSnapshot,
  storage: Storage = window.localStorage
): void {
  try {
    const key = cacheKey(ref);
    const raw = JSON.stringify(snapshot);
    storage.setItem(key, raw);
  } catch {
    // Silently fail if storage is unavailable
  }
}
