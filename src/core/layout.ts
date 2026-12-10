import type { Building, CityLayout, District, FileEntry } from '../types';
import { extensionOf } from './colors';

export const CELL = 1.4;
export const BUILDING_SIZE = 1;
export const DISTRICT_GAP = 2;

interface Block {
  dir: string;
  entries: FileEntry[];
  cols: number;
  width: number;
  depth: number;
  left: number;
  top: number;
}

function heightForSize(size: number): number {
  return 1 + 2 * Math.log2(1 + size / 1024);
}

/**
 * Pure layout: one district per directory, one building per file.
 * The same file list always produces the same city, whatever the input order.
 */
export function layoutCity(files: FileEntry[], maxBuildings = 5000): CityLayout {
  const kept = cap(files, maxBuildings);
  kept.sort((a, b) => compareText(a.path, b.path));

  const blocks = groupIntoBlocks(kept);
  packBlocks(blocks);

  const width = blocks.reduce((max, block) => Math.max(max, block.left + block.width), 0);
  const depth = blocks.reduce((max, block) => Math.max(max, block.top + block.depth), 0);
  const shiftX = -width / 2;
  const shiftZ = -depth / 2;

  const districts: District[] = [];
  const buildings: Building[] = [];
  // Buildings point back into the full file list, so the first index of every
  // sha is looked up once instead of scanning the list for each building.
  const firstIndexBySha = new Map<string, number>();
  files.forEach((file, index) => {
    if (!firstIndexBySha.has(file.sha)) firstIndexBySha.set(file.sha, index);
  });

  for (const block of blocks) {
    districts.push({
      dir: block.dir,
      x: block.left + block.width / 2 + shiftX,
      z: block.top + block.depth / 2 + shiftZ,
      width: block.width,
      depth: block.depth,
    });
    block.entries.forEach((file, index) => {
      const col = index % block.cols;
      const row = Math.floor(index / block.cols);
      const fileIndex = firstIndexBySha.get(file.sha) ?? 0;
      buildings.push({
        path: file.path,
        sha: file.sha,
        size: file.size,
        ext: extensionOf(file.path),
        x: block.left + (col + 0.5) * CELL + shiftX,
        z: block.top + (row + 0.5) * CELL + shiftZ,
        height: heightForSize(file.size),
        fileIndex: fileIndex >= 0 ? fileIndex : 0,
      });
    });
  }

  return { buildings, districts, width, depth, totalFiles: files.length, files };
}

function cap(files: FileEntry[], maxBuildings: number): FileEntry[] {
  const copy = [...files];
  if (copy.length <= maxBuildings) return copy;
  copy.sort((a, b) => (b.size !== a.size ? b.size - a.size : compareText(a.path, b.path)));
  return copy.slice(0, maxBuildings);
}

function groupIntoBlocks(sortedFiles: FileEntry[]): Block[] {
  const byDir = new Map<string, FileEntry[]>();
  for (const file of sortedFiles) {
    const slash = file.path.lastIndexOf('/');
    const dir = slash < 0 ? '' : file.path.slice(0, slash);
    const entries = byDir.get(dir);
    if (entries) entries.push(file);
    else byDir.set(dir, [file]);
  }

  const blocks: Block[] = [];
  for (const [dir, entries] of byDir) {
    const cols = Math.ceil(Math.sqrt(entries.length));
    const rows = Math.ceil(entries.length / cols);
    blocks.push({
      dir,
      entries,
      cols,
      width: cols * CELL,
      depth: rows * CELL,
      left: 0,
      top: 0,
    });
  }

  blocks.sort((a, b) => (a.depth !== b.depth ? b.depth - a.depth : compareText(a.dir, b.dir)));
  return blocks;
}

function packBlocks(blocks: Block[]): void {
  const widest = blocks.reduce((max, block) => Math.max(max, block.width), 0);
  const area = blocks.reduce(
    (sum, block) => sum + (block.width + DISTRICT_GAP) * (block.depth + DISTRICT_GAP),
    0,
  );
  const targetWidth = Math.max(widest, Math.sqrt(area));

  let cursorX = 0;
  let cursorZ = 0;
  let rowDepth = 0;
  for (const block of blocks) {
    if (cursorX > 0 && cursorX + block.width > targetWidth) {
      cursorX = 0;
      cursorZ += rowDepth + DISTRICT_GAP;
      rowDepth = 0;
    }
    block.left = cursorX;
    block.top = cursorZ;
    cursorX += block.width + DISTRICT_GAP;
    rowDepth = Math.max(rowDepth, block.depth);
  }
}

function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
