import type { DiffStatus, FileEntry } from '../types';

export interface DiffMaps {
  a: Map<string, DiffStatus>;
  b: Map<string, DiffStatus>;
}

/**
 * Marks every file of both lists as identical (same path and Blob SHA),
 * changed (same path, different SHA) or unique (path only in one list).
 */
export function diffStatuses(a: FileEntry[], b: FileEntry[]): DiffMaps {
  const aShas = shasByPath(a);
  const bShas = shasByPath(b);
  return { a: statusesFor(aShas, bShas), b: statusesFor(bShas, aShas) };
}

function shasByPath(files: FileEntry[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const file of files) map.set(file.path, file.sha);
  return map;
}

function statusesFor(
  own: Map<string, string>,
  other: Map<string, string>,
): Map<string, DiffStatus> {
  const statuses = new Map<string, DiffStatus>();
  for (const [path, sha] of own) {
    const otherSha = other.get(path);
    if (otherSha === undefined) statuses.set(path, 'unique');
    else statuses.set(path, otherSha === sha ? 'identical' : 'changed');
  }
  return statuses;
}
