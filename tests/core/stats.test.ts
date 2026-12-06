import { describe, test, expect } from 'vitest';
import { computeStats, formatBytes } from '../../src/core/stats';
import type { FileEntry } from '../../src/types';

describe('computeStats', () => {
  test('empty file list', () => {
    const result = computeStats([]);
    
    expect(result.fileCount).toBe(0);
    expect(result.totalBytes).toBe(0);
    expect(result.topExtensions).toEqual([]);
  });

  test('single file', () => {
    const files: FileEntry[] = [
      { path: 'file.ts', size: 100, sha: 'sha1' },
    ];

    const result = computeStats(files);

    expect(result.fileCount).toBe(1);
    expect(result.totalBytes).toBe(100);
    expect(result.topExtensions).toEqual([
      { ext: 'ts', count: 1 },
    ]);
  });

  test('multiple files, same extension', () => {
    const files: FileEntry[] = [
      { path: 'a.ts', size: 100, sha: 's1' },
      { path: 'b.ts', size: 200, sha: 's2' },
      { path: 'c.ts', size: 300, sha: 's3' },
    ];

    const result = computeStats(files);

    expect(result.fileCount).toBe(3);
    expect(result.totalBytes).toBe(600);
    expect(result.topExtensions).toEqual([
      { ext: 'ts', count: 3 },
    ]);
  });

  test('multiple extensions, sorted by count desc', () => {
    const files: FileEntry[] = [
      { path: 'a.ts', size: 100, sha: 's1' },
      { path: 'b.ts', size: 100, sha: 's2' },
      { path: 'c.ts', size: 100, sha: 's3' },
      { path: 'd.js', size: 100, sha: 's4' },
      { path: 'e.js', size: 100, sha: 's5' },
      { path: 'f.md', size: 100, sha: 's6' },
    ];

    const result = computeStats(files);

    expect(result.fileCount).toBe(6);
    expect(result.totalBytes).toBe(600);
    expect(result.topExtensions).toEqual([
      { ext: 'ts', count: 3 },
      { ext: 'js', count: 2 },
      { ext: 'md', count: 1 },
    ]);
  });

  test('top 5 extensions only', () => {
    const files: FileEntry[] = [
      { path: 'a.ext1', size: 1, sha: 's1' },
      { path: 'b.ext1', size: 1, sha: 's2' },
      { path: 'c.ext1', size: 1, sha: 's3' },
      { path: 'd.ext1', size: 1, sha: 's4' },
      { path: 'e.ext1', size: 1, sha: 's5' },
      { path: 'f.ext1', size: 1, sha: 's6' },
      { path: 'g.ext1', size: 1, sha: 's7' },
      { path: 'h.ext2', size: 1, sha: 's8' },
      { path: 'i.ext2', size: 1, sha: 's9' },
      { path: 'j.ext2', size: 1, sha: 's10' },
      { path: 'k.ext2', size: 1, sha: 's11' },
      { path: 'l.ext2', size: 1, sha: 's12' },
      { path: 'm.ext2', size: 1, sha: 's13' },
      { path: 'n.ext3', size: 1, sha: 's14' },
      { path: 'o.ext3', size: 1, sha: 's15' },
      { path: 'p.ext3', size: 1, sha: 's16' },
      { path: 'q.ext3', size: 1, sha: 's17' },
      { path: 'r.ext3', size: 1, sha: 's18' },
      { path: 's.ext4', size: 1, sha: 's19' },
      { path: 't.ext4', size: 1, sha: 's20' },
      { path: 'u.ext4', size: 1, sha: 's21' },
      { path: 'v.ext4', size: 1, sha: 's22' },
      { path: 'w.ext5', size: 1, sha: 's23' },
      { path: 'x.ext5', size: 1, sha: 's24' },
      { path: 'y.ext5', size: 1, sha: 's25' },
      { path: 'z.ext6', size: 1, sha: 's26' },
      { path: 'aa.ext6', size: 1, sha: 's27' },
      { path: 'bb.ext7', size: 1, sha: 's28' },
    ];

    const result = computeStats(files);

    // Should return top 5 extensions only
    expect(result.topExtensions.length).toBe(5);
    expect(result.topExtensions).toEqual([
      { ext: 'ext1', count: 7 },
      { ext: 'ext2', count: 6 },
      { ext: 'ext3', count: 5 },
      { ext: 'ext4', count: 4 },
      { ext: 'ext5', count: 3 },
    ]);
  });

  test('ties in top extensions - sorted by extension name ascending', () => {
    const files: FileEntry[] = [
      { path: 'a.ts', size: 1, sha: 's1' },
      { path: 'b.ts', size: 1, sha: 's2' },
      { path: 'c.js', size: 1, sha: 's3' },
      { path: 'd.js', size: 1, sha: 's4' },
      { path: 'e.py', size: 1, sha: 's5' },
      { path: 'f.py', size: 1, sha: 's6' },
    ];

    const result = computeStats(files);

    // All have count 2, so sorted by ext asc: js < py < ts
    expect(result.topExtensions).toEqual([
      { ext: 'js', count: 2 },
      { ext: 'py', count: 2 },
      { ext: 'ts', count: 2 },
    ]);
  });

  test('ties within top 5 boundary', () => {
    const files: FileEntry[] = [
      { path: 'a.ext1', size: 1, sha: 's1' },
      { path: 'b.ext1', size: 1, sha: 's2' },
      { path: 'c.ext1', size: 1, sha: 's3' },
      { path: 'd.ext2', size: 1, sha: 's4' },
      { path: 'e.ext2', size: 1, sha: 's5' },
      { path: 'f.ext3', size: 1, sha: 's6' },
      { path: 'g.ext4', size: 1, sha: 's7' },
      { path: 'h.ext5', size: 1, sha: 's8' },
      { path: 'i.ext6', size: 1, sha: 's9' },
      { path: 'j.ext7', size: 1, sha: 's10' },
    ];

    const result = computeStats(files);

    // Top 1: ext1 (3)
    // Top 2: ext2 (2)
    // Remaining all have 1, pick 3 alphabetically: ext3, ext4, ext5
    expect(result.topExtensions).toEqual([
      { ext: 'ext1', count: 3 },
      { ext: 'ext2', count: 2 },
      { ext: 'ext3', count: 1 },
      { ext: 'ext4', count: 1 },
      { ext: 'ext5', count: 1 },
    ]);
  });

  test('files without extensions use (none)', () => {
    const files: FileEntry[] = [
      { path: 'Makefile', size: 100, sha: 's1' },
      { path: 'README', size: 200, sha: 's2' },
      { path: 'LICENSE', size: 300, sha: 's3' },
    ];

    const result = computeStats(files);

    expect(result.topExtensions).toEqual([
      { ext: '(none)', count: 3 },
    ]);
  });

  test('dotfiles use (none)', () => {
    const files: FileEntry[] = [
      { path: '.gitignore', size: 50, sha: 's1' },
      { path: '.eslintrc', size: 100, sha: 's2' },
    ];

    const result = computeStats(files);

    expect(result.topExtensions).toEqual([
      { ext: '(none)', count: 2 },
    ]);
  });

  test('mixed extensions including (none)', () => {
    const files: FileEntry[] = [
      { path: 'file.ts', size: 100, sha: 's1' },
      { path: 'file.js', size: 100, sha: 's2' },
      { path: 'Makefile', size: 100, sha: 's3' },
      { path: '.gitignore', size: 100, sha: 's4' },
    ];

    const result = computeStats(files);

    // All have count 1, sorted alphabetically: (none) < js < ts
    expect(result.topExtensions).toEqual([
      { ext: '(none)', count: 2 },
      { ext: 'js', count: 1 },
      { ext: 'ts', count: 1 },
    ]);
  });

  test('total bytes calculation', () => {
    const files: FileEntry[] = [
      { path: 'a.ts', size: 123, sha: 's1' },
      { path: 'b.ts', size: 456, sha: 's2' },
      { path: 'c.ts', size: 789, sha: 's3' },
    ];

    const result = computeStats(files);

    expect(result.totalBytes).toBe(1368);
  });

  test('zero-size files', () => {
    const files: FileEntry[] = [
      { path: 'empty.txt', size: 0, sha: 's1' },
      { path: 'also-empty.txt', size: 0, sha: 's2' },
    ];

    const result = computeStats(files);

    expect(result.fileCount).toBe(2);
    expect(result.totalBytes).toBe(0);
    expect(result.topExtensions).toEqual([
      { ext: 'txt', count: 2 },
    ]);
  });
});

describe('formatBytes', () => {
  test('bytes below 1024', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1)).toBe('1 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1023)).toBe('1023 B');
  });

  test('kilobytes', () => {
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(10240)).toBe('10.0 KB');
    expect(formatBytes(102400)).toBe('100.0 KB');
    expect(formatBytes(1048575)).toBe('1024.0 KB');
  });

  test('megabytes', () => {
    expect(formatBytes(1048576)).toBe('1.0 MB');
    expect(formatBytes(1572864)).toBe('1.5 MB');
    expect(formatBytes(10485760)).toBe('10.0 MB');
    expect(formatBytes(104857600)).toBe('100.0 MB');
    expect(formatBytes(1073741823)).toBe('1024.0 MB');
  });

  test('gigabytes', () => {
    expect(formatBytes(1073741824)).toBe('1.0 GB');
    expect(formatBytes(1610612736)).toBe('1.5 GB');
    expect(formatBytes(10737418240)).toBe('10.0 GB');
    expect(formatBytes(107374182400)).toBe('100.0 GB');
  });

  test('boundary cases', () => {
    // Exactly at boundaries
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatBytes(1024 * 1024 * 1024)).toBe('1.0 GB');
  });

  test('one decimal place for KB and above', () => {
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1587)).toBe('1.5 KB'); // 1.5498... rounded to 1.5
    expect(formatBytes(1638)).toBe('1.6 KB'); // 1.5996... rounded to 1.6
  });

  test('no decimal place for bytes', () => {
    expect(formatBytes(500)).toBe('500 B');
    expect(formatBytes(999)).toBe('999 B');
  });

  test('fractional results', () => {
    // 1.5 KB = 1536 bytes
    expect(formatBytes(1536)).toBe('1.5 KB');
    
    // 2.7 MB
    const mb27 = Math.floor(2.7 * 1024 * 1024);
    expect(formatBytes(mb27)).toBe('2.7 MB');
    
    // 3.14 GB
    const gb314 = Math.floor(3.14 * 1024 * 1024 * 1024);
    expect(formatBytes(gb314)).toBe('3.1 GB'); // 3.139... rounded to 3.1
  });

  test('large values stay in GB', () => {
    // 5000 GB should still be formatted as GB, not TB
    const gb5000 = 5000 * 1024 * 1024 * 1024;
    expect(formatBytes(gb5000)).toBe('5000.0 GB');
  });

  test('rounding behavior', () => {
    // Test that toFixed(1) rounds correctly
    expect(formatBytes(1536)).toBe('1.5 KB'); // exactly 1.5
    expect(formatBytes(1587)).toBe('1.5 KB'); // 1.5498... -> 1.5
    expect(formatBytes(1638)).toBe('1.6 KB'); // 1.5996... -> 1.6
    expect(formatBytes(1689)).toBe('1.6 KB'); // 1.6494... -> 1.6
    expect(formatBytes(1740)).toBe('1.7 KB'); // 1.6992... -> 1.7
  });
});
