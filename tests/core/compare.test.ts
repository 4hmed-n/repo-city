import { describe, test, expect } from 'vitest';
import { diffStatuses } from '../../src/core/compare';
import type { FileEntry } from '../../src/types';

describe('diffStatuses', () => {
  test('Property 5: diffStatuses(a, a) marks every file identical', () => {
    // **Validates: Requirements 6.3**
    const files: FileEntry[] = [
      { path: 'src/main.ts', size: 100, sha: 'abc123' },
      { path: 'src/utils.ts', size: 200, sha: 'def456' },
      { path: 'README.md', size: 50, sha: 'ghi789' },
    ];

    const result = diffStatuses(files, files);

    // Every file in both maps should be marked 'identical'
    expect(result.a.size).toBe(3);
    expect(result.b.size).toBe(3);
    
    for (const file of files) {
      expect(result.a.get(file.path)).toBe('identical');
      expect(result.b.get(file.path)).toBe('identical');
    }
  });

  test('empty lists', () => {
    const result = diffStatuses([], []);
    
    expect(result.a.size).toBe(0);
    expect(result.b.size).toBe(0);
  });

  test('one empty list', () => {
    const files: FileEntry[] = [
      { path: 'file.ts', size: 100, sha: 'abc' },
    ];

    const result1 = diffStatuses(files, []);
    expect(result1.a.get('file.ts')).toBe('unique');
    expect(result1.b.size).toBe(0);

    const result2 = diffStatuses([], files);
    expect(result2.a.size).toBe(0);
    expect(result2.b.get('file.ts')).toBe('unique');
  });

  test('all identical files', () => {
    const a: FileEntry[] = [
      { path: 'a.ts', size: 10, sha: 'sha1' },
      { path: 'b.ts', size: 20, sha: 'sha2' },
    ];
    const b: FileEntry[] = [
      { path: 'a.ts', size: 10, sha: 'sha1' },
      { path: 'b.ts', size: 20, sha: 'sha2' },
    ];

    const result = diffStatuses(a, b);

    expect(result.a.get('a.ts')).toBe('identical');
    expect(result.a.get('b.ts')).toBe('identical');
    expect(result.b.get('a.ts')).toBe('identical');
    expect(result.b.get('b.ts')).toBe('identical');
  });

  test('changed files - same path, different SHA', () => {
    const a: FileEntry[] = [
      { path: 'src/main.ts', size: 100, sha: 'old_sha' },
    ];
    const b: FileEntry[] = [
      { path: 'src/main.ts', size: 150, sha: 'new_sha' },
    ];

    const result = diffStatuses(a, b);

    expect(result.a.get('src/main.ts')).toBe('changed');
    expect(result.b.get('src/main.ts')).toBe('changed');
  });

  test('unique files - path only in one list', () => {
    const a: FileEntry[] = [
      { path: 'only_in_a.ts', size: 100, sha: 'sha1' },
    ];
    const b: FileEntry[] = [
      { path: 'only_in_b.ts', size: 200, sha: 'sha2' },
    ];

    const result = diffStatuses(a, b);

    expect(result.a.get('only_in_a.ts')).toBe('unique');
    expect(result.b.get('only_in_b.ts')).toBe('unique');
    expect(result.a.has('only_in_b.ts')).toBe(false);
    expect(result.b.has('only_in_a.ts')).toBe(false);
  });

  test('mixed statuses', () => {
    const a: FileEntry[] = [
      { path: 'identical.ts', size: 100, sha: 'same' },
      { path: 'changed.ts', size: 200, sha: 'old' },
      { path: 'only_a.ts', size: 300, sha: 'unique_a' },
    ];
    const b: FileEntry[] = [
      { path: 'identical.ts', size: 100, sha: 'same' },
      { path: 'changed.ts', size: 250, sha: 'new' },
      { path: 'only_b.ts', size: 400, sha: 'unique_b' },
    ];

    const result = diffStatuses(a, b);

    // Check a's statuses
    expect(result.a.get('identical.ts')).toBe('identical');
    expect(result.a.get('changed.ts')).toBe('changed');
    expect(result.a.get('only_a.ts')).toBe('unique');
    expect(result.a.has('only_b.ts')).toBe(false);

    // Check b's statuses
    expect(result.b.get('identical.ts')).toBe('identical');
    expect(result.b.get('changed.ts')).toBe('changed');
    expect(result.b.get('only_b.ts')).toBe('unique');
    expect(result.b.has('only_a.ts')).toBe(false);
  });

  test('order independence', () => {
    const a: FileEntry[] = [
      { path: 'z.ts', size: 1, sha: 's1' },
      { path: 'a.ts', size: 2, sha: 's2' },
      { path: 'm.ts', size: 3, sha: 's3' },
    ];
    const b: FileEntry[] = [
      { path: 'm.ts', size: 3, sha: 's3' },
      { path: 'z.ts', size: 1, sha: 's1' },
      { path: 'a.ts', size: 2, sha: 's2' },
    ];

    const result = diffStatuses(a, b);

    expect(result.a.get('a.ts')).toBe('identical');
    expect(result.a.get('m.ts')).toBe('identical');
    expect(result.a.get('z.ts')).toBe('identical');
    expect(result.b.get('a.ts')).toBe('identical');
    expect(result.b.get('m.ts')).toBe('identical');
    expect(result.b.get('z.ts')).toBe('identical');
  });

  test('same path appears twice in input (keeps last)', () => {
    // Edge case: if the same path appears twice, Map will keep the last value
    const a: FileEntry[] = [
      { path: 'dup.ts', size: 1, sha: 'first' },
      { path: 'dup.ts', size: 2, sha: 'second' },
    ];
    const b: FileEntry[] = [
      { path: 'dup.ts', size: 3, sha: 'second' },
    ];

    const result = diffStatuses(a, b);

    // Last occurrence in a has 'second' sha, which matches b
    expect(result.a.get('dup.ts')).toBe('identical');
    expect(result.b.get('dup.ts')).toBe('identical');
  });

  test('size does not affect diff status', () => {
    const a: FileEntry[] = [
      { path: 'file.ts', size: 100, sha: 'same_sha' },
    ];
    const b: FileEntry[] = [
      { path: 'file.ts', size: 999, sha: 'same_sha' },
    ];

    const result = diffStatuses(a, b);

    // Different sizes but same SHA = identical
    expect(result.a.get('file.ts')).toBe('identical');
    expect(result.b.get('file.ts')).toBe('identical');
  });

  test('large file lists maintain O(n) performance', () => {
    // Create two large lists with mostly identical files
    const size = 10000;
    const a: FileEntry[] = [];
    const b: FileEntry[] = [];

    for (let i = 0; i < size; i++) {
      a.push({ path: `file${i}.ts`, size: i, sha: `sha${i}` });
      b.push({ path: `file${i}.ts`, size: i, sha: `sha${i}` });
    }

    // Add some changed and unique files
    a.push({ path: 'changed.ts', size: 1, sha: 'old' });
    b.push({ path: 'changed.ts', size: 1, sha: 'new' });
    a.push({ path: 'unique_a.ts', size: 1, sha: 'ua' });
    b.push({ path: 'unique_b.ts', size: 1, sha: 'ub' });

    const start = performance.now();
    const result = diffStatuses(a, b);
    const duration = performance.now() - start;

    // Should complete quickly (sub-200ms for 10k files on modern hardware)
    expect(duration).toBeLessThan(200);

    // Verify correctness
    expect(result.a.size).toBe(size + 2);
    expect(result.b.size).toBe(size + 2);
    expect(result.a.get('changed.ts')).toBe('changed');
    expect(result.a.get('unique_a.ts')).toBe('unique');
    expect(result.b.get('unique_b.ts')).toBe('unique');
  });

  test('special characters in paths', () => {
    const a: FileEntry[] = [
      { path: 'src/file with spaces.ts', size: 1, sha: 's1' },
      { path: 'src/file-with-dashes.ts', size: 2, sha: 's2' },
      { path: 'src/file_with_underscores.ts', size: 3, sha: 's3' },
      { path: 'src/file.multiple.dots.ts', size: 4, sha: 's4' },
    ];
    const b: FileEntry[] = [...a];

    const result = diffStatuses(a, b);

    for (const file of a) {
      expect(result.a.get(file.path)).toBe('identical');
      expect(result.b.get(file.path)).toBe('identical');
    }
  });
});
