# Analysis and design diagrams

## DFD: context
```mermaid
flowchart LR
  V[Visitor] -- repo names --> A((repo-city))
  A -- city and stats --> V
  A -- requests --> G[GitHub API]
  G -- metadata and tree --> A
```
## DFD: level 0
```mermaid
flowchart LR
  V[Visitor] --> P1((1 Validate input)) --> P2((2 Load snapshot)) --> P3((3 Compute layout)) --> P4((4 Render and interact)) --> V
  P2 <--> D1[(D1 Cache)]
  P2 <--> G[GitHub API]
```
## DFD: level 1 (process 2)
```mermaid
flowchart LR
  I((RepoRef)) --> A((2.1 Read cache))
  A -- hit --> O((Snapshot))
  A -- miss --> B((2.2 Get repo)) --> C((2.3 Get tree)) --> E((2.4 Filter and map errors))
  E --> F((2.5 Write cache)) --> O
```
## Use cases
```mermaid
flowchart LR
  V[Visitor] --> U1([Load repository])
  V --> U2([Inspect file])
  V --> U3([Compare repositories])
  V --> U4([Share link])
```
## Activity
```mermaid
flowchart TD
  S([Submit]) --> Q{Valid?}
  Q -- no --> E1[Show input error]
  Q -- yes --> C{Cached?}
  C -- yes --> L[Layout]
  C -- no --> F[Fetch] --> R{OK?}
  R -- no --> E2[Show error]
  R -- yes --> W[Write cache] --> L
  L --> D[Render]
```
## Sequence
```mermaid
sequenceDiagram
  actor V as Visitor
  participant M as main
  participant C as cache
  participant G as GitHub
  participant S as scene
  V->>M: submit owner/repo
  M->>C: readCache
  alt miss
    M->>G: GET repo
    M->>G: GET tree
    M->>C: writeCache
  end
  M->>M: layoutCity
  M->>S: render
```
## State
See design.md.

## Class diagram (data model)
```mermaid
classDiagram
  RepoSnapshot "1" --> "*" FileEntry
  CityLayout "1" --> "*" Building
  CityLayout "1" --> "*" District
  FileEntry ..> Building : layoutCity
```
## ERD and data dictionary
There is no database. This is the logical model of the cached data.
```mermaid
erDiagram
  SNAPSHOT ||--o{ FILE : contains
```
| Field | Type | Meaning |
|---|---|---|
| fullName | string | `owner/repo` as GitHub returns it |
| truncated | boolean | GitHub cut the list |
| fetchedAt | number | epoch ms, used for the 1 hour TTL |
| files[].path | string | path from repository root |
| files[].size | number | bytes |
| files[].sha | string | Git blob SHA |

Database schema and migrations: not applicable. Cache changes bump the key version (`v1` to `v2`).

## Component and deployment
```mermaid
flowchart LR
  Dev[Developer] -- pull request --> GH[GitHub repo] --> CI[Actions: check and e2e] --> Pages[GitHub Pages]
  Browser -- static files --> Pages
  Browser -- REST --> API[api.github.com]
```
High-level and low-level design, architecture diagram: design.md. Decisions: `docs/decisions/`.

## User flows
1. Open site, type repo, view city, hover, click.
2. Add second repo, switch to Difference colors, read stats, copy URL.

## Wireframes
Desktop:
```
+--------------------------------------------------------------+
| repo-city [owner/repo] [compare (optional)] [Build] [Reset]  |
| status message (aria-live)                                   |
+------------------------------------------------+-------------+
|                                                | Colors:     |
|            3D canvas (city A | city B)         | (o) Type    |
|                 [tooltip]                      | ( ) Diff    |
|                                                | Legend      |
|                                                | Stats A / B |
+------------------------------------------------+-------------+
```
Phone (375 px): inputs stacked, canvas 60% of height, legend and stats below.

## Style guide
| Token | Value |
|---|---|
| Background | #0f1117 |
| Panel | #181b24 |
| Text | #e8eaf0 |
| Muted text | #a8adbd |
| Accent | #56b4e9 |
| Warning | #e69f00 |
| Font | system-ui, sans-serif; paths in monospace |
| Spacing | 4, 8, 16, 24 px |
| Radius | 6 px |

Components: labelled input, primary button, secondary button, radio group, status line, tooltip, legend list, stats card. High-fidelity mockups are not included; the first running build is the prototype.
