# Quality, security, operations

## Test strategy and plan
Unit (core, data), browser (main flows, mocked API), manual (visuals, fps). CI blocks merge on failure.

## Test cases
| ID | Case | Expected | Type |
|---|---|---|---|
| T1 | `octocat/Hello-World` | city appears | manual |
| T2 | `not a repo` | input error, no request | e2e |
| T3 | missing repo | not found message | e2e |
| T4 | rate limit response | reset time shown | e2e |
| T5 | fresh cache entry | returned without fetching | unit, manual |
| T6 | `react/react` | cap warning if over 5000 files | manual |
| T7 | compare a repo with a fork | identical, changed, unique visible | manual |
| T8 | storage blocked | app still works | unit |
| T9 | keyboard only | can load and reset | manual |

## Performance criteria
Above 30 fps with 5000 buildings; layout of 5000 files under 200 ms; record machine and browser with every number. Load testing: not applicable (static site, no server).

## Security checklist and threat model
| Threat | Mitigation |
|---|---|
| Script injection through file paths or URL | textContent only, input validation, CSP |
| Leaked token | no token is ever requested or stored |
| Vulnerable dependency | lockfile, Dependabot |
| Malicious pull request in CI | read-only permissions in CI |
| Huge repo freezes tab | 5000 building cap |
| Tampered cache | shape validation |

## Integration specification (GitHub REST)
Two unauthenticated GET requests per repo; see design.md for URLs and error mapping. Limit: 60 per hour per IP. An OpenAPI file is not needed because this app exposes no API.

## Error handling and logging
See design.md. No analytics and no remote logging.

## Environments and deployment
| Environment | How |
|---|---|
| dev | `npm run dev` |
| staging | `npm run build && npm run preview` locally and in CI |
| production | GitHub Pages, deployed on merge to main |

Required variables: none (see `.env.example`).

## Monitoring, alerting, backup, recovery
Watch Actions failure emails; check the live link after each deploy. Source is in Git. Recovery: revert the bad commit through a pull request, which redeploys. Cache data is disposable.

## Versioning and handover
Semantic versioning; record changes in CHANGELOG.md; tag `v1.0.0` after first release. Maintenance: monthly Dependabot review.

## Privacy, compliance, third-party terms
- No accounts, cookies, analytics or own server. localStorage holds public repository file lists in the visitor's browser only.
- The visitor's browser sends requests to GitHub, and the site is served by GitHub Pages, so GitHub receives the visitor's IP address. Say this in the README.
- Use of the API follows GitHub's terms. Check each dependency's license in node_modules before release.
- This is not legal advice; if you add analytics or accounts, review GDPR duties first.
