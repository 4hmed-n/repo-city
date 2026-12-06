import { formatBytes } from '../core/stats';

export function setupTooltip(element: HTMLElement): (path: string | null, size: number) => void {
  return (path: string | null, size: number) => {
    if (path) {
      const sizeStr = formatBytes(size);
      element.textContent = `${path} (${sizeStr})`;
    } else {
      element.textContent = '';
    }
  };
}
