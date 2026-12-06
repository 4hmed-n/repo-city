import './style.css';
import { SceneManager } from './scene/scene';
import { layoutCity } from './core/layout';
import type { FileEntry } from './types';

// Check WebGL availability
function checkWebGL(): boolean {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  return gl !== null;
}

// Create hard-coded sample data (~30 files)
function createSampleData(): FileEntry[] {
  return [
    // Root files
    { path: 'README.md', size: 2048, sha: 'a1' },
    { path: 'package.json', size: 1536, sha: 'a2' },
    { path: 'tsconfig.json', size: 512, sha: 'a3' },
    { path: '.gitignore', size: 256, sha: 'a4' },
    
    // src/ directory
    { path: 'src/main.ts', size: 4096, sha: 'b1' },
    { path: 'src/types.ts', size: 2048, sha: 'b2' },
    { path: 'src/style.css', size: 1024, sha: 'b3' },
    { path: 'src/utils.ts', size: 3072, sha: 'b4' },
    
    // src/core/ directory
    { path: 'src/core/colors.ts', size: 2560, sha: 'c1' },
    { path: 'src/core/layout.ts', size: 5120, sha: 'c2' },
    { path: 'src/core/parseRepo.ts', size: 1792, sha: 'c3' },
    { path: 'src/core/compare.ts', size: 2304, sha: 'c4' },
    { path: 'src/core/stats.ts', size: 1536, sha: 'c5' },
    
    // src/data/ directory
    { path: 'src/data/github.ts', size: 4608, sha: 'd1' },
    { path: 'src/data/cache.ts', size: 2816, sha: 'd2' },
    
    // src/scene/ directory
    { path: 'src/scene/scene.ts', size: 6144, sha: 'e1' },
    { path: 'src/scene/city.ts', size: 4352, sha: 'e2' },
    
    // tests/ directory
    { path: 'tests/smoke.test.ts', size: 512, sha: 'f1' },
    { path: 'tests/core/colors.test.ts', size: 3584, sha: 'f2' },
    { path: 'tests/core/layout.test.ts', size: 4096, sha: 'f3' },
    { path: 'tests/core/parseRepo.test.ts', size: 2048, sha: 'f4' },
    { path: 'tests/data/github.test.ts', size: 5632, sha: 'f5' },
    { path: 'tests/data/cache.test.ts', size: 3072, sha: 'f6' },
    
    // docs/ directory
    { path: 'docs/architecture.md', size: 8192, sha: 'g1' },
    { path: 'docs/api.md', size: 6144, sha: 'g2' },
    { path: 'docs/setup.md', size: 2048, sha: 'g3' },
    
    // config files
    { path: 'vite.config.ts', size: 768, sha: 'h1' },
    { path: 'vitest.config.ts', size: 640, sha: 'h2' },
    { path: 'eslint.config.js', size: 1280, sha: 'h3' },
  ];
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

  // Get canvas
  const canvas = document.getElementById('canvas') as HTMLCanvasElement;
  if (!canvas) {
    console.warn('Canvas element not found');
    return;
  }

  // Create scene manager
  const sceneManager = new SceneManager(canvas);

  // Create sample data and layout
  const sampleFiles = createSampleData();
  const layout = layoutCity(sampleFiles);

  console.log(`Rendering ${layout.buildings.length} buildings in ${layout.districts.length} districts`);

  // Set up hover callback
  const infoDiv = document.getElementById('info');
  sceneManager.setOnHover((path, size) => {
    if (infoDiv) {
      if (path) {
        const kb = (size / 1024).toFixed(1);
        infoDiv.textContent = `${path} (${kb} KB)`;
      } else {
        infoDiv.textContent = '';
      }
    }
  });

  // Render the city
  sceneManager.renderCity(layout);
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

