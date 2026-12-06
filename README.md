# repo-city
See a public GitHub repository as a 3D city, and compare two side by side.

> Status: in development. Live demo: https://YOUR_USERNAME.github.io/repo-city/

<!-- add docs/demo.gif here -->

## Setup
```
git clone https://github.com/YOUR_USERNAME/repo-city.git
cd repo-city
npm ci
npm run dev
```

## How to use
Enter `owner/repo`. Optionally enter a second one.

**Mouse/Touch:**
- Drag to orbit
- Scroll/pinch to zoom
- Hover for details
- Click to focus a building

**Keyboard:**
- Tab through form controls
- Arrow keys to rotate camera (when canvas is focused)
- +/- keys to zoom in/out (when canvas is focused)
- Enter/Space to activate buttons
- Use "Reset View" button to frame all cities

**Accessibility:** Fully keyboard accessible with screen reader support. Use `?debug=1` to show FPS counter.

## How it works
Two GitHub API calls per repository, a pure layout step, then one InstancedMesh per city. See `.kiro/specs/repo-city/design.md`.

## Test
`npm run check` and `npm run test:e2e`

## Deploy
Merging to `main` deploys to GitHub Pages.

## Limitations
- Public repositories only; 60 API requests per hour per IP.
- Largest 5000 files are drawn. GitHub may truncate very large trees.
- Renamed files show as unique in comparisons.

## Privacy
No accounts or analytics. File lists are cached in your browser for 1 hour. Your browser sends requests to GitHub, which also hosts the site.

## License
MIT
