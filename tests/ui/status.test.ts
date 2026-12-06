import { describe, it, expect } from 'vitest';
import { messageFor } from '../../src/ui/status';
import type { LoadError } from '../../src/types';

describe('messageFor', () => {
  it('returns message for not_found error', () => {
    const error: LoadError = { kind: 'not_found' };
    expect(messageFor(error)).toBe('Repository not found or is not public');
  });

  it('returns message for rate_limit error with resetAt', () => {
    // 2024-01-15 14:30:00
    const resetAt = new Date('2024-01-15T14:30:00').getTime();
    const error: LoadError = { kind: 'rate_limit', resetAt };
    const message = messageFor(error);
    
    expect(message).toContain('Rate limit exceeded');
    expect(message).toContain('Try again after');
  });

  it('returns message for rate_limit error without resetAt', () => {
    const error: LoadError = { kind: 'rate_limit', resetAt: null };
    expect(messageFor(error)).toBe('Rate limit exceeded. Try again later');
  });

  it('returns message for empty error', () => {
    const error: LoadError = { kind: 'empty' };
    expect(messageFor(error)).toBe('Repository has no files');
  });

  it('returns message for network error', () => {
    const error: LoadError = { kind: 'network' };
    expect(messageFor(error)).toBe('Network error. Check your connection and try again');
  });

  it('returns message for http error with status 500', () => {
    const error: LoadError = { kind: 'http', status: 500 };
    expect(messageFor(error)).toBe('GitHub API error (HTTP 500)');
  });

  it('returns message for http error with status 503', () => {
    const error: LoadError = { kind: 'http', status: 503 };
    expect(messageFor(error)).toBe('GitHub API error (HTTP 503)');
  });

  it('returns message for http error with status 400', () => {
    const error: LoadError = { kind: 'http', status: 400 };
    expect(messageFor(error)).toBe('GitHub API error (HTTP 400)');
  });
});
