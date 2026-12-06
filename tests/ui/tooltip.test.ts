import { describe, it, expect } from 'vitest';
import { setupTooltip } from '../../src/ui/tooltip';

describe('tooltip', () => {
  it('returns a function that updates element textContent', () => {
    // Mock element with textContent
    const element = { textContent: '' };
    const updateTooltip = setupTooltip(element as HTMLElement);

    // Call returned function
    updateTooltip('src/main.ts', 5120);

    // Should format with formatBytes
    expect(element.textContent).toBe('src/main.ts (5.0 KB)');
  });

  it('clears textContent when path is null', () => {
    const element = { textContent: 'previous content' };
    const updateTooltip = setupTooltip(element as HTMLElement);

    updateTooltip(null, 0);

    expect(element.textContent).toBe('');
  });

  it('formats small files in bytes', () => {
    const element = { textContent: '' };
    const updateTooltip = setupTooltip(element as HTMLElement);

    updateTooltip('small.txt', 500);

    expect(element.textContent).toBe('small.txt (500 B)');
  });

  it('formats medium files in KB', () => {
    const element = { textContent: '' };
    const updateTooltip = setupTooltip(element as HTMLElement);

    updateTooltip('medium.txt', 1024 * 100);

    expect(element.textContent).toBe('medium.txt (100.0 KB)');
  });

  it('formats large files in MB', () => {
    const element = { textContent: '' };
    const updateTooltip = setupTooltip(element as HTMLElement);

    updateTooltip('large.txt', 1024 * 1024 * 5);

    expect(element.textContent).toBe('large.txt (5.0 MB)');
  });
});
