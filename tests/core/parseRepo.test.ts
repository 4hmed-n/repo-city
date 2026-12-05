import { describe, it, expect } from 'vitest';
import { parseRepoInput } from '../../src/core/parseRepo';

describe('parseRepoInput', () => {
  describe('valid inputs', () => {
    it('accepts owner/repo format', () => {
      expect(parseRepoInput('octocat/Hello-World')).toEqual({
        owner: 'octocat',
        repo: 'Hello-World'
      });
    });

    it('accepts names with numbers', () => {
      expect(parseRepoInput('user123/repo456')).toEqual({
        owner: 'user123',
        repo: 'repo456'
      });
    });

    it('accepts repo with dots and underscores', () => {
      expect(parseRepoInput('owner/my_repo.name')).toEqual({
        owner: 'owner',
        repo: 'my_repo.name'
      });
    });

    it('accepts owner with hyphens', () => {
      expect(parseRepoInput('my-org/repo')).toEqual({
        owner: 'my-org',
        repo: 'repo'
      });
    });

    it('accepts repo with hyphens', () => {
      expect(parseRepoInput('owner/my-repo')).toEqual({
        owner: 'owner',
        repo: 'my-repo'
      });
    });

    it('accepts 39-character owner names', () => {
      const longOwner = 'a' + '1'.repeat(38); // 39 chars
      expect(parseRepoInput(`${longOwner}/repo`)).toEqual({
        owner: longOwner,
        repo: 'repo'
      });
    });

    it('accepts 100-character repo names', () => {
      const longRepo = 'a'.repeat(100);
      expect(parseRepoInput(`owner/${longRepo}`)).toEqual({
        owner: 'owner',
        repo: longRepo
      });
    });
  });

  describe('GitHub URLs', () => {
    it('accepts https://github.com/owner/repo', () => {
      expect(parseRepoInput('https://github.com/octocat/Hello-World')).toEqual({
        owner: 'octocat',
        repo: 'Hello-World'
      });
    });

    it('accepts URL with trailing path segments', () => {
      expect(parseRepoInput('https://github.com/owner/repo/issues')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });

    it('accepts URL with deeper paths', () => {
      expect(parseRepoInput('https://github.com/owner/repo/tree/main/src')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });
  });

  describe('.git suffix', () => {
    it('strips trailing .git from owner/repo format', () => {
      expect(parseRepoInput('owner/repo.git')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });

    it('strips trailing .git from URL', () => {
      expect(parseRepoInput('https://github.com/owner/repo.git')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });

    it('does not strip .git from middle of name', () => {
      expect(parseRepoInput('owner/my.git.repo')).toEqual({
        owner: 'owner',
        repo: 'my.git.repo'
      });
    });
  });

  describe('trailing slash', () => {
    it('strips trailing slash from repo', () => {
      expect(parseRepoInput('owner/repo/')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });

    it('strips trailing slash from URL', () => {
      expect(parseRepoInput('https://github.com/owner/repo/')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });

    it('strips both .git and trailing slash', () => {
      expect(parseRepoInput('owner/repo.git/')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });
  });

  describe('whitespace', () => {
    it('trims leading whitespace', () => {
      expect(parseRepoInput('  owner/repo')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });

    it('trims trailing whitespace', () => {
      expect(parseRepoInput('owner/repo  ')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });

    it('trims whitespace on both sides', () => {
      expect(parseRepoInput('  owner/repo  ')).toEqual({
        owner: 'owner',
        repo: 'repo'
      });
    });

    it('rejects input with spaces in the middle', () => {
      expect(parseRepoInput('owner /repo')).toBeNull();
      expect(parseRepoInput('owner/ repo')).toBeNull();
      expect(parseRepoInput('owner / repo')).toBeNull();
    });
  });

  describe('other hosts', () => {
    it('rejects gitlab.com URLs', () => {
      expect(parseRepoInput('https://gitlab.com/owner/repo')).toBeNull();
    });

    it('rejects bitbucket.org URLs', () => {
      expect(parseRepoInput('https://bitbucket.org/owner/repo')).toBeNull();
    });

    it('rejects http://github.com URLs', () => {
      expect(parseRepoInput('http://github.com/owner/repo')).toBeNull();
    });

    it('rejects other https URLs', () => {
      expect(parseRepoInput('https://example.com/owner/repo')).toBeNull();
    });
  });

  describe('path segments', () => {
    it('rejects a/b/c format (3 segments)', () => {
      expect(parseRepoInput('a/b/c')).toBeNull();
    });

    it('rejects single segment without slash', () => {
      expect(parseRepoInput('repo')).toBeNull();
    });

    it('rejects empty segments', () => {
      expect(parseRepoInput('/repo')).toBeNull();
      expect(parseRepoInput('owner/')).toBeNull();
    });

    it('rejects four segments', () => {
      expect(parseRepoInput('a/b/c/d')).toBeNull();
    });
  });

  describe('special names', () => {
    it('rejects . as repo name', () => {
      expect(parseRepoInput('owner/.')).toBeNull();
    });

    it('rejects .. as repo name', () => {
      expect(parseRepoInput('owner/..')).toBeNull();
    });

    it('accepts repo names starting with dot', () => {
      expect(parseRepoInput('owner/.gitignore')).toEqual({
        owner: 'owner',
        repo: '.gitignore'
      });
    });

    it('accepts repo names ending with dot', () => {
      expect(parseRepoInput('owner/repo.')).toEqual({
        owner: 'owner',
        repo: 'repo.'
      });
    });
  });

  describe('empty and invalid', () => {
    it('rejects empty string', () => {
      expect(parseRepoInput('')).toBeNull();
    });

    it('rejects whitespace-only string', () => {
      expect(parseRepoInput('   ')).toBeNull();
    });

    it('rejects just a slash', () => {
      expect(parseRepoInput('/')).toBeNull();
    });
  });

  describe('owner validation', () => {
    it('rejects owner starting with hyphen', () => {
      expect(parseRepoInput('-owner/repo')).toBeNull();
    });

    it('rejects owner with invalid characters', () => {
      expect(parseRepoInput('owner@/repo')).toBeNull();
      expect(parseRepoInput('owner$/repo')).toBeNull();
      expect(parseRepoInput('owner./repo')).toBeNull();
    });

    it('rejects owner longer than 39 characters', () => {
      const tooLong = 'a'.repeat(40);
      expect(parseRepoInput(`${tooLong}/repo`)).toBeNull();
    });

    it('rejects empty owner', () => {
      expect(parseRepoInput('/repo')).toBeNull();
    });
  });

  describe('repo validation', () => {
    it('rejects repo with invalid characters', () => {
      expect(parseRepoInput('owner/repo@')).toBeNull();
      expect(parseRepoInput('owner/repo$')).toBeNull();
      expect(parseRepoInput('owner/repo!')).toBeNull();
    });

    it('rejects repo longer than 100 characters', () => {
      const tooLong = 'a'.repeat(101);
      expect(parseRepoInput(`owner/${tooLong}`)).toBeNull();
    });

    it('rejects empty repo after stripping', () => {
      expect(parseRepoInput('owner/.git')).toBeNull();
    });
  });

  describe('URL edge cases', () => {
    it('rejects URL with only owner', () => {
      expect(parseRepoInput('https://github.com/owner')).toBeNull();
    });

    it('rejects URL with no path', () => {
      expect(parseRepoInput('https://github.com/')).toBeNull();
    });

    it('rejects URL with empty segments', () => {
      expect(parseRepoInput('https://github.com//repo')).toBeNull();
    });
  });
});
