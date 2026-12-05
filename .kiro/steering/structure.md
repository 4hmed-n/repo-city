---
inclusion: always
---
# Structure
```
index.html
src/
  main.ts            wiring only
  style.css
  types.ts           shared types
  core/              PURE code: no DOM, no three.js, no fetch
    parseRepo.ts  layout.ts  colors.ts  compare.ts  stats.ts
  data/
    github.ts        fetch and error mapping
    cache.ts         localStorage
  scene/
    scene.ts         renderer, camera, controls, loop
    city.ts          InstancedMesh per repository
    picking.ts       hover and focus
  ui/
    form.ts  status.ts  tooltip.ts  legend.ts  urlState.ts
tests/               *.test.ts mirrors src/
e2e/                 *.spec.ts
docs/
```
Rules: named exports only; camelCase file names; one responsibility per file; keep files under about 200 lines; relative imports.

Coding standards: explicit return types on exported functions; no `any`; handle errors with the `Result` type from types.ts, do not throw across modules.
