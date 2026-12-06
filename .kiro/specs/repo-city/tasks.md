# Implementation Plan

## Overview
Do one task at a time, in order. After each: run "Done when", update PROGRESS.md, tick the box, commit, stop.

## Tasks

- [x] 1. Set up tooling and an empty app
  - Files: `index.html`, `src/main.ts`, `src/style.css`, `tests/smoke.test.ts`
  - Do not run `npm create vite`; package.json and configs already exist
  - Run: `npm install three@~0.187.0`
  - Run: `npm install -D typescript@~6.0 vite@^8 vitest @types/three@~0.187.0 @types/node eslint @eslint/js typescript-eslint prettier @playwright/test`
  - If npm reports a version conflict, STOP and show it; do not use --force or --legacy-peer-deps
  - index.html has the CSP from design.md and a heading
  - Add one trivial passing test
  - Done when: `npm run check` passes and `package-lock.json` exists
  - Commit: `chore: set up tooling`
  - _Requirements: 8.2, 8.5_

- [x] 2. Types and repository input parsing
  - Files: `src/types.ts`, `src/core/parseRepo.ts`, `tests/core/parseRepo.test.ts`
  - Test valid names, URLs, `.git`, trailing slash, spaces, other hosts, `a/b/c`, `..`, empty
  - Done when: `npm run check` passes
  - Commit: `feat: parse repository input`
  - _Requirements: 1.1, 1.2, 1.3, 8.6_

- [x] 3. GitHub client
  - Files: `src/data/github.ts`, `tests/data/github.test.ts`
  - Inject `fetchFn`; never call the real API
  - One test for every row of the error table, plus success and truncated
  - Done when: `npm run check` passes
  - Commit: `feat: fetch repository snapshot`
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

- [x] 4. Cache
  - Files: `src/data/cache.ts`, `tests/data/cache.test.ts`
  - Test hit, expired, corrupt JSON, wrong shape, storage that throws
  - Done when: `npm run check` passes
  - Commit: `feat: cache snapshots`
  - _Requirements: 3.1, 3.2, 3.3_

- [x] 5. Colors and city layout
  - Files: `src/core/colors.ts`, `src/core/layout.ts`, `tests/core/colors.test.ts`, `tests/core/layout.test.ts`
  - Test correctness properties 1 to 4, the 5000 cap, root files and dotfiles
  - Done when: `npm run check` passes
  - Commit: `feat: compute city layout`
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

- [x] 6. Compare and statistics
  - Files: `src/core/compare.ts`, `src/core/stats.ts`, `tests/core/compare.test.ts`, `tests/core/stats.test.ts`
  - Test property 5, changed, unique, ties in top extensions, byte formatting
  - Done when: `npm run check` passes
  - Commit: `feat: compare repositories`
  - _Requirements: 6.2, 6.3, 6.4_

- [x] 7. Scene and single city rendering
  - Files: `src/scene/scene.ts`, `src/scene/city.ts`, `src/main.ts`, `index.html`, `src/style.css`
  - Render a hard-coded sample of about 30 files first
  - Add OrbitControls, framing, resize, dispose, WebGL-missing message
  - Done when: `npm run check` passes and the human confirms the sample city is visible
  - Commit: `feat: render city`
  - _Requirements: 4.6, 5.1, 8.8_

- [x] 8. Input form, status and real loading
  - Files: `src/ui/form.ts`, `src/ui/status.ts`, `src/main.ts`, `index.html`, `src/style.css`, `tests/ui/status.test.ts`
  - Remove the sample data
  - Flow: parse, cache, fetch, write cache, layout, render
  - Show truncated and over-cap warnings
  - Test `messageFor` for every error kind (a pure function, no DOM needed)
  - Done when: `npm run check` passes and the human sees a city for `octocat/Hello-World`
  - Commit: `feat: load repositories from the form`
  - _Requirements: 1.1, 1.3, 1.4, 2.3, 2.6, 4.5_

- [x] 9. Hover, focus and reset
  - Files: `src/scene/picking.ts`, `src/ui/tooltip.ts`, `src/main.ts`
  - Tooltip uses textContent
  - Reset button frames everything
  - Done when: `npm run check` passes and the human confirms hover shows path and size
  - Commit: `feat: inspect buildings`
  - _Requirements: 5.2, 5.3, 5.4_

- [x] 10. Compare mode, legend and shareable URL
  - Files: `src/ui/form.ts`, `src/ui/legend.ts`, `src/ui/urlState.ts`, `src/scene/city.ts`, `src/main.ts`, `index.html`, `tests/ui/urlState.test.ts`
  - Optional second input
  - Load both with `Promise.all` of Result values
  - Color mode toggle: Type or Difference; Difference only with two repos
  - Stats panel for each repo
  - Use `history.replaceState`
  - Done when: `npm run check` passes; `?a=...&b=...` restores the view
  - Commit: `feat: compare two repositories`
  - _Requirements: 4.3, 6.1, 6.2, 6.3, 6.5, 7.1, 7.2_

- [~] 11. Accessibility, mobile and performance pass
  - Files: `index.html`, `src/style.css`, files in `src/ui/`, `src/scene/scene.ts`
  - Check each item of requirements 8.3 and 8.4
  - Add the `?debug=1` fps counter
  - Ask the human to load `react/react` and report fps; if under 30, propose a fix before changing code
  - Done when: `npm run check` passes and the human confirms keyboard alone can load a repository
  - Commit: `fix: accessibility and performance`
  - _Requirements: 8.1, 8.3, 8.4_

- [~] 12. Browser tests
  - Files: `e2e/app.spec.ts`
  - Run `npx playwright install chromium`
  - Mock the API with `page.route`
  - Cases: success, not found, rate limit, invalid input makes no request, compare, URL restore
  - Fail the test on console errors in success cases
  - Done when: `npm run test:e2e` passes
  - Commit: `test: add browser tests`
  - _Requirements: 1.3, 2.2, 2.3, 6.1, 7.2, 8.7_

- [~] 13. Verify CI and deploy workflows
  - Files: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`
  - The files already exist; run the same commands locally from a clean `npm ci`
  - Change them only if a command is wrong
  - Done when: `npm ci && npm run check && npm run test:e2e` passes
  - Commit: `ci: verify workflows`
  - _Requirements: 8.5_

- [~] 14. Documentation and release
  - Files: `README.md`, `CHANGELOG.md`, `docs/`
  - State only facts you measured or the human gave you
  - Update docs where the code differs
  - Leave `docs/demo.gif` for the human to record
  - Done when: every README command works
  - Commit: `docs: finish v1`
  - _Requirements: 8.6_
