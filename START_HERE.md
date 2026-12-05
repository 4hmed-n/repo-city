# Start here (for you, the human)

## Mode to use in Kiro
- **Build the app: Spec tasks.** The spec is already written in `.kiro/specs/repo-city/`. Do NOT ask Kiro to create a new spec.
- **Small bug or question:** the Default agent (this is what older Kiro called Vibe).
- **Unsure how to fix something:** the Plan agent first (it is read-only), then approve.
- Model: Claude Sonnet 4.5. Start a **new session for every task**.
- If your Kiro shows an Autopilot toggle, turn it off so you can review changes.

## One-time setup
1. Install Node.js 24 LTS or newer, Git and Kiro.
2. Create an empty **public** GitHub repo named `repo-city` (no README, no license).
   Description: "See any public GitHub repository as a 3D city and compare two side by side".
3. Unzip this folder. Include the hidden folders `.kiro` and `.github`.
4. Replace `YOUR_USERNAME` and `YOUR_NAME` in README.md, LICENSE and .github/CODEOWNERS.
5. In a terminal inside the folder:
   ```
   git init -b main
   git add .
   git commit -m "chore: add project specs and config"
   git remote add origin https://github.com/YOUR_USERNAME/repo-city.git
   git push -u origin main
   git switch -c feat/v1
   ```
   The first CI and deploy runs will fail because there is no code yet. That is expected.
6. Open the folder in Kiro. Check that `repo-city` appears under Specs and the files appear under Steering.

## Run the tasks
Open `.kiro/specs/repo-city/tasks.md`. Do tasks **one at a time, in order**. Do not use "Run all tasks".

Paste this for each task (change the number):

```
Execute task 1 only from #[[file:.kiro/specs/repo-city/tasks.md]].
Before coding, read requirements.md and design.md in the same folder, AGENTS.md and PROGRESS.md.
Tell me in 5 lines or fewer which files you will change.
Then implement, run the "Done when" commands, and show me their real output.
Update PROGRESS.md, tick the task, commit, and STOP. Do not start the next task.
```

If Kiro goes wrong:

```
Stop. Do not add features. Quote the acceptance criterion you are working on,
show the exact error, explain the cause in 3 lines, then make the smallest fix.
```

After 2 failed fixes, go back to the last commit and retry in a new session.

## Your checkpoints
| After task | You check |
|---|---|
| 1 | `npm run check` passes on your machine |
| 8 | `npm run dev`, load `octocat/Hello-World`: a city appears |
| 10 | Compare two repos; colors and counts make sense |
| 12 | Push `feat/v1`, open a pull request, CI is green |
| 14 | Merge, live site works, record the demo GIF yourself |

## GitHub settings (do these yourself, not the agent)
- Settings > Pages > Source: **GitHub Actions**
- Settings > Rules (or Branches), protect `main`: require a pull request, require the `check` status, block force pushes.
  Set required approvals to **0** if you work alone, because you cannot approve your own pull request.
- Settings > Security: enable Dependabot alerts, secret scanning and push protection.
- Create labels `feature`, `bug`, `docs`, `test`; milestones `M1 Core`, `M2 City`, `M3 Compare`, `M4 Ship`.
- Optional: a GitHub Projects board with Todo / Doing / Done.

## Credits
Kiro Free has 50 credits a month and Sonnet 4.5 costs a 1.3x multiplier. Nobody can say in advance whether 14 tasks fit.
Check your usage after task 3 and project from there.
