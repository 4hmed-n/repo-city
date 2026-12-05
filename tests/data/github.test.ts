import { describe, it, expect } from 'vitest';
import { fetchSnapshot } from '../../src/data/github.js';
import type { RepoRef } from '../../src/types.js';

const testRef: RepoRef = { owner: 'test-owner', repo: 'test-repo' };

describe('fetchSnapshot', () => {
  // Success case
  it('fetches a valid snapshot successfully', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/main')) {
        return new Response(JSON.stringify({
          tree: [
            { type: 'blob', path: 'file1.ts', size: 100, sha: 'abc123' },
            { type: 'blob', path: 'file2.js', size: 200, sha: 'def456' },
            { type: 'tree', path: 'dir', sha: 'tree1' } // should be filtered out
          ],
          truncated: false
        }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const now = () => 1234567890000;
    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch, now);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.fullName).toBe('test-owner/test-repo');
      expect(result.value.files).toHaveLength(2);
      expect(result.value.files[0]).toEqual({ path: 'file1.ts', size: 100, sha: 'abc123' });
      expect(result.value.files[1]).toEqual({ path: 'file2.js', size: 200, sha: 'def456' });
      expect(result.value.truncated).toBe(false);
      expect(result.value.fetchedAt).toBe(1234567890000);
    }
  });

  // Truncated case
  it('marks snapshot as truncated when GitHub returns truncated flag', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/main')) {
        return new Response(JSON.stringify({
          tree: [
            { type: 'blob', path: 'file1.ts', size: 100, sha: 'abc123' }
          ],
          truncated: true
        }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.truncated).toBe(true);
    }
  });

  // Error table row 1: fetch throws
  it('returns network error when fetch throws', async () => {
    const mockFetch = async () => {
      throw new Error('Network failure');
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('network');
    }
  });

  // Error table row 2: 404
  it('returns not_found error when repository returns 404', async () => {
    const mockFetch = async () => {
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('not_found');
    }
  });

  // Error table row 3: 429
  it('returns rate_limit error when receiving 429 status', async () => {
    const mockFetch = async () => {
      return new Response('', { 
        status: 429,
        headers: new Headers({ 'x-ratelimit-reset': '1700000000' })
      });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('rate_limit');
      if (result.error.kind === 'rate_limit') {
        expect(result.error.resetAt).toBe(1700000000000);
      }
    }
  });

  // Error table row 3: 403 with x-ratelimit-remaining: 0
  it('returns rate_limit error when receiving 403 with x-ratelimit-remaining: 0', async () => {
    const mockFetch = async () => {
      return new Response('', { 
        status: 403,
        headers: new Headers({ 
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': '1700000000'
        })
      });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('rate_limit');
      if (result.error.kind === 'rate_limit') {
        expect(result.error.resetAt).toBe(1700000000000);
      }
    }
  });

  // Error table row 3: 403 with retry-after header
  it('returns rate_limit error when receiving 403 with retry-after header', async () => {
    const now = () => 1234567890000;
    const mockFetch = async () => {
      return new Response('', { 
        status: 403,
        headers: new Headers({ 'retry-after': '3600' })
      });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch, now);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('rate_limit');
      if (result.error.kind === 'rate_limit') {
        expect(result.error.resetAt).toBe(1234567890000 + 3600000);
      }
    }
  });

  // Error table row 3: rate limit with no reset information
  it('returns rate_limit error with null resetAt when headers missing', async () => {
    const mockFetch = async () => {
      return new Response('', { 
        status: 429,
        headers: new Headers()
      });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('rate_limit');
      if (result.error.kind === 'rate_limit') {
        expect(result.error.resetAt).toBe(null);
      }
    }
  });

  // Error table row 3: retry-after takes precedence over x-ratelimit-reset
  it('prefers retry-after over x-ratelimit-reset when both present', async () => {
    const now = () => 1000000000000;
    const mockFetch = async () => {
      return new Response('', { 
        status: 429,
        headers: new Headers({ 
          'retry-after': '60',
          'x-ratelimit-reset': '9999999999'
        })
      });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch, now);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('rate_limit');
      if (result.error.kind === 'rate_limit') {
        expect(result.error.resetAt).toBe(1000000000000 + 60000);
      }
    }
  });

  // Error table row 4: 409 on tree request
  it('returns empty error when tree request returns 409', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/main')) {
        return new Response('', { status: 409 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('empty');
    }
  });

  // Error table row 5: other non-2xx
  it('returns http error for other non-2xx status codes', async () => {
    const mockFetch = async () => {
      return new Response('', { status: 500 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('http');
      if (result.error.kind === 'http') {
        expect(result.error.status).toBe(500);
      }
    }
  });

  it('returns http error for 401 status', async () => {
    const mockFetch = async () => {
      return new Response('', { status: 401 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('http');
      if (result.error.kind === 'http') {
        expect(result.error.status).toBe(401);
      }
    }
  });

  // Error table row 6: invalid JSON on repo request
  it('returns network error when repo response has invalid JSON', async () => {
    const mockFetch = async () => {
      return new Response('not json', { status: 200 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('network');
    }
  });

  // Error table row 6: invalid JSON on tree request
  it('returns network error when tree response has invalid JSON', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/main')) {
        return new Response('not json', { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('network');
    }
  });

  // Error table row 6: missing expected shape (no full_name)
  it('returns network error when repo response missing full_name', async () => {
    const mockFetch = async () => {
      return new Response(JSON.stringify({
        default_branch: 'main'
      }), { status: 200 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('network');
    }
  });

  // Error table row 6: missing expected shape (no default_branch)
  it('returns network error when repo response missing default_branch', async () => {
    const mockFetch = async () => {
      return new Response(JSON.stringify({
        full_name: 'test-owner/test-repo'
      }), { status: 200 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('network');
    }
  });

  // Error table row 6: missing expected shape (tree not array)
  it('returns network error when tree response has non-array tree', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/main')) {
        return new Response(JSON.stringify({
          tree: 'not an array',
          truncated: false
        }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('network');
    }
  });

  // Error table row 7: zero files
  it('returns empty error when tree has zero blob files', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/main')) {
        return new Response(JSON.stringify({
          tree: [
            { type: 'tree', path: 'dir1', sha: 'tree1' },
            { type: 'commit', path: 'submodule', sha: 'commit1' }
          ],
          truncated: false
        }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('empty');
    }
  });

  it('returns empty error when tree array is empty', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/main')) {
        return new Response(JSON.stringify({
          tree: [],
          truncated: false
        }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('empty');
    }
  });

  // Additional edge cases
  it('defaults file size to 0 when size is missing', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/main')) {
        return new Response(JSON.stringify({
          tree: [
            { type: 'blob', path: 'file1.ts', sha: 'abc123' } // no size
          ],
          truncated: false
        }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.files[0].size).toBe(0);
    }
  });

  it('URL-encodes branch name with special characters', async () => {
    let treeUrl = '';
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'feature/my-branch'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/')) {
        treeUrl = url;
        return new Response(JSON.stringify({
          tree: [
            { type: 'blob', path: 'file1.ts', size: 100, sha: 'abc123' }
          ],
          truncated: false
        }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(true);
    expect(treeUrl).toContain('feature%2Fmy-branch');
  });

  it('uses full_name from GitHub response for tree request', async () => {
    let treeUrl = '';
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo')) {
        return new Response(JSON.stringify({
          full_name: 'actual-owner/actual-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/')) {
        treeUrl = url;
        return new Response(JSON.stringify({
          tree: [
            { type: 'blob', path: 'file1.ts', size: 100, sha: 'abc123' }
          ],
          truncated: false
        }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(true);
    expect(treeUrl).toContain('actual-owner/actual-repo');
    if (result.ok) {
      expect(result.value.fullName).toBe('actual-owner/actual-repo');
    }
  });

  it('filters out entries missing required fields', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('/repos/test-owner/test-repo') && !url.includes('/git/trees')) {
        return new Response(JSON.stringify({
          full_name: 'test-owner/test-repo',
          default_branch: 'main'
        }), { status: 200 });
      }
      if (url.includes('/git/trees/main')) {
        return new Response(JSON.stringify({
          tree: [
            { type: 'blob', path: 'file1.ts', size: 100, sha: 'abc123' },
            { type: 'blob', path: 'file2.ts', size: 200 }, // missing sha
            { type: 'blob', size: 300, sha: 'def456' }, // missing path
            { type: 'blob', path: 'file3.ts', size: 400, sha: 'ghi789' }
          ],
          truncated: false
        }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const result = await fetchSnapshot(testRef, mockFetch as typeof fetch);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.files).toHaveLength(2);
      expect(result.value.files[0].path).toBe('file1.ts');
      expect(result.value.files[1].path).toBe('file3.ts');
    }
  });
});
