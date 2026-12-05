---
inclusion: always
---
# Tech
| Item | Choice |
|---|---|
| Language | TypeScript `~6.0` with `strict`. NOT 7: typescript-eslint does not support it yet |
| Build | Vite 8 |
| 3D | three `0.187` and `@types/three` `0.187`. WebGLRenderer, not WebGPU |
| Unit tests | Vitest |
| Browser tests | Playwright (Chromium) |
| Lint / format | ESLint flat config with typescript-eslint, Prettier |
| UI | Plain HTML, CSS, DOM APIs |
| Hosting | GitHub Pages via GitHub Actions |

Allowed packages: three, @types/three, @types/node, typescript, vite, vitest, eslint, @eslint/js, typescript-eslint, prettier, @playwright/test. Nothing else without approval.

Import OrbitControls like this: `import { OrbitControls } from 'three/addons/controls/OrbitControls.js';`
