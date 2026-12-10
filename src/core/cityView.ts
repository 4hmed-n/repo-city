import type { CityLayout, DiffStatus, RepoRef, RepoSnapshot, RepoStats } from '../types';
import { colorForExtension, DIFF_COLORS } from './colors';
import { diffStatuses } from './compare';
import { layoutCity } from './layout';
import { computeStats } from './stats';

export const MAX_BUILDINGS = 5000;
const LEGEND_LIMIT = 8;

export type ColorMode = 'type' | 'diff';
export type StatusKind = 'info' | 'warning' | 'error';

export interface LoadedRepo {
  ref: RepoRef;
  snapshot: RepoSnapshot;
  layout: CityLayout;
  stats: RepoStats;
}

export interface LegendEntry {
  label: string;
  color: number;
}

export interface RepoSummary {
  name: string;
  stats: RepoStats;
}

export interface LoadReport {
  text: string;
  kind: StatusKind;
}

export function toLoaded(ref: RepoRef, snapshot: RepoSnapshot): LoadedRepo {
  return {
    ref,
    snapshot,
    layout: layoutCity(snapshot.files, MAX_BUILDINGS),
    stats: computeStats(snapshot.files),
  };
}

/** One colour per building: by file type, or by difference when two repos are loaded. */
export function colorsFor(loaded: LoadedRepo[], index: number, mode: ColorMode): number[] {
  const repo = loaded[index];
  if (!repo) return [];
  if (mode === 'diff' && loaded.length === 2) {
    const statuses = diffStatuses(loaded[0].snapshot.files, loaded[1].snapshot.files);
    const own = index === 0 ? statuses.a : statuses.b;
    return repo.layout.buildings.map((building) => DIFF_COLORS[own.get(building.path) ?? 'unique']);
  }
  return repo.layout.buildings.map((building) => colorForExtension(building.ext));
}

export function legendEntries(loaded: LoadedRepo[], mode: ColorMode): LegendEntry[] {
  if (mode === 'diff' && loaded.length === 2) {
    const statuses = diffStatuses(loaded[0].snapshot.files, loaded[1].snapshot.files);
    const counts = new Map<DiffStatus, number>();
    // Counted per building, so the legend matches the city even when a
    // repository was capped.
    loaded.forEach((repo, index) => {
      const own = index === 0 ? statuses.a : statuses.b;
      for (const building of repo.layout.buildings) {
        const status = own.get(building.path) ?? 'unique';
        counts.set(status, (counts.get(status) ?? 0) + 1);
      }
    });
    return (['identical', 'changed', 'unique'] as DiffStatus[]).map((status) => ({
      label: `${status} (${counts.get(status) ?? 0})`,
      color: DIFF_COLORS[status],
    }));
  }

  const counts = new Map<string, number>();
  for (const repo of loaded) {
    for (const building of repo.layout.buildings) {
      counts.set(building.ext, (counts.get(building.ext) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, LEGEND_LIMIT)
    .map(([ext, count]) => ({ label: `${ext} (${count})`, color: colorForExtension(ext) }));
}

export function summaries(loaded: LoadedRepo[]): RepoSummary[] {
  return loaded.map((repo) => ({ name: repo.snapshot.fullName, stats: repo.stats }));
}

/** The success line plus any warning about truncated or capped file lists. */
export function describeLoad(loaded: LoadedRepo[]): LoadReport {
  const parts = [`Showing ${loaded.map((repo) => repo.snapshot.fullName).join(' and ')}.`];
  let kind: StatusKind = 'info';
  for (const repo of loaded) {
    const name = repo.snapshot.fullName;
    if (repo.snapshot.truncated) {
      parts.push(`GitHub truncated the file list of ${name}, so its city is incomplete.`);
      kind = 'warning';
    }
    if (repo.snapshot.files.length > MAX_BUILDINGS) {
      parts.push(
        `Showing the ${MAX_BUILDINGS} largest of ${repo.snapshot.files.length} files in ${name}.`,
      );
      kind = 'warning';
    }
  }
  return { text: parts.join(' '), kind };
}
