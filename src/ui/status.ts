import type { LoadError } from '../types';

/**
 * Convert a LoadError to a user-friendly message.
 */
export function messageFor(error: LoadError): string {
  switch (error.kind) {
    case 'not_found':
      return 'Repository not found or is not public';
    
    case 'rate_limit': {
      if (error.resetAt !== null) {
        const resetDate = new Date(error.resetAt);
        const timeStr = resetDate.toLocaleTimeString();
        return `Rate limit exceeded. Try again after ${timeStr}`;
      }
      return 'Rate limit exceeded. Try again later';
    }
    
    case 'empty':
      return 'Repository has no files';
    
    case 'network':
      return 'Network error. Check your connection and try again';
    
    case 'http':
      return `GitHub API error (HTTP ${error.status})`;
  }
}
