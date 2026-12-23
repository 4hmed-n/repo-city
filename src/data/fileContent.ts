import type { RepoRef } from '../types';

const API = 'https://api.github.com';
const HEADERS = { Accept: 'application/vnd.github+json' };
/** The blob endpoint only returns content inline up to this size. */
const MAX_BYTES = 1_000_000;
/** Larger files are shown but not kept, so the cache cannot fill the browser quota. */
const MAX_CACHE_CHARS = 200_000;
const CACHE_LIMIT = 25;
const CACHE_PREFIX = 'repo-city:blob:';
const CACHE_INDEX = 'repo-city:blob-index';

export type FileError =
  | { kind: 'too-large'; size: number }
  | { kind: 'binary' }
  | { kind: 'rate-limit'; resetAt: number | null }
  | { kind: 'not-found' }
  | { kind: 'network' };

export type FileResult =
  | { ok: true; text: string; cached: boolean }
  | { ok: false; error: FileError };

const memory = new Map<string, string>();

/** Text already fetched for this blob, or null. A blob never changes, so this never goes stale. */
export function cachedText(sha: string): string | null {
  const known = memory.get(sha);
  if (known !== undefined) return known;
  try {
    const stored = window.localStorage.getItem(CACHE_PREFIX + sha);
    if (stored === null) return null;
    remember(sha, stored);
    return stored;
  } catch {
    return null;
  }
}

/**
 * Reads one file through the Git blob endpoint, which is keyed by the sha the
 * building already carries. Unauthenticated, so every call counts against the
 * hourly limit and results are kept by sha.
 */
export async function fetchFileText(
  ref: RepoRef,
  sha: string,
  size: number,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<FileResult> {
  const cached = cachedText(sha);
  if (cached !== null) return { ok: true, text: cached, cached: true };
  if (size > MAX_BYTES) return { ok: false, error: { kind: 'too-large', size } };

  const url = `${API}/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}/git/blobs/${encodeURIComponent(sha)}`;
  let response: Response;
  try {
    response = await fetchFn(url, { headers: HEADERS });
  } catch {
    return { ok: false, error: { kind: 'network' } };
  }
  if (!response.ok) return { ok: false, error: errorFor(response, now) };

  const body = await readJson(response);
  if (!isRecord(body) || typeof body.content !== 'string' || body.encoding !== 'base64') {
    return { ok: false, error: { kind: 'too-large', size } };
  }

  let bytes: Uint8Array;
  try {
    bytes = decode(body.content);
  } catch {
    return { ok: false, error: { kind: 'network' } };
  }
  if (looksBinary(bytes)) return { ok: false, error: { kind: 'binary' } };

  const text = new TextDecoder().decode(bytes);
  if (text.length <= MAX_CACHE_CHARS) writeCache(sha, text);
  return { ok: true, text, cached: false };
}

function errorFor(response: Response, now: () => number): FileError {
  if (response.status === 404) return { kind: 'not-found' };
  if (
    response.status === 429 ||
    (response.status === 403 &&
      (response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after')))
  ) {
    return { kind: 'rate-limit', resetAt: resetAt(response, now) };
  }
  return { kind: 'network' };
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

function decode(base64: string): Uint8Array {
  const binary = atob(base64.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function looksBinary(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, 8000);
  for (let index = 0; index < limit; index += 1) {
    if (bytes[index] === 0) return true;
  }
  return false;
}

function remember(sha: string, text: string): void {
  memory.set(sha, text);
  if (memory.size > CACHE_LIMIT) {
    const oldest = memory.keys().next().value;
    if (oldest !== undefined) memory.delete(oldest);
  }
}

function writeCache(sha: string, text: string): void {
  remember(sha, text);
  try {
    window.localStorage.setItem(CACHE_PREFIX + sha, text);
    const order = readIndex().filter((entry) => entry !== sha);
    order.push(sha);
    for (const dropped of order.slice(0, Math.max(0, order.length - CACHE_LIMIT))) {
      window.localStorage.removeItem(CACHE_PREFIX + dropped);
    }
    window.localStorage.setItem(CACHE_INDEX, JSON.stringify(order.slice(-CACHE_LIMIT)));
  } catch {
    // A full or disabled store only costs a repeat request later.
  }
}

function readIndex(): string[] {
  try {
    const raw = window.localStorage.getItem(CACHE_INDEX);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === 'string') : [];
  } catch {
    return [];
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
