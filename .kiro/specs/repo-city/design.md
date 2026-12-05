# Design Document

## Overview
Static single-page app. Flow: input -> parse -> cache or GitHub -> Snapshot -> pure layout -> three.js scene.

## Architecture
```mermaid
flowchart LR
  UI[ui/] --> Main[main.ts]
  Main --> Core[core/ pure]
  Main --> Data[data/]
  Data --> API[(GitHub REST)]
  Data --> LS[(localStorage)]
  Main --> Scene[scene/ three.js]
```

## Components and Interfaces

### Types (src/types.ts) - copy exactly
```ts
export interface RepoRef { owner: string; repo: string }
export interface FileEntry { path: string; size: number; sha: string }
export interface RepoSnapshot {
  fullName: string;
  files: FileEntry[];          // ALL files, uncapped
  truncated: boolean;
  fetchedAt: number;           // epoch ms
}
export type LoadError =
  | { kind: 'not_found' }
  | { kind: 'rate_limit'; resetAt: number | null }  // epoch ms
  | { kind: 'empty' }
  | { kind: 'network' }
  | { kind: 'http'; status: number };
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
export interface Building { path: string; sha: string; size: number; ext: string; x: number; z: number; height: number }
export interface District { dir: string; x: number; z: number; width: number; depth: number }
export interface CityLayout { buildings: Building[]; districts: District[]; width: number; depth: number; totalFiles: number }
export type DiffStatus = 'identical' | 'changed' | 'unique';
export interface RepoStats { fileCount: number; totalBytes: number; topExtensions: { ext: string; count: number }[] }
```

### core/parseRepo.ts
`parseRepoInput(input: string): RepoRef | null`
- Trim. Accept `owner/repo` (exactly two segments) or `https://github.com/owner/repo[/anything]`.
- Strip a trailing `.git` and trailing slash. Reject other hosts.
- owner: `^[A-Za-z0-9][A-Za-z0-9-]{0,38}$`. repo: `^[A-Za-z0-9._-]{1,100}$`, not `.` or `..`.

### data/github.ts
`fetchSnapshot(ref: RepoRef, fetchFn?: typeof fetch, now?: () => number): Promise<Result<RepoSnapshot, LoadError>>`
1. `GET https://api.github.com/repos/{owner}/{repo}` -> `full_name`, `default_branch`.
2. `GET https://api.github.com/repos/{full_name}/git/trees/{encodeURIComponent(default_branch)}?recursive=1` -> `tree[]`, `truncated`.
- Header: `Accept: application/vnd.github+json`.
- Keep entries with `type === 'blob'`; size defaults to 0.
- Error mapping, checked in this order:

| Condition | Result |
|---|---|
| fetch throws | network |
| 404 | not_found |
| 429, or 403 with `x-ratelimit-remaining: 0` or a `retry-after` header | rate_limit |
| 409 on the tree request | empty |
| other non-2xx | http |
| 2xx but body is not valid JSON of the expected shape | network |
| zero files | empty |

- resetAt: `retry-after` (seconds from now) if present, else `x-ratelimit-reset` (epoch SECONDS, multiply by 1000), else null.
- Do not retry automatically.

### data/cache.ts
`readCache(ref: RepoRef, storage?: Storage, now?: () => number): RepoSnapshot | null`
`writeCache(ref: RepoRef, snapshot: RepoSnapshot, storage?: Storage): void`
- Key: `repo-city:v1:{owner}/{repo}` lowercased. TTL 3600000 ms.
- Every storage access is inside try/catch, including reading `window.localStorage` itself.
- Validate the parsed shape; return null if wrong.

### core/colors.ts
- `extensionOf(path: string): string` - lowercase text after the last dot of the file NAME; `(none)` if no dot or the only dot is first (`.gitignore`).
- `colorForExtension(ext: string): number` - fixed map for ts, tsx, js, jsx, json, md, css, html, py, rs, go, java, c, cpp, h; otherwise hash the string into a fixed 10-color palette.
- `DIFF_COLORS: Record<DiffStatus, number>` - identical 0x8a8f98, changed 0xe69f00, unique 0x56b4e9.

### core/layout.ts
`layoutCity(files: FileEntry[], maxBuildings = 5000): CityLayout`
- totalFiles = files.length. If above the cap, keep the largest (size desc, then path asc).
- Constants: CELL = 1.4, BUILDING = 1, DISTRICT_GAP = 2.
- height = `1 + 2 * Math.log2(1 + size / 1024)`.
- Group by full directory path (root is `''`). Sort files by path.
- District of n files: cols = ceil(sqrt(n)), rows = ceil(n / cols), width = cols * CELL, depth = rows * CELL.
- Shelf packing: sort districts by depth desc then dir asc. targetWidth = max(widest district, sqrt(sum((width+GAP)*(depth+GAP)))). Fill rows left to right; start a new row when the next district would pass targetWidth.
- x, z are CENTERS. Shift everything so the city is centered on (0, 0).
- Use plain `<` and `>` string comparison, not localeCompare, for stable order.

### core/compare.ts
`diffStatuses(a: FileEntry[], b: FileEntry[]): { a: Map<string, DiffStatus>; b: Map<string, DiffStatus> }` keyed by path. Use Maps (O(n)), not nested loops.

### core/stats.ts
`computeStats(files: FileEntry[]): RepoStats` (top 5 by count desc, then ext asc) and `formatBytes(n: number): string` (B, KB, MB, GB, base 1024, one decimal above B).

### scene/
- One `WebGLRenderer`, `setPixelRatio(Math.min(devicePixelRatio, 2))`, resize handling, ambient plus directional light, no shadows.
- Per city: `BoxGeometry(1,1,1)` translated up by 0.5; one `InstancedMesh`; `setMatrixAt` with scale (1, height, 1); `setColorAt`.
- After setting instances: set `instanceMatrix.needsUpdate`, `instanceColor.needsUpdate`, call `computeBoundingSphere()`.
- Districts: thin flat slabs, also one InstancedMesh.
- Compare: put city A left and B right with a gap of 10 units. Labels are HTML or canvas sprites using textContent/fillText.
- `dispose()` removes and disposes geometry, material and mesh before loading a new city.
- Picking: Raycaster, `instanceId` -> `buildings[instanceId]`. Raycast at most once per animation frame. Click = pointer moved under 5 px between down and up.
- Focus: interpolate camera and controls target over 600 ms; no animation if `prefers-reduced-motion`.
- `?debug=1` shows an fps counter.

### State
```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Loading: valid submit
  Idle --> Idle: invalid input
  Loading --> Showing: at least one repo ok
  Loading --> Error: all failed
  Error --> Loading: resubmit
  Showing --> Loading: new submit
```
A new submit while loading is not possible (button disabled).

## Data Models
The types above. Nothing is stored except the cached `RepoSnapshot`.

## Correctness Properties

### Property 1: Every kept file has exactly one building
**Validates: Requirements 4.1**
### Property 2: No two buildings overlap and no two districts overlap
**Validates: Requirements 4.1**
### Property 3: layoutCity gives equal output for shuffled input
**Validates: Requirements 4.4**
### Property 4: A bigger size never gives a shorter building
**Validates: Requirements 4.2**
### Property 5: diffStatuses(a, a) marks every file identical
**Validates: Requirements 6.3**

Test these with several hand-written examples in Vitest. No property-testing library.

## Error Handling
User messages come from one function `messageFor(error: LoadError): string` in ui/status.ts. No console logging in production code, except `console.warn` for unexpected internal failures.

## Testing Strategy
Vitest for core and data with a fake `fetchFn` and fake storage. Playwright with `page.route` mocking `https://api.github.com/**`. Scene code is checked by e2e and by eye.

## Security
- CSP meta tag in index.html:
  `default-src 'self'; connect-src 'self' https://api.github.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'`
- Only `textContent` for dynamic text. Build API URLs only from validated values.
- The Vite dev server may be affected by the CSP (hot reload). If the dev console shows CSP errors, STOP and tell the human; do not weaken the production policy.
