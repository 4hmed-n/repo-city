export interface RepoRef {
  owner: string;
  repo: string;
}

export interface FileEntry {
  path: string;
  size: number;
  sha: string;
}

export interface RepoSnapshot {
  fullName: string;
  files: FileEntry[]; // ALL files, uncapped
  truncated: boolean;
  fetchedAt: number; // epoch ms
}

export type LoadError =
  | { kind: 'not_found' }
  | { kind: 'rate_limit'; resetAt: number | null } // epoch ms
  | { kind: 'empty' }
  | { kind: 'network' }
  | { kind: 'http'; status: number };

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export interface Building {
  path: string;
  sha: string;
  size: number;
  ext: string;
  x: number;
  z: number;
  height: number;
  fileIndex: number; // Index into the original files array
}

export interface District {
  dir: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface CityLayout {
  buildings: Building[];
  districts: District[];
  width: number;
  depth: number;
  totalFiles: number;
  files: FileEntry[]; // Original file entries for building type determination
}

export type DiffStatus = 'identical' | 'changed' | 'unique';

export interface RepoStats {
  fileCount: number;
  totalBytes: number;
  topExtensions: { ext: string; count: number }[];
}
