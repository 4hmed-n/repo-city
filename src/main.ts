import './style.css';
import { SceneManager } from './scene/scene';
import { layoutCity } from './core/layout';
import { setupForm, setFormEnabled } from './ui/form';
import { setupTooltip } from './ui/tooltip';
import { messageFor } from './ui/status';
import { readCache, writeCache } from './data/cache';
import { fetchSnapshot } from './data/github';
import type { RepoRef, RepoSnapshot } from './types';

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
  const input = document.getElementById('repo-input') as HTMLInputElement;
  const button = document.getElementById('submit-button') as HTMLButtonElement;
  const resetButton = document.getElementById('reset-button') as HTMLButtonElement;
  const status = document.getElementById('status') as HTMLDivElement;
  const info = document.getElementById('info') as HTMLDivElement;
  
  if (!canvas || !form || !input || !button || !resetButton || !status || !info) {
    throw new Error('Required DOM elements not found');
  }
  
  return { canvas, form, input, button, resetButton, status, info };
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

// Load and render a repository
async function loadRepository(
  ref: RepoRef,
  sceneManager: SceneManager,
  statusEl: HTMLDivElement,
  formEl: HTMLFormElement,
  buttonEl: HTMLButtonElement
): Promise<void> {
  // Disable form
  setFormEnabled(formEl, buttonEl, false);
  setStatus(statusEl, 'Loading...', 'loading');
  
  try {
    // Step 1: Check cache
    const cached = readCache(ref);
    let snapshot: RepoSnapshot;
    
    if (cached) {
      console.log('Using cached snapshot');
      snapshot = cached;
    } else {
      // Step 2: Fetch from GitHub
      const result = await fetchSnapshot(ref);
      
      if (!result.ok) {
        // Show error
        const errorMsg = messageFor(result.error);
        setStatus(statusEl, errorMsg, 'error');
        setFormEnabled(formEl, buttonEl, true);
        return;
      }
      
      snapshot = result.value;
      
      // Step 3: Write to cache
      writeCache(ref, snapshot);
    }
    
    // Step 4: Layout
    const layout = layoutCity(snapshot.files);
    
    // Step 5: Render
    sceneManager.renderCity(layout);
    
    // Show success message with warnings if needed
    let message = `Loaded ${snapshot.fullName}`;
    let statusType: 'success' | 'warning' = 'success';
    
    const warnings: string[] = [];
    if (snapshot.truncated) {
      warnings.push('Tree truncated by GitHub');
    }
    if (layout.totalFiles > 5000) {
      warnings.push(`Showing 5000 of ${layout.totalFiles} files`);
    }
    
    if (warnings.length > 0) {
      message += ` — ${warnings.join(', ')}`;
      statusType = 'warning';
    }
    
    setStatus(statusEl, message, statusType);
    
  } catch (err) {
    console.warn('Unexpected error loading repository:', err);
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
  const { canvas, form, input, button, resetButton, status, info } = getElements();
  
  // Create scene manager
  const sceneManager = new SceneManager(canvas);
  
  // Set up tooltip using tooltip module
  const updateTooltip = setupTooltip(info);
  sceneManager.setOnHover(updateTooltip);
  
  // Set up reset button
  resetButton.addEventListener('click', () => {
    sceneManager.frameAll();
  });
  
  // Set up form submission
  setupForm(form, input, (ref) => {
    loadRepository(ref, sceneManager, status, form, button);
  });
  
  // Initial state
  clearStatus(status);
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
