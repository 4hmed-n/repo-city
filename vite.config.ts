import { defineConfig } from 'vite';

// Relative base so the build works under /repo-city/ on GitHub Pages.
export default defineConfig({
  base: './',
  test: {
    exclude: ['e2e/**', 'node_modules/**']
  }
});
