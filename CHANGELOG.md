# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-01-XX

### Added
- Initial release of repo-city
- 3D visualization of GitHub repositories as cities with buildings representing files
- Compare two repositories side by side with difference highlighting
- File extension-based coloring with configurable legend
- Interactive controls: orbit, zoom, hover to inspect, click to focus
- Shareable URLs with repository parameters (`?a=owner/repo&b=owner/repo`)
- localStorage caching (1 hour TTL) to reduce API usage
- Keyboard accessibility with ARIA labels and screen reader support
- Responsive design supporting mobile (375px width minimum)
- WebGL detection and fallback messaging
- Performance optimization: InstancedMesh rendering for 5000+ buildings at >30 FPS
- Statistics panel showing file count, total size, and top 5 file extensions
- Error handling for all GitHub API error conditions (404, 429 rate limit, etc.)
- CSP (Content Security Policy) for security
- Full test suite: 186 unit tests and 7 end-to-end browser tests
- CI/CD workflow with automated deployment to GitHub Pages
- Comprehensive documentation in docs/ directory

### Technical Details
- Built with TypeScript 6, Vite 8, Three.js 0.187
- Shelf-packing layout algorithm for deterministic city generation
- Unauthenticated GitHub REST API integration (2 requests per repository)
- Pure functional core (src/core/) with no DOM, network, or rendering dependencies
- Vitest for unit testing, Playwright for end-to-end testing
