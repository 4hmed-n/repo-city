import type { FileEntry, DiffStatus } from '../types';

/**
 * Compare two file lists and return diff statuses for each file.
 * Uses Maps for O(n) complexity.
 * 
 * Returns two maps keyed by path:
 * - identical: same path and same SHA
 * - changed: same path but different SHA
 * - unique: path exists in one list but not the other
 */
export function diffStatuses(
  a: FileEntry[],
  b: FileEntry[]
): { a: Map<string, DiffStatus>; b: Map<string, DiffStatus> } {
  // Build maps for fast lookup
  const aMap = new Map<string, string>(); // path -> sha
  const bMap = new Map<string, string>(); // path -> sha
  
  for (const file of a) {
    aMap.set(file.path, file.sha);
  }
  
  for (const file of b) {
    bMap.set(file.path, file.sha);
  }
  
  // Result maps
  const aStatus = new Map<string, DiffStatus>();
  const bStatus = new Map<string, DiffStatus>();
  
  // Process files in a
  for (const file of a) {
    const { path, sha } = file;
    
    if (bMap.has(path)) {
      // File exists in both
      if (bMap.get(path) === sha) {
        aStatus.set(path, 'identical');
      } else {
        aStatus.set(path, 'changed');
      }
    } else {
      // File only in a
      aStatus.set(path, 'unique');
    }
  }
  
  // Process files in b
  for (const file of b) {
    const { path, sha } = file;
    
    if (aMap.has(path)) {
      // File exists in both
      if (aMap.get(path) === sha) {
        bStatus.set(path, 'identical');
      } else {
        bStatus.set(path, 'changed');
      }
    } else {
      // File only in b
      bStatus.set(path, 'unique');
    }
  }
  
  return { a: aStatus, b: bStatus };
}
