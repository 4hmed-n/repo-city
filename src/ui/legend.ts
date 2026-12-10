import type { LegendEntry } from '../core/cityView';

export type { LegendEntry };

function toCssColor(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function renderLegend(list: HTMLUListElement, entries: LegendEntry[]): void {
  list.replaceChildren(
    ...entries.map((entry) => {
      const item = document.createElement('li');
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.backgroundColor = toCssColor(entry.color);
      const label = document.createElement('span');
      label.textContent = entry.label;
      item.append(swatch, label);
      return item;
    }),
  );
}
