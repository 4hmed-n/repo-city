import type { FileEntry, RepoRef, RepoSnapshot } from '../types';

const PREFIX = 'repo-city:v1:';
const TTL_MS = 3600000;

export function cacheKey(ref: RepoRef): string {
  return `${PREFIX}${ref.owner}/${ref.repo}`.toLowerCase();
}

/** Returns a cached snapshot younger than one hour, or null. Never throws. */
export function readCache(
  ref: RepoRef,
  storage?: Storage,
  now: () => number = Date.now,
): RepoSnapshot | null {
  const store = resolveStorage(storage);
  if (!store) return null;

  let raw: string | null;
  try {
    raw = store.getItem(cacheKey(ref));
  } catch {
    return null;
  }
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  const snapshot = validate(parsed);
  if (!snapshot) return null;
  if (now() - snapshot.fetchedAt >= TTL_MS) return null;
  return snapshot;
}

/** Stores a snapshot for one hour. Silently does nothing when storage is unusable. */
export function writeCache(ref: RepoRef, snapshot: RepoSnapshot, storage?: Storage): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(cacheKey(ref), JSON.stringify(snapshot));
  } catch {
    // Storage is full or blocked; the app keeps working without a cache.
  }
}

function resolveStorage(storage?: Storage): Storage | null {
  try {
    if (storage) return storage;
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function validate(value: unknown): RepoSnapshot | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.fullName !== 'string') return null;
  if (typeof candidate.truncated !== 'boolean') return null;
  if (typeof candidate.fetchedAt !== 'number' || !Number.isFinite(candidate.fetchedAt)) return null;
  if (!Array.isArray(candidate.files)) return null;

  const files: FileEntry[] = [];
  for (const entry of candidate.files) {
    if (typeof entry !== 'object' || entry === null) return null;
    const file = entry as Record<string, unknown>;
    if (typeof file.path !== 'string') return null;
    if (typeof file.size !== 'number' || !Number.isFinite(file.size)) return null;
    if (typeof file.sha !== 'string') return null;
    files.push({ path: file.path, size: file.size, sha: file.sha });
  }

  return {
    fullName: candidate.fullName,
    files,
    truncated: candidate.truncated,
    fetchedAt: candidate.fetchedAt,
  };
}
