# repo-city
See a public GitHub repository as a 3D city, and compare two side by side.

> Status: v1 complete. Live demo: https://ahmednumandev.github.io/repo-city/

<!-- add docs/demo.gif here -->

## Setup
```bash
git clone https://github.com/ahmednumandev/repo-city.git
cd repo-city
npm ci
npm run dev
```

## How to use
Enter `owner/repo` in the first input. Optionally enter a second one to compare.

**Mouse/Touch:**
- Drag to orbit
- Scroll/pinch to zoom
- Hover over a building to see file path and size
- Click a building to focus the camera on it

**Keyboard:**
- Tab through form controls
- Arrow keys to pan the camera (when canvas is focused)
- Enter/Space to activate buttons
- Use "Reset View" button to frame all cities

**Color modes:**
- Type: colors show file extensions (default)
- Difference: when comparing two repos, colors show identical (same path and SHA), changed (same path, different SHA), or unique files

**URL parameters:**
- `?a=owner/repo` loads a single repository
- `?a=owner/repo&b=owner2/repo2` loads two repositories for comparison
- `?debug=1` shows an FPS counter

**Accessibility:** Fully keyboard accessible with ARIA labels, screen reader support, and visible focus indicators. Text contrast meets WCAG AA (4.5:1). Repository summary is available to screen readers.

## How it works
Two GitHub API calls per repository (repo metadata and git tree), client-side layout computation using shelf-packing algorithm, and rendering with Three.js using InstancedMesh for performance (one draw call per city). Files are cached in localStorage for 1 hour. See `.kiro/specs/repo-city/design.md` for full architecture.

## Development

### Commands
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run typecheck` - Run TypeScript type checking
- `npm run lint` - Run ESLint
- `npm run test` - Run unit tests
- `npm run test:e2e` - Run end-to-end tests
- `npm run check` - Run all checks (typecheck + lint + test + build)

### Test results
All tests pass:
- Unit tests: 186 tests covering core logic, data layer, and UI utilities
- E2E tests: 7 browser tests with mocked GitHub API responses
- Commands verified: `npm run check` and `npm run test:e2e` both pass

### Project structure
- `src/core/` - Pure functions (no DOM, network, or Three.js dependencies)
- `src/data/` - GitHub API client and localStorage cache
- `src/scene/` - Three.js rendering and interaction
- `src/ui/` - DOM manipulation and form handling
- `tests/` - Unit tests (Vitest)
- `e2e/` - Browser tests (Playwright)

## Deploy
Merging to `main` triggers GitHub Actions workflow that runs checks and deploys to GitHub Pages.

## Limitations
- Public repositories only; 60 API requests per hour per IP (unauthenticated GitHub API)
- Largest 5000 files are rendered if a repository exceeds this limit
- GitHub may truncate the tree response for very large repositories (>100,000 entries or >7 MB)
- Renamed files appear as unique in comparisons (uses blob SHA for identity)
- Requires WebGL2 or WebGL support

## Privacy
No accounts, cookies, or analytics. File lists are cached in your browser's localStorage for 1 hour. Your browser sends requests directly to api.github.com, and the site is hosted on GitHub Pages, so GitHub receives your IP address.

## Performance
Tested with react/react (5000+ files): renders at 54 FPS, exceeding the 30 FPS requirement. Uses instanced rendering for efficiency.

## License
MIT
