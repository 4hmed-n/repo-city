import type { DiffStatus } from '../types';

export const DIFF_COLORS: Record<DiffStatus, number> = {
  identical: 0x8a8f98,
  changed: 0xe69f00,
  unique: 0x56b4e9,
};

const FIXED_COLORS: Record<string, number> = {
  ts: 0x3178c6,
  tsx: 0x4dd0e1,
  js: 0xf7df1e,
  jsx: 0xffb74d,
  json: 0x9ccc65,
  md: 0xb0bec5,
  css: 0xab47bc,
  html: 0xff7043,
  py: 0x26a69a,
  rs: 0xbf5b17,
  go: 0x5c6bc0,
  java: 0xe53935,
  c: 0x546e7a,
  cpp: 0x3949ab,
  h: 0x8d6e63,
};

const PALETTE = [
  0xef5350, 0xffa726, 0xffd54f, 0x66bb6a, 0x26c6da, 0x42a5f5, 0x7e57c2, 0xec407a, 0x8d6e63,
  0x78909c,
];

export const NO_EXTENSION = '(none)';

/**
 * Lowercase text after the last dot of the file name.
 * Dotfiles such as `.gitignore` and names without a dot have no extension.
 */
export function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return NO_EXTENSION;
  const ext = name.slice(dot + 1).toLowerCase();
  return ext === '' ? NO_EXTENSION : ext;
}

export function colorForExtension(ext: string): number {
  const fixed = FIXED_COLORS[ext];
  if (fixed !== undefined) return fixed;
  return PALETTE[hash(ext) % PALETTE.length];
}

function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}
