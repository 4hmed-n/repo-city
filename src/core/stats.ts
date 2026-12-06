import type { FileEntry, RepoStats } from '../types';
import { extensionOf } from './colors';

/**
 * Compute statistics for a repository.
 * Returns file count, total bytes, and top 5 extensions by count (desc) then ext (asc).
 */
export function computeStats(files: FileEntry[]): RepoStats {
  const fileCount = files.length;
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  
  // Count extensions
  const extCounts = new Map<string, number>();
  for (const file of files) {
    const ext = extensionOf(file.path);
    extCounts.set(ext, (extCounts.get(ext) || 0) + 1);
  }
  
  // Convert to array and sort by count desc, then ext asc
  const topExtensions = Array.from(extCounts.entries())
    .map(([ext, count]) => ({ ext, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.ext < b.ext ? -1 : a.ext > b.ext ? 1 : 0;
    })
    .slice(0, 5);
  
  return {
    fileCount,
    totalBytes,
    topExtensions,
  };
}

/**
 * Format bytes as human-readable string.
 * Uses base 1024, one decimal place for KB and above.
 */
export function formatBytes(n: number): string {
  if (n < 1024) {
    return `${n} B`;
  }
  
  const kb = n / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`;
  }
  
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toFixed(1)} MB`;
  }
  
  const gb = mb / 1024;
  return `${gb.toFixed(1)} GB`;
}
