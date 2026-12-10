import type { FileEntry, RepoStats } from '../types';
import { extensionOf } from './colors';

export function computeStats(files: FileEntry[]): RepoStats {
  const counts = new Map<string, number>();
  let totalBytes = 0;
  for (const file of files) {
    totalBytes += file.size;
    const ext = extensionOf(file.path);
    counts.set(ext, (counts.get(ext) ?? 0) + 1);
  }

  const topExtensions = [...counts.entries()]
    .map(([ext, count]) => ({ ext, count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : compareText(a.ext, b.ext)))
    .slice(0, 5);

  return { fileCount: files.length, totalBytes, topExtensions };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(1)} ${units[unit]}`;
}

function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
