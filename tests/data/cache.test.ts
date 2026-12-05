import { describe, it, expect } from 'vitest';
import { readCache, writeCache } from '../../src/data/cache';
import type { RepoRef, RepoSnapshot } from '../../src/types';

describe('cache', () => {
  const ref: RepoRef = { owner: 'Owner', repo: 'Repo' };
  const snapshot: RepoSnapshot = {
    fullName: 'Owner/Repo',
    files: [
      { path: 'a.ts', size: 100, sha: 'abc123' },
      { path: 'b.js', size: 200, sha: 'def456' }
    ],
    truncated: false,
    fetchedAt: 1000000
  };

  describe('readCache', () => {
    it('returns null when key does not exist', () => {
      const storage = new Map<string, string>();
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns cached snapshot when fresh', () => {
      const storage = new Map<string, string>();
      storage.set('repo-city:v1:owner/repo', JSON.stringify(snapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage, () => 1000000 + 1000);
      expect(result).toEqual(snapshot);
    });

    it('returns null when expired', () => {
      const storage = new Map<string, string>();
      storage.set('repo-city:v1:owner/repo', JSON.stringify(snapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage, () => 1000000 + 3600001);
      expect(result).toBe(null);
    });

    it('returns null when JSON is corrupt', () => {
      const storage = new Map<string, string>();
      storage.set('repo-city:v1:owner/repo', 'not valid json{');
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - missing fullName', () => {
      const storage = new Map<string, string>();
      const badSnapshot: Partial<RepoSnapshot> = { ...snapshot };
      delete badSnapshot.fullName;
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - fullName is not string', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { ...snapshot, fullName: 123 };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - missing truncated', () => {
      const storage = new Map<string, string>();
      const badSnapshot: Partial<RepoSnapshot> = { ...snapshot };
      delete badSnapshot.truncated;
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - truncated is not boolean', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { ...snapshot, truncated: 'yes' };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - missing fetchedAt', () => {
      const storage = new Map<string, string>();
      const badSnapshot: Partial<RepoSnapshot> = { ...snapshot };
      delete badSnapshot.fetchedAt;
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - fetchedAt is not number', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { ...snapshot, fetchedAt: '1000000' };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - files is not array', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { ...snapshot, files: 'not an array' };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - file missing path', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { 
        ...snapshot, 
        files: [{ size: 100, sha: 'abc' }] 
      };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - file path is not string', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { 
        ...snapshot, 
        files: [{ path: 123, size: 100, sha: 'abc' }] 
      };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - file missing size', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { 
        ...snapshot, 
        files: [{ path: 'a.ts', sha: 'abc' }] 
      };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - file size is not number', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { 
        ...snapshot, 
        files: [{ path: 'a.ts', size: '100', sha: 'abc' }] 
      };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - file missing sha', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { 
        ...snapshot, 
        files: [{ path: 'a.ts', size: 100 }] 
      };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when shape is wrong - file sha is not string', () => {
      const storage = new Map<string, string>();
      const badSnapshot = { 
        ...snapshot, 
        files: [{ path: 'a.ts', size: 100, sha: 123 }] 
      };
      storage.set('repo-city:v1:owner/repo', JSON.stringify(badSnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when storage throws on getItem', () => {
      const mockStorage: Storage = {
        getItem: () => { throw new Error('Storage error'); },
        setItem: () => {},
        removeItem: () => {},
        clear: () => {},
        key: () => null,
        length: 0
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('lowercases the key', () => {
      const storage = new Map<string, string>();
      storage.set('repo-city:v1:uppercase/mixed', JSON.stringify(snapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const refMixed = { owner: 'UPPERCASE', repo: 'MiXeD' };
      const result = readCache(refMixed, mockStorage, () => 1000000 + 1000);
      expect(result).toEqual(snapshot);
    });

    it('returns null when value is null', () => {
      const storage = new Map<string, string>();
      storage.set('repo-city:v1:owner/repo', JSON.stringify(null));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('returns null when value is a primitive', () => {
      const storage = new Map<string, string>();
      storage.set('repo-city:v1:owner/repo', JSON.stringify(42));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage);
      expect(result).toBe(null);
    });

    it('handles empty files array', () => {
      const emptySnapshot: RepoSnapshot = {
        fullName: 'Owner/Repo',
        files: [],
        truncated: false,
        fetchedAt: 1000000
      };
      
      const storage = new Map<string, string>();
      storage.set('repo-city:v1:owner/repo', JSON.stringify(emptySnapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage, () => 1000000 + 1000);
      expect(result).toEqual(emptySnapshot);
    });

    it('returns cached data at exact TTL boundary', () => {
      const storage = new Map<string, string>();
      storage.set('repo-city:v1:owner/repo', JSON.stringify(snapshot));
      
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const result = readCache(ref, mockStorage, () => 1000000 + 3600000);
      expect(result).toEqual(snapshot);
    });
  });

  describe('writeCache', () => {
    it('writes snapshot to storage', () => {
      const storage = new Map<string, string>();
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      writeCache(ref, snapshot, mockStorage);
      
      const stored = storage.get('repo-city:v1:owner/repo');
      expect(stored).toBeTruthy();
      expect(JSON.parse(stored!)).toEqual(snapshot);
    });

    it('lowercases the key', () => {
      const storage = new Map<string, string>();
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      const refMixed = { owner: 'UPPERCASE', repo: 'MiXeD' };
      writeCache(refMixed, snapshot, mockStorage);
      
      const stored = storage.get('repo-city:v1:uppercase/mixed');
      expect(stored).toBeTruthy();
      expect(JSON.parse(stored!)).toEqual(snapshot);
    });

    it('does not throw when storage throws on setItem', () => {
      const mockStorage: Storage = {
        getItem: () => null,
        setItem: () => { throw new Error('Storage full'); },
        removeItem: () => {},
        clear: () => {},
        key: () => null,
        length: 0
      };
      
      expect(() => writeCache(ref, snapshot, mockStorage)).not.toThrow();
    });

    it('does not throw when storage is unavailable', () => {
      const mockStorage: Storage = {
        getItem: () => { throw new Error('Storage unavailable'); },
        setItem: () => { throw new Error('Storage unavailable'); },
        removeItem: () => {},
        clear: () => {},
        key: () => null,
        length: 0
      };
      
      expect(() => writeCache(ref, snapshot, mockStorage)).not.toThrow();
    });

    it('round-trips data correctly', () => {
      const storage = new Map<string, string>();
      const mockStorage: Storage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => { storage.set(key, value); },
        removeItem: (key) => { storage.delete(key); },
        clear: () => { storage.clear(); },
        key: () => null,
        length: storage.size
      };
      
      writeCache(ref, snapshot, mockStorage);
      const result = readCache(ref, mockStorage, () => 1000000 + 1000);
      
      expect(result).toEqual(snapshot);
    });
  });
});
