# Planning and scope

## Vision
See the shape of any public codebase in seconds, and see how two differ.

## Goals and success metrics
| Goal | Metric |
|---|---|
| Works on real repos | `react/react` loads and renders above 30 fps |
| Trustworthy | CI green; every function in `src/core` has tests |
| Portfolio ready | Live link, demo GIF, README setup in 5 commands or fewer |

## In scope
Public repo input, 3D city, hover and focus, two-repo comparison, cache, shareable URL, GitHub Pages.

## Out of scope
Accounts, tokens, private repos, commit history, file age, branch diff, backend, VR.

## Stakeholders
Owner and developer (you); AI agent (Kiro); visitors; recruiters and reviewers.

## Assumptions, constraints, dependencies
- Unauthenticated GitHub API: 60 requests per hour per IP, so no per-file commit lookups.
- A recursive tree response is limited to 100,000 entries or 7 MB.
- Depends on the GitHub API, GitHub Pages, three.js, Vite.
- Solo developer; free tiers only.

## Risk register
| Risk | Likelihood | Impact | Response |
|---|---|---|---|
| Idea is not unique (RepoVerse exists, per the playbook) | High | Medium | Lead with comparison |
| Rate limit during demo | Medium | High | Cache; record GIF; clear message |
| Agent drifts from spec | High | Medium | One task per session; review diffs |
| Slow on large repos | Medium | Medium | Instancing, 5000 cap |
| Kiro credits run out | Medium | Medium | Check after task 3; small tasks |
| Library API changes | Medium | Medium | Pin versions, commit lockfile |

## Timeline and milestones (suggested)
| Milestone | Tasks | Target |
|---|---|---|
| M1 Core logic | 1-6 | 10 Dec 2026 |
| M2 City on screen | 7-9 | 13 Dec 2026 |
| M3 Compare | 10-11 | 16 Dec 2026 |
| M4 Ship | 12-14 | 20 Dec 2026 |

## Backlog and sprints
- Sprint 1 (7-13 Dec): M1, M2. Sprint 2 (14-20 Dec): M3, M4.
- Ordered task list with definitions of done: `.kiro/specs/repo-city/tasks.md`.
- Later ideas: branch comparison, search a file by name, screenshot export.

## Requirements
User stories, functional and non-functional requirements, business rules, personas, acceptance and accessibility criteria: `.kiro/specs/repo-city/requirements.md`.

## Glossary
District, Building, Snapshot, Blob SHA: see requirements.md. InstancedMesh: one draw call for many copies of a shape.
