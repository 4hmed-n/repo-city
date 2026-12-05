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
Enter `owner/repo`. Optionally enter a second one. Drag to orbit, scroll to zoom, hover for details, click to focus.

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
