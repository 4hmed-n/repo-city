import type { DiffStatus } from '../types';

/**
 * Extract file extension from path.
 * Returns lowercase extension without the dot, or '(none)' if:
 * - No dot in the filename
 * - Only dot is at the start (e.g., .gitignore)
 */
export function extensionOf(path: string): string {
  // Get the filename (last segment after /)
  const lastSlash = path.lastIndexOf('/');
  const filename = lastSlash >= 0 ? path.slice(lastSlash + 1) : path;
  
  // Find the last dot
  const lastDot = filename.lastIndexOf('.');
  
  // No dot, or dot is first character
  if (lastDot <= 0) {
    return '(none)';
  }
  
  // Return lowercase extension after the dot
  return filename.slice(lastDot + 1).toLowerCase();
}

/**
 * Map extension to color.
 * Fixed colors for known extensions, hash-based palette for others.
 */
export function colorForExtension(ext: string): number {
  const knownColors: Record<string, number> = {
    'ts': 0x3178c6,
    'tsx': 0x3178c6,
    'js': 0xf7df1e,
    'jsx': 0xf7df1e,
    'json': 0x292929,
    'md': 0x083fa1,
    'css': 0x1572b6,
    'html': 0xe34c26,
    'py': 0x3776ab,
    'rs': 0xdea584,
    'go': 0x00add8,
    'java': 0xb07219,
    'c': 0x555555,
    'cpp': 0xf34b7d,
    'h': 0x555555,
  };
  
  if (ext in knownColors) {
    return knownColors[ext];
  }
  
  // Hash into a 10-color palette
  const palette = [
    0x9b59b6, // purple
    0x1abc9c, // turquoise
    0xe67e22, // orange
    0xe74c3c, // red
    0x2ecc71, // green
    0x3498db, // blue
    0xf39c12, // yellow
    0x34495e, // dark blue-grey
    0x95a5a6, // grey
    0xd35400, // dark orange
  ];
  
  // Simple hash function
  let hash = 0;
  for (let i = 0; i < ext.length; i++) {
    hash = ((hash << 5) - hash) + ext.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  return palette[Math.abs(hash) % palette.length];
}

/**
 * Colors for diff status visualization.
 */
export const DIFF_COLORS: Record<DiffStatus, number> = {
  identical: 0x8a8f98,
  changed: 0xe69f00,
  unique: 0x56b4e9,
};
