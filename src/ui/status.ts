import type { StatusKind } from '../core/cityView';
import type { LoadError } from '../types';

export type { StatusKind };

/** The single place where a load failure becomes words for the visitor. */
export function messageFor(error: LoadError): string {
  switch (error.kind) {
    case 'not_found':
      return 'That repository was not found, or it is not public.';
    case 'rate_limit':
      return error.resetAt === null
        ? 'GitHub rate limit reached. Try again later.'
        : `GitHub rate limit reached. It resets at ${new Date(error.resetAt).toLocaleTimeString()}.`;
    case 'empty':
      return 'That repository has no files.';
    case 'network':
      return 'The request failed. Check your connection and try again.';
    case 'http':
      return `GitHub returned an error (HTTP ${error.status}). Try again.`;
  }
}

export function showStatus(element: HTMLElement, text: string, kind: StatusKind = 'info'): void {
  element.textContent = text;
  element.dataset.kind = kind;
}
