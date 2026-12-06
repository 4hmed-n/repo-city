# Progress
## Current state
- Last finished task: 5
- Next task: 6
- Branch: feat/v1

## Log (newest first)
<!-- date | task | what changed | commands and results | open problems -->
- 2025-01-XX | Task 5 | Colors and city layout | Created src/core/colors.ts with extensionOf, colorForExtension, and DIFF_COLORS. Created src/core/layout.ts with layoutCity function implementing shelf packing algorithm. Created tests/core/colors.test.ts with 25 tests and tests/core/layout.test.ts with comprehensive tests covering all 4 correctness properties (every file has one building, no overlaps, deterministic layout for shuffled input, monotonic height), 5000 cap, root files, and dotfiles. All tests pass. `npm run check` passed. Committed as "feat: compute city layout". | None
- 2025-01-XX | Task 3 | GitHub client implementation | Created src/data/github.ts with fetchSnapshot function implementing error mapping table from design.md. Created tests/data/github.test.ts with 23 comprehensive tests covering all error conditions (fetch throws, 404, 429, 403 rate limit, 409, other non-2xx, invalid JSON, zero files), success case, and truncated flag. All tests use mock fetchFn, never calling real API. `npm run check` passed. Committed as "feat: fetch repository snapshot". | None
- 2025-01-XX | Task 2 | Types and repository input parsing | Created src/types.ts with all interface definitions, src/core/parseRepo.ts with parseRepoInput function, tests/core/parseRepo.test.ts with 45 test cases. `npm run check` passed. | None
- 2025-01-XX | Task 1 | Set up tooling and empty app | npm install (three, typescript, vite, vitest, etc.), created index.html with CSP, src/main.ts, src/style.css, tests/smoke.test.ts. `npm run check` passed. Git initialized, branch feat/v1 created, committed. | None
