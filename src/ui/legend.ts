import { DIFF_COLORS } from '../core/colors';
import type { RepoStats } from '../types';
import { formatBytes } from '../core/stats';

export type ColorMode = 'type' | 'difference';

export interface LegendCallbacks {
  onModeChange: (mode: ColorMode) => void;
}

/**
 * Set up the legend panel with extension colors and color mode toggle.
 */
export function setupLegend(
  _legendElement: HTMLElement,
  modeToggleElement: HTMLElement,
  callbacks: LegendCallbacks
): void {
  // Set up mode toggle listeners
  const typeRadio = modeToggleElement.querySelector('input[value="type"]') as HTMLInputElement;
  const diffRadio = modeToggleElement.querySelector('input[value="difference"]') as HTMLInputElement;
  
  if (typeRadio && diffRadio) {
    typeRadio.addEventListener('change', () => {
      if (typeRadio.checked) {
        callbacks.onModeChange('type');
      }
    });
    
    diffRadio.addEventListener('change', () => {
      if (diffRadio.checked) {
        callbacks.onModeChange('difference');
      }
    });
  }
}

/**
 * Update legend visibility and content based on comparison mode.
 */
export function updateLegend(
  legendElement: HTMLElement,
  modeToggleElement: HTMLElement,
  mode: ColorMode,
  hasSecondRepo: boolean
): void {
  // Show/hide mode toggle based on whether we have two repos
  if (hasSecondRepo) {
    modeToggleElement.style.display = 'block';
  } else {
    modeToggleElement.style.display = 'none';
  }
  
  // Update legend content based on mode
  if (mode === 'difference' && hasSecondRepo) {
    legendElement.innerHTML = '';
    legendElement.style.display = 'block';
    
    const title = document.createElement('div');
    title.textContent = 'Diff Status:';
    title.style.fontWeight = '600';
    title.style.marginBottom = '0.5rem';
    legendElement.appendChild(title);
    
    const statuses: Array<{ label: string; color: number }> = [
      { label: 'Identical', color: DIFF_COLORS.identical },
      { label: 'Changed', color: DIFF_COLORS.changed },
      { label: 'Unique', color: DIFF_COLORS.unique },
    ];
    
    for (const status of statuses) {
      const item = document.createElement('div');
      item.style.display = 'flex';
      item.style.alignItems = 'center';
      item.style.gap = '0.5rem';
      item.style.marginBottom = '0.25rem';
      
      const colorBox = document.createElement('div');
      colorBox.style.width = '16px';
      colorBox.style.height = '16px';
      colorBox.style.backgroundColor = `#${status.color.toString(16).padStart(6, '0')}`;
      colorBox.style.border = '1px solid #ccc';
      colorBox.style.borderRadius = '2px';
      
      const label = document.createElement('span');
      label.textContent = status.label;
      label.style.fontSize = '0.85rem';
      
      item.appendChild(colorBox);
      item.appendChild(label);
      legendElement.appendChild(item);
    }
  } else {
    // Type mode or single repo - hide legend for now (could show extension colors)
    legendElement.style.display = 'none';
  }
}

/**
 * Update stats panel with repository statistics.
 */
export function updateStats(
  statsElement: HTMLElement,
  statsA: RepoStats | null,
  statsB: RepoStats | null,
  nameA: string | null,
  nameB: string | null
): void {
  if (!statsA && !statsB) {
    statsElement.style.display = 'none';
    return;
  }
  
  statsElement.innerHTML = '';
  statsElement.style.display = 'block';
  
  const renderRepoStats = (stats: RepoStats, name: string) => {
    const container = document.createElement('div');
    container.style.marginBottom = '1rem';
    
    const title = document.createElement('div');
    title.textContent = name;
    title.style.fontWeight = '600';
    title.style.marginBottom = '0.5rem';
    container.appendChild(title);
    
    const fileCount = document.createElement('div');
    fileCount.textContent = `Files: ${stats.fileCount}`;
    fileCount.style.fontSize = '0.85rem';
    container.appendChild(fileCount);
    
    const totalSize = document.createElement('div');
    totalSize.textContent = `Size: ${formatBytes(stats.totalBytes)}`;
    totalSize.style.fontSize = '0.85rem';
    container.appendChild(totalSize);
    
    if (stats.topExtensions.length > 0) {
      const extTitle = document.createElement('div');
      extTitle.textContent = 'Top extensions:';
      extTitle.style.fontSize = '0.85rem';
      extTitle.style.marginTop = '0.25rem';
      container.appendChild(extTitle);
      
      for (const { ext, count } of stats.topExtensions) {
        const extItem = document.createElement('div');
        extItem.textContent = `  ${ext}: ${count}`;
        extItem.style.fontSize = '0.8rem';
        extItem.style.marginLeft = '0.5rem';
        container.appendChild(extItem);
      }
    }
    
    return container;
  };
  
  if (statsA && nameA) {
    statsElement.appendChild(renderRepoStats(statsA, nameA));
  }
  
  if (statsB && nameB) {
    statsElement.appendChild(renderRepoStats(statsB, nameB));
  }
}
