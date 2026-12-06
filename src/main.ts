import './style.css';
import { SceneManager } from './scene/scene';
import { layoutCity } from './core/layout';
import { setupForm, setFormEnabled } from './ui/form';
import { setupTooltip } from './ui/tooltip';
import { setupLegend, updateLegend, updateStats, type ColorMode } from './ui/legend';
import { messageFor } from './ui/status';
import { parseUrlState, updateUrlState } from './ui/urlState';
import { readCache, writeCache } from './data/cache';
import { fetchSnapshot } from './data/github';
import { diffStatuses } from './core/compare';
import { computeStats, formatBytes } from './core/stats';
import type { RepoRef, RepoSnapshot, Result, LoadError, CityLayout, RepoStats } from './types';

// Check WebGL availability
function checkWebGL(): boolean {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  return gl !== null;
}

// Get required DOM elements
function getElements() {
  const canvas = document.getElementById('canvas') as HTMLCanvasElement;
  const form = document.getElementById('repo-form') as HTMLFormElement;
  const inputA = document.getElementById('repo-input-a') as HTMLInputElement;
  const inputB = document.getElementById('repo-input-b') as HTMLInputElement;
  const button = document.getElementById('submit-button') as HTMLButtonElement;
  const resetButton = document.getElementById('reset-button') as HTMLButtonElement;
  const viewModeToggle = document.getElementById('view-mode-toggle') as HTMLButtonElement;
  const status = document.getElementById('status') as HTMLDivElement;
  const info = document.getElementById('info') as HTMLDivElement;
  const modeToggle = document.getElementById('mode-toggle') as HTMLDivElement;
  const legend = document.getElementById('legend') as HTMLDivElement;
  const statsPanel = document.getElementById('stats-panel') as HTMLDivElement;
  const repoSummary = document.getElementById('repo-summary') as HTMLDivElement;
  const fpsCounter = document.getElementById('fps-counter') as HTMLDivElement;
  
  if (!canvas || !form || !inputA || !inputB || !button || !resetButton || !viewModeToggle || !status || !info || !modeToggle || !legend || !statsPanel || !repoSummary || !fpsCounter) {
    throw new Error('Required DOM elements not found');
  }
  
  return { canvas, form, inputA, inputB, button, resetButton, viewModeToggle, status, info, modeToggle, legend, statsPanel, repoSummary, fpsCounter };
}

// Update status message
function setStatus(statusEl: HTMLDivElement, message: string, type: 'loading' | 'error' | 'warning' | 'success') {
  statusEl.textContent = message;
  statusEl.className = type;
}

// Clear status message
function clearStatus(statusEl: HTMLDivElement) {
  statusEl.textContent = '';
  statusEl.className = '';
}

// Update repository summary for accessibility
function updateRepoSummary(
  summaryEl: HTMLDivElement,
  loadedA: LoadedRepo | null,
  loadedB: LoadedRepo | null
): void {
  if (!loadedA && !loadedB) {
    summaryEl.style.display = 'none';
    return;
  }
  
  summaryEl.style.display = 'block';
  summaryEl.innerHTML = '';
  
  const title = document.createElement('div');
  title.textContent = 'Repository Summary:';
  title.style.fontWeight = '600';
  title.style.marginBottom = '0.5rem';
  summaryEl.appendChild(title);
  
  if (loadedA) {
    const summaryA = document.createElement('p');
    summaryA.textContent = `${loadedA.snapshot.fullName}: ${loadedA.stats.fileCount} files, total size ${formatBytes(loadedA.stats.totalBytes)}`;
    summaryA.style.marginBottom = loadedB ? '0.25rem' : '0';
    summaryEl.appendChild(summaryA);
  }
  
  if (loadedB) {
    const summaryB = document.createElement('p');
    summaryB.textContent = `${loadedB.snapshot.fullName}: ${loadedB.stats.fileCount} files, total size ${formatBytes(loadedB.stats.totalBytes)}`;
    summaryB.style.marginBottom = '0';
    summaryEl.appendChild(summaryB);
  }
}

// Load a single repository snapshot
async function loadSnapshot(ref: RepoRef): Promise<Result<RepoSnapshot, LoadError>> {
  // Step 1: Check cache
  const cached = readCache(ref);
  if (cached) {
    return { ok: true, value: cached };
  }
  
  // Step 2: Fetch from GitHub
  const result = await fetchSnapshot(ref);
  
  if (result.ok) {
    // Step 3: Write to cache
    writeCache(ref, result.value);
  }
  
  return result;
}

interface LoadedRepo {
  ref: RepoRef;
  snapshot: RepoSnapshot;
  layout: CityLayout;
  stats: RepoStats;
}

// Load and render repositories
async function loadRepositories(
  refA: RepoRef | null,
  refB: RepoRef | null,
  sceneManager: SceneManager,
  statusEl: HTMLDivElement,
  formEl: HTMLFormElement,
  buttonEl: HTMLButtonElement,
  modeToggleEl: HTMLDivElement,
  legendEl: HTMLDivElement,
  statsPanelEl: HTMLDivElement,
  repoSummaryEl: HTMLDivElement,
  currentColorMode: ColorMode
): Promise<void> {
  // Disable form
  setFormEnabled(formEl, buttonEl, false);
  setStatus(statusEl, 'Loading...', 'loading');
  
  try {
    // Load both repos in parallel
    const results = await Promise.all([
      refA ? loadSnapshot(refA) : Promise.resolve(null),
      refB ? loadSnapshot(refB) : Promise.resolve(null),
    ]);
    
    const resultA = results[0];
    const resultB = results[1];
    
    // Check if at least one succeeded
    const hasA = resultA && resultA.ok;
    const hasB = resultB && resultB.ok;
    
    if (!hasA && !hasB) {
      // Both failed
      const errors: string[] = [];
      if (resultA && !resultA.ok) {
        errors.push(`A: ${messageFor(resultA.error)}`);
      }
      if (resultB && !resultB.ok) {
        errors.push(`B: ${messageFor(resultB.error)}`);
      }
      setStatus(statusEl, errors.join('; '), 'error');
      setFormEnabled(formEl, buttonEl, true);
      return;
    }
    
    // Prepare loaded repos
    const loadedA: LoadedRepo | null = hasA && resultA.ok ? {
      ref: refA!,
      snapshot: resultA.value,
      layout: layoutCity(resultA.value.files),
      stats: computeStats(resultA.value.files),
    } : null;
    
    const loadedB: LoadedRepo | null = hasB && resultB.ok ? {
      ref: refB!,
      snapshot: resultB.value,
      layout: layoutCity(resultB.value.files),
      stats: computeStats(resultB.value.files),
    } : null;
    
    // Update URL state
    updateUrlState({
      repoA: loadedA?.ref || null,
      repoB: loadedB?.ref || null,
    });
    
    // Compute diff if we have two repos
    let diffA = undefined;
    let diffB = undefined;
    
    if (loadedA && loadedB) {
      const diff = diffStatuses(loadedA.snapshot.files, loadedB.snapshot.files);
      diffA = currentColorMode === 'difference' ? diff.a : undefined;
      diffB = currentColorMode === 'difference' ? diff.b : undefined;
    }
    
    // Render cities
    if (loadedA && loadedB) {
      sceneManager.renderCities(
        loadedA.layout,
        loadedA.snapshot.fullName,
        loadedB.layout,
        loadedB.snapshot.fullName,
        diffA,
        diffB
      );
    } else if (loadedA) {
      sceneManager.renderCity(loadedA.layout, loadedA.snapshot.fullName);
    } else if (loadedB) {
      sceneManager.renderCity(loadedB.layout, loadedB.snapshot.fullName);
    }
    
    // Update UI
    const hasSecondRepo = !!(loadedA && loadedB);
    updateLegend(legendEl, modeToggleEl, currentColorMode, hasSecondRepo);
    updateStats(
      statsPanelEl,
      loadedA?.stats || null,
      loadedB?.stats || null,
      loadedA?.snapshot.fullName || null,
      loadedB?.snapshot.fullName || null
    );
    updateRepoSummary(repoSummaryEl, loadedA, loadedB);
    
    // Show view mode toggle button
    const viewModeToggle = document.getElementById('view-mode-toggle') as HTMLButtonElement;
    if (viewModeToggle) {
      viewModeToggle.style.display = 'block';
    }
    
    // Show success message with warnings if needed
    const messages: string[] = [];
    const warnings: string[] = [];
    
    if (loadedA) {
      messages.push(loadedA.snapshot.fullName);
      if (loadedA.snapshot.truncated) {
        warnings.push('A: tree truncated');
      }
      if (loadedA.layout.totalFiles > 5000) {
        warnings.push(`A: showing 5000 of ${loadedA.layout.totalFiles} files`);
      }
    }
    
    if (loadedB) {
      messages.push(loadedB.snapshot.fullName);
      if (loadedB.snapshot.truncated) {
        warnings.push('B: tree truncated');
      }
      if (loadedB.layout.totalFiles > 5000) {
        warnings.push(`B: showing 5000 of ${loadedB.layout.totalFiles} files`);
      }
    }
    
    // Report errors for failed repos
    if (resultA && !resultA.ok) {
      warnings.push(`A: ${messageFor(resultA.error)}`);
    }
    if (resultB && !resultB.ok) {
      warnings.push(`B: ${messageFor(resultB.error)}`);
    }
    
    let statusMessage = `Loaded ${messages.join(', ')}`;
    let statusType: 'success' | 'warning' = 'success';
    
    if (warnings.length > 0) {
      statusMessage += ` — ${warnings.join('; ')}`;
      statusType = 'warning';
    }
    
    setStatus(statusEl, statusMessage, statusType);
    
  } catch (err) {
    console.warn('Unexpected error loading repositories:', err);
    setStatus(statusEl, 'An unexpected error occurred', 'error');
  } finally {
    setFormEnabled(formEl, buttonEl, true);
  }
}

function init(): void {
  // Check WebGL support
  if (!checkWebGL()) {
    const webglMissing = document.getElementById('webgl-missing');
    if (webglMissing) {
      webglMissing.style.display = 'block';
    }
    return;
  }
  
  // Get DOM elements
  const { canvas, form, inputA, inputB, button, resetButton, viewModeToggle, status, info, modeToggle, legend, statsPanel, repoSummary, fpsCounter } = getElements();
  
  // Check for debug mode
  const urlParams = new URLSearchParams(window.location.search);
  const debugMode = urlParams.get('debug') === '1';
  
  // Create scene manager
  const sceneManager = new SceneManager(canvas, debugMode ? fpsCounter : null);
  
  // Set up tooltip using tooltip module
  const updateTooltip = setupTooltip(info);
  sceneManager.setOnHover(updateTooltip);
  
  // Track current color mode
  let currentColorMode: ColorMode = 'type';
  
  // Set up legend and mode toggle
  setupLegend(legend, modeToggle, {
    onModeChange: (mode) => {
      currentColorMode = mode;
      sceneManager.updateColorMode(mode === 'difference');
      updateLegend(legend, modeToggle, mode, sceneManager.hasTwoCities());
    },
  });
  
  // Set up reset button
  resetButton.addEventListener('click', () => {
    sceneManager.frameAll();
  });
  
  // Set up view mode toggle button
  viewModeToggle.addEventListener('click', () => {
    const currentMode = sceneManager.getCurrentMode();
    if (currentMode === 'aerial') {
      sceneManager.switchToStreetView();
      viewModeToggle.textContent = 'Aerial View';
      viewModeToggle.setAttribute('aria-label', 'Switch to aerial view');
    } else {
      sceneManager.switchToAerialView();
      viewModeToggle.textContent = 'Street View';
      viewModeToggle.setAttribute('aria-label', 'Switch to street view');
    }
  });
  
  // Set up form submission
  setupForm(form, inputA, inputB, (refA, refB) => {
    loadRepositories(refA, refB, sceneManager, status, form, button, modeToggle, legend, statsPanel, repoSummary, currentColorMode);
  });
  
  // Check URL parameters and auto-load
  const urlState = parseUrlState();
  if (urlState.repoA || urlState.repoB) {
    // Populate inputs
    if (urlState.repoA) {
      inputA.value = `${urlState.repoA.owner}/${urlState.repoA.repo}`;
    }
    if (urlState.repoB) {
      inputB.value = `${urlState.repoB.owner}/${urlState.repoB.repo}`;
    }
    // Auto-load
    loadRepositories(urlState.repoA, urlState.repoB, sceneManager, status, form, button, modeToggle, legend, statsPanel, repoSummary, currentColorMode);
  } else {
    // Initial state
    clearStatus(status);
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
