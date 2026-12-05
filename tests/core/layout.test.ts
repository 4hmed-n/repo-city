import { describe, it, expect } from 'vitest';
import { layoutCity } from '../../src/core/layout';
import type { FileEntry } from '../../src/types';

describe('layoutCity', () => {
  describe('basic functionality', () => {
    it('handles empty file list', () => {
      const layout = layoutCity([]);
      expect(layout.buildings).toHaveLength(0);
      expect(layout.districts).toHaveLength(0);
      expect(layout.totalFiles).toBe(0);
    });

    it('handles single file', () => {
      const files: FileEntry[] = [
        { path: 'main.ts', size: 1024, sha: 'abc123' },
      ];
      const layout = layoutCity(files);
      
      expect(layout.buildings).toHaveLength(1);
      expect(layout.districts).toHaveLength(1);
      expect(layout.totalFiles).toBe(1);
      expect(layout.buildings[0].path).toBe('main.ts');
      expect(layout.buildings[0].ext).toBe('ts');
    });

    it('handles multiple files in root', () => {
      const files: FileEntry[] = [
        { path: 'a.ts', size: 100, sha: 'sha1' },
        { path: 'b.ts', size: 200, sha: 'sha2' },
        { path: 'c.ts', size: 300, sha: 'sha3' },
      ];
      const layout = layoutCity(files);
      
      expect(layout.buildings).toHaveLength(3);
      expect(layout.districts).toHaveLength(1);
      expect(layout.districts[0].dir).toBe('');
    });

    it('creates districts for directories', () => {
      const files: FileEntry[] = [
        { path: 'src/a.ts', size: 100, sha: 'sha1' },
        { path: 'src/b.ts', size: 200, sha: 'sha2' },
        { path: 'tests/c.ts', size: 300, sha: 'sha3' },
      ];
      const layout = layoutCity(files);
      
      expect(layout.buildings).toHaveLength(3);
      expect(layout.districts).toHaveLength(2);
      
      const dirs = layout.districts.map(d => d.dir).sort();
      expect(dirs).toEqual(['src', 'tests']);
    });

    it('handles dotfiles in root', () => {
      const files: FileEntry[] = [
        { path: '.gitignore', size: 50, sha: 'sha1' },
        { path: '.eslintrc', size: 100, sha: 'sha2' },
      ];
      const layout = layoutCity(files);
      
      expect(layout.buildings).toHaveLength(2);
      expect(layout.districts).toHaveLength(1);
      expect(layout.districts[0].dir).toBe('');
      expect(layout.buildings[0].ext).toBe('(none)');
      expect(layout.buildings[1].ext).toBe('(none)');
    });

    it('handles files in nested directories', () => {
      const files: FileEntry[] = [
        { path: 'src/core/main.ts', size: 1000, sha: 'sha1' },
        { path: 'src/utils/helper.ts', size: 500, sha: 'sha2' },
      ];
      const layout = layoutCity(files);
      
      expect(layout.buildings).toHaveLength(2);
      expect(layout.districts).toHaveLength(2);
      
      const dirs = layout.districts.map(d => d.dir).sort();
      expect(dirs).toEqual(['src/core', 'src/utils']);
    });
  });

  describe('5000 file cap', () => {
    it('keeps all files when under cap', () => {
      const files: FileEntry[] = Array.from({ length: 100 }, (_, i) => ({
        path: `file${i}.ts`,
        size: i * 100,
        sha: `sha${i}`,
      }));
      
      const layout = layoutCity(files);
      expect(layout.buildings).toHaveLength(100);
      expect(layout.totalFiles).toBe(100);
    });

    it('caps at 5000 files by default', () => {
      const files: FileEntry[] = Array.from({ length: 6000 }, (_, i) => ({
        path: `file${i}.ts`,
        size: i * 100,
        sha: `sha${i}`,
      }));
      
      const layout = layoutCity(files);
      expect(layout.buildings).toHaveLength(5000);
      expect(layout.totalFiles).toBe(6000);
    });

    it('keeps largest files when capping', () => {
      const files: FileEntry[] = [
        { path: 'small.ts', size: 10, sha: 'sha1' },
        { path: 'medium.ts', size: 100, sha: 'sha2' },
        { path: 'large.ts', size: 1000, sha: 'sha3' },
      ];
      
      const layout = layoutCity(files, 2);
      expect(layout.buildings).toHaveLength(2);
      expect(layout.totalFiles).toBe(3);
      
      const paths = layout.buildings.map(b => b.path).sort();
      expect(paths).toEqual(['large.ts', 'medium.ts']);
    });

    it('breaks ties by path ascending', () => {
      const files: FileEntry[] = [
        { path: 'z.ts', size: 100, sha: 'sha1' },
        { path: 'a.ts', size: 100, sha: 'sha2' },
        { path: 'm.ts', size: 100, sha: 'sha3' },
      ];
      
      const layout = layoutCity(files, 2);
      expect(layout.buildings).toHaveLength(2);
      
      const paths = layout.buildings.map(b => b.path).sort();
      expect(paths).toEqual(['a.ts', 'm.ts']);
    });

    it('respects custom maxBuildings parameter', () => {
      const files: FileEntry[] = Array.from({ length: 100 }, (_, i) => ({
        path: `file${i}.ts`,
        size: i * 100,
        sha: `sha${i}`,
      }));
      
      const layout = layoutCity(files, 50);
      expect(layout.buildings).toHaveLength(50);
      expect(layout.totalFiles).toBe(100);
    });
  });

  describe('Property 1: Every kept file has exactly one building', () => {
    it('one-to-one mapping for small set', () => {
      const files: FileEntry[] = [
        { path: 'a.ts', size: 100, sha: 'sha1' },
        { path: 'b.ts', size: 200, sha: 'sha2' },
        { path: 'c.ts', size: 300, sha: 'sha3' },
      ];
      
      const layout = layoutCity(files);
      const buildingPaths = new Set(layout.buildings.map(b => b.path));
      
      expect(layout.buildings).toHaveLength(files.length);
      expect(buildingPaths.size).toBe(files.length);
      
      for (const file of files) {
        expect(buildingPaths.has(file.path)).toBe(true);
      }
    });

    it('one-to-one mapping with multiple directories', () => {
      const files: FileEntry[] = [
        { path: 'src/a.ts', size: 100, sha: 'sha1' },
        { path: 'src/b.ts', size: 200, sha: 'sha2' },
        { path: 'tests/c.ts', size: 300, sha: 'sha3' },
        { path: 'tests/d.ts', size: 400, sha: 'sha4' },
      ];
      
      const layout = layoutCity(files);
      const buildingPaths = layout.buildings.map(b => b.path);
      
      expect(layout.buildings).toHaveLength(files.length);
      expect(new Set(buildingPaths).size).toBe(files.length);
      
      for (const file of files) {
        const count = buildingPaths.filter(p => p === file.path).length;
        expect(count).toBe(1);
      }
    });

    it('one-to-one mapping after capping', () => {
      const files: FileEntry[] = Array.from({ length: 100 }, (_, i) => ({
        path: `file${i}.ts`,
        size: i * 100,
        sha: `sha${i}`,
      }));
      
      const layout = layoutCity(files, 50);
      const buildingPaths = layout.buildings.map(b => b.path);
      
      expect(layout.buildings).toHaveLength(50);
      expect(new Set(buildingPaths).size).toBe(50);
      
      // Each building should have a unique path
      for (const path of buildingPaths) {
        const count = buildingPaths.filter(p => p === path).length;
        expect(count).toBe(1);
      }
    });
  });

  describe('Property 2: No two buildings overlap and no two districts overlap', () => {
    function checkBuildingsNoOverlap(buildings: Array<{ x: number; z: number }>) {
      for (let i = 0; i < buildings.length; i++) {
        for (let j = i + 1; j < buildings.length; j++) {
          const b1 = buildings[i];
          const b2 = buildings[j];
          
          // Buildings are 1x1 centered at x, z
          const halfSize = 1 / 2;
          const overlapX = Math.abs(b1.x - b2.x) < 2 * halfSize;
          const overlapZ = Math.abs(b1.z - b2.z) < 2 * halfSize;
          
          expect(overlapX && overlapZ).toBe(false);
        }
      }
    }

    function checkDistrictsNoOverlap(districts: Array<{ x: number; z: number; width: number; depth: number }>) {
      for (let i = 0; i < districts.length; i++) {
        for (let j = i + 1; j < districts.length; j++) {
          const d1 = districts[i];
          const d2 = districts[j];
          
          // Districts are width x depth rectangles centered at x, z
          const overlapX = Math.abs(d1.x - d2.x) < (d1.width + d2.width) / 2;
          const overlapZ = Math.abs(d1.z - d2.z) < (d1.depth + d2.depth) / 2;
          
          expect(overlapX && overlapZ).toBe(false);
        }
      }
    }

    it('no building overlap in simple case', () => {
      const files: FileEntry[] = [
        { path: 'a.ts', size: 100, sha: 'sha1' },
        { path: 'b.ts', size: 200, sha: 'sha2' },
        { path: 'c.ts', size: 300, sha: 'sha3' },
      ];
      
      const layout = layoutCity(files);
      checkBuildingsNoOverlap(layout.buildings);
    });

    it('no district overlap with multiple directories', () => {
      const files: FileEntry[] = [
        { path: 'src/a.ts', size: 100, sha: 'sha1' },
        { path: 'src/b.ts', size: 200, sha: 'sha2' },
        { path: 'tests/c.ts', size: 300, sha: 'sha3' },
        { path: 'docs/d.md', size: 400, sha: 'sha4' },
      ];
      
      const layout = layoutCity(files);
      checkDistrictsNoOverlap(layout.districts);
    });

    it('no overlap with many files', () => {
      const files: FileEntry[] = Array.from({ length: 100 }, (_, i) => ({
        path: `dir${Math.floor(i / 10)}/file${i}.ts`,
        size: i * 100,
        sha: `sha${i}`,
      }));
      
      const layout = layoutCity(files);
      checkBuildingsNoOverlap(layout.buildings);
      checkDistrictsNoOverlap(layout.districts);
    });
  });

  describe('Property 3: layoutCity gives equal output for shuffled input', () => {
    function shuffle<T>(array: T[]): T[] {
      const result = [...array];
      for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
      }
      return result;
    }

    function layoutsEqual(layout1: ReturnType<typeof layoutCity>, layout2: ReturnType<typeof layoutCity>): boolean {
      if (layout1.buildings.length !== layout2.buildings.length) return false;
      if (layout1.districts.length !== layout2.districts.length) return false;
      
      // Sort buildings by path for comparison
      const b1 = [...layout1.buildings].sort((a, b) => a.path < b.path ? -1 : 1);
      const b2 = [...layout2.buildings].sort((a, b) => a.path < b.path ? -1 : 1);
      
      for (let i = 0; i < b1.length; i++) {
        if (b1[i].path !== b2[i].path) return false;
        if (Math.abs(b1[i].x - b2[i].x) > 0.001) return false;
        if (Math.abs(b1[i].z - b2[i].z) > 0.001) return false;
        if (Math.abs(b1[i].height - b2[i].height) > 0.001) return false;
      }
      
      // Sort districts by dir for comparison
      const d1 = [...layout1.districts].sort((a, b) => a.dir < b.dir ? -1 : 1);
      const d2 = [...layout2.districts].sort((a, b) => a.dir < b.dir ? -1 : 1);
      
      for (let i = 0; i < d1.length; i++) {
        if (d1[i].dir !== d2[i].dir) return false;
        if (Math.abs(d1[i].x - d2[i].x) > 0.001) return false;
        if (Math.abs(d1[i].z - d2[i].z) > 0.001) return false;
        if (Math.abs(d1[i].width - d2[i].width) > 0.001) return false;
        if (Math.abs(d1[i].depth - d2[i].depth) > 0.001) return false;
      }
      
      return true;
    }

    it('same layout for shuffled input (simple case)', () => {
      const files: FileEntry[] = [
        { path: 'a.ts', size: 100, sha: 'sha1' },
        { path: 'b.ts', size: 200, sha: 'sha2' },
        { path: 'c.ts', size: 300, sha: 'sha3' },
      ];
      
      const layout1 = layoutCity(files);
      const layout2 = layoutCity(shuffle(files));
      
      expect(layoutsEqual(layout1, layout2)).toBe(true);
    });

    it('same layout for shuffled input (multiple directories)', () => {
      const files: FileEntry[] = [
        { path: 'src/a.ts', size: 100, sha: 'sha1' },
        { path: 'tests/b.ts', size: 200, sha: 'sha2' },
        { path: 'src/c.ts', size: 300, sha: 'sha3' },
        { path: 'docs/d.md', size: 400, sha: 'sha4' },
      ];
      
      const layout1 = layoutCity(files);
      const layout2 = layoutCity(shuffle(files));
      const layout3 = layoutCity(shuffle(files));
      
      expect(layoutsEqual(layout1, layout2)).toBe(true);
      expect(layoutsEqual(layout1, layout3)).toBe(true);
    });

    it('same layout for shuffled input (many files)', () => {
      const files: FileEntry[] = Array.from({ length: 50 }, (_, i) => ({
        path: `dir${Math.floor(i / 5)}/file${i}.ts`,
        size: (i * 73) % 1000, // pseudo-random sizes
        sha: `sha${i}`,
      }));
      
      const layout1 = layoutCity(files);
      const layout2 = layoutCity(shuffle(files));
      
      expect(layoutsEqual(layout1, layout2)).toBe(true);
    });
  });

  describe('Property 4: A bigger size never gives a shorter building', () => {
    it('larger files have taller or equal height', () => {
      const files: FileEntry[] = [
        { path: 'small.ts', size: 100, sha: 'sha1' },
        { path: 'medium.ts', size: 1000, sha: 'sha2' },
        { path: 'large.ts', size: 10000, sha: 'sha3' },
      ];
      
      const layout = layoutCity(files);
      const buildingMap = new Map(layout.buildings.map(b => [b.path, b]));
      
      const small = buildingMap.get('small.ts')!;
      const medium = buildingMap.get('medium.ts')!;
      const large = buildingMap.get('large.ts')!;
      
      expect(medium.height).toBeGreaterThanOrEqual(small.height);
      expect(large.height).toBeGreaterThanOrEqual(medium.height);
    });

    it('monotonic height for increasing sizes', () => {
      const files: FileEntry[] = Array.from({ length: 20 }, (_, i) => ({
        path: `file${i}.ts`,
        size: i * 500,
        sha: `sha${i}`,
      }));
      
      const layout = layoutCity(files);
      
      // Sort by size
      const sorted = [...layout.buildings].sort((a, b) => a.size - b.size);
      
      for (let i = 1; i < sorted.length; i++) {
        expect(sorted[i].height).toBeGreaterThanOrEqual(sorted[i - 1].height);
      }
    });

    it('equal sizes have equal heights', () => {
      const files: FileEntry[] = [
        { path: 'a.ts', size: 1024, sha: 'sha1' },
        { path: 'b.ts', size: 1024, sha: 'sha2' },
        { path: 'c.ts', size: 1024, sha: 'sha3' },
      ];
      
      const layout = layoutCity(files);
      const heights = layout.buildings.map(b => b.height);
      
      expect(heights[0]).toBe(heights[1]);
      expect(heights[1]).toBe(heights[2]);
    });
  });

  describe('building properties', () => {
    it('includes all required building fields', () => {
      const files: FileEntry[] = [
        { path: 'src/main.ts', size: 2048, sha: 'abc123def456' },
      ];
      
      const layout = layoutCity(files);
      const building = layout.buildings[0];
      
      expect(building.path).toBe('src/main.ts');
      expect(building.sha).toBe('abc123def456');
      expect(building.size).toBe(2048);
      expect(building.ext).toBe('ts');
      expect(typeof building.x).toBe('number');
      expect(typeof building.z).toBe('number');
      expect(typeof building.height).toBe('number');
      expect(building.height).toBeGreaterThan(0);
    });

    it('correctly extracts extensions', () => {
      const files: FileEntry[] = [
        { path: 'file.ts', size: 100, sha: 'sha1' },
        { path: 'file.py', size: 100, sha: 'sha2' },
        { path: '.gitignore', size: 100, sha: 'sha3' },
      ];
      
      const layout = layoutCity(files);
      const extMap = new Map(layout.buildings.map(b => [b.path, b.ext]));
      
      expect(extMap.get('file.ts')).toBe('ts');
      expect(extMap.get('file.py')).toBe('py');
      expect(extMap.get('.gitignore')).toBe('(none)');
    });
  });

  describe('district properties', () => {
    it('includes all required district fields', () => {
      const files: FileEntry[] = [
        { path: 'src/a.ts', size: 100, sha: 'sha1' },
        { path: 'src/b.ts', size: 200, sha: 'sha2' },
      ];
      
      const layout = layoutCity(files);
      const district = layout.districts[0];
      
      expect(district.dir).toBe('src');
      expect(typeof district.x).toBe('number');
      expect(typeof district.z).toBe('number');
      expect(typeof district.width).toBe('number');
      expect(typeof district.depth).toBe('number');
      expect(district.width).toBeGreaterThan(0);
      expect(district.depth).toBeGreaterThan(0);
    });

    it('district dimensions match file count', () => {
      const files: FileEntry[] = Array.from({ length: 9 }, (_, i) => ({
        path: `src/file${i}.ts`,
        size: 100,
        sha: `sha${i}`,
      }));
      
      const layout = layoutCity(files);
      const district = layout.districts[0];
      
      // 9 files should be arranged in a 3x3 grid
      expect(district.width).toBeCloseTo(3 * 1.4, 1);
      expect(district.depth).toBeCloseTo(3 * 1.4, 1);
    });
  });
});
