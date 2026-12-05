# Agent instructions: repo-city

## Goal
A static web app that shows a public GitHub repository as a 3D city and compares two repositories side by side.

## Source of truth (in this order)
1. `.kiro/specs/repo-city/requirements.md`
2. `.kiro/specs/repo-city/design.md`
3. `.kiro/specs/repo-city/tasks.md`
If they conflict or something is missing, STOP and ask.

## How to work
- Do exactly ONE task per session, then stop.
- Read PROGRESS.md first. Update it last.
- Use the exact file names, type names and function signatures in design.md.
- Write tests in the same task as the code.
- Never claim a command passed unless you ran it and saw the output.
- If you are unsure about a library API, check the installed package in node_modules. Do not guess.

## Commands
`npm run dev` | `npm run typecheck` | `npm run lint` | `npm test` | `npm run build` | `npm run check` | `npm run test:e2e`

## You may
- Edit files in `src/`, `tests/`, `e2e/`, `docs/`, `index.html`, `README.md`, `CHANGELOG.md`, `PROGRESS.md`
- Let npm change `package.json` and `package-lock.json` for the packages listed in tech.md
- Edit other config files only when a task says so
- Create branches and commit (Conventional Commits)

## You must NOT
- Push, merge, force-push, delete branches or change repository settings
- Commit directly to `main`
- Add a dependency that is not listed in tech.md without asking
- Upgrade TypeScript to 7
- Use React or any UI framework, a backend, or a GitHub token
- Use `innerHTML` with any data from GitHub or the URL
- Use `any`, `@ts-ignore`, or disable lint rules to get a pass
- Delete or weaken a test to make it pass
- Edit `.kiro/specs/` except ticking task boxes
- Touch files outside this folder, or print or commit secrets

## Stop and ask when
- A requirement is ambiguous or seems impossible
- The same check fails after 2 fix attempts
- A change would be out of scope or security-sensitive
- You need to change a file your task does not list, beyond a small wiring change

## Access, environment, limits
- No credentials are needed. The app uses only the public GitHub API without authentication.
- Node 24 or newer, npm, any OS. Dev server: `npm run dev`.
- Never call the real GitHub API from tests. Use mocks.

## Output format at the end of a task
1. Files changed  2. Commands run and their results  3. Requirements covered  4. Anything unfinished or uncertain

## How your work is judged
All "Done when" items true, no rule above broken, code matches design.md. A human reviews every pull request.
