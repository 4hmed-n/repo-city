# Checklist coverage

| Checklist item | Where |
|---|---|
| Brief, goals, metrics, scope, stakeholders, assumptions, risks, timeline, glossary, backlog, sprints | docs/01-planning.md |
| Ordered tasks with definition of done | .kiro/specs/repo-city/tasks.md |
| GitHub Projects board, labels, milestones | START_HERE.md (you create these) |
| Personas, stories, FR, NFR, business rules, acceptance, accessibility | .kiro/specs/repo-city/requirements.md |
| DFDs, UML diagrams, ERD, data dictionary, component, deployment | docs/02-analysis-design.md |
| Architecture diagram, HLD, LLD | .kiro/specs/repo-city/design.md |
| ADRs | docs/decisions/ |
| User flows, wireframes, style guide | docs/02-analysis-design.md |
| High-fidelity mockups | Not included; the first running build is the prototype |
| Tech stack, coding standards, structure | .kiro/steering/ |
| API specification, database schema and migrations | Not applicable: no own API or database |
| Integrations, security, threat model, errors and logging | docs/03-quality-security-ops.md, design.md |
| Repo name, description, visibility, branching | START_HERE.md: repo-city, public, main plus feature branches |
| License, .gitignore, README, .env.example, editor, lint and type configs | repository root |
| Dependency manifest and lock file | package.json; lock file created and committed in task 1 |
| Test framework and sample test | task 1 |
| Commit convention, PR and issue templates, CONTRIBUTING, SECURITY, CODEOWNERS | CONTRIBUTING.md, SECURITY.md, .github/ |
| Docker and compose | Not applicable: static site |
| Branch protection, secret scanning, push protection | START_HERE.md (you enable these) |
| Dependabot | .github/dependabot.yml |
| Test strategy, cases, performance, security checklist | docs/03-quality-security-ops.md |
| CI/CD, environments, deployment, monitoring, backup | docs/03-quality-security-ops.md, .github/workflows/ |
| README, user guide, changelog, versioning, handover | README.md, CHANGELOG.md, docs/03 |
| API documentation | Not applicable: no own API |
| Privacy, compliance, third-party terms | docs/03-quality-security-ops.md |
| AI agent: instructions, objective, output format, access, allowed actions, verification, escalation, secrets, scope, guardrails, evaluation, environment | AGENTS.md |
| AI agent: review gate | START_HERE.md branch rule: you review every pull request |
| AI agent: progress file | PROGRESS.md |
| AI agent: tools and context sources | Kiro's built-in tools; AGENTS.md, steering, specs. No MCP servers |
| AI agent: resource limits | One task per session, 2 fix attempts, watch Kiro credits |
