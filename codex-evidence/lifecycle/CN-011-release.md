# CN-011 · Competition release review · 2026-12-27

**Local synthetic demonstration ready. Public launch held.** The owner froze features and requested polish, security, AI verification, competition evidence and hosting assessment. Started on main at 504dc2e with CN-004 through CN-010 already present as uncommitted work. Preserved that work. No commit, push, external deployment or purchase.

## Corrections and review

- Reviewed [public and identity screens](../../frontend/e2e/identity.spec.ts-snapshots/) and [role journeys](../../frontend/e2e/portals.spec.ts-snapshots/) using local screenshots at 1440×900, 768×1024 and 390×844. Checked directory, practice detail and slot selection, booking, visit lists, consultation editor, approval, prescription, verification, timeline, assistant, checklist and inbox. Dynamic dates, identifiers and QR regions are masked for repeatability.
- The administrator grid selector also affected the assistant after navigation from a portal. Scoped the style and checked computed display after client navigation. Balanced narrow portal controls and explained pending practice restrictions instead of offering unavailable clinical actions. Refreshed portal baselines for navigation and pending-state changes, inspected the results and reran comparisons without updates. [Patient mobile](../../frontend/e2e/portals.spec.ts-snapshots/patient-390-darwin.png) · [Doctor tablet](../../frontend/e2e/portals.spec.ts-snapshots/doctor-768-darwin.png) · [Review desk](../../frontend/e2e/portals.spec.ts-snapshots/admin-1440-darwin.png)
- Added [PostgreSQL attempt windows](../../backend/migrations/versions/0007_limits.py), expiry cleanup via the restricted worker, Origin and Fetch Metadata checks, browser headers and retry feedback. Reduced the public status query projection. Reviewed session validity, clinical permissions, scoped history withdrawal, QR fragments, protected downloads, tool boundaries and transactional inbox deduplication.
- First backend run had 44 passes and one failure. A seed guard treated secure cookies as proof of production. Changed it to check explicit production mode and repeated the suite. Ruff flagged a dictionary construction in the release probe. Corrected it and repeated the rehearsal.

## Observed local results

| Check | Outcome |
| --- | --- |
| Backend Ruff check and format, Pytest on disposable PostgreSQL 17 | Clean, 45 passed. Included authorization, expiry, CSRF, throttling, concurrent booking, prescription and QR rules, consent and worker retries. |
| [Agent evaluations](../../backend/tests/test_agents.py) within Pytest | 14 passed. Seven no-tool scenarios, four fallback cases, schema rejection, controlled transport and availability/budget checks. |
| Alembic upgrade and current --check-heads | 0007_limits on disposable and local databases. Isolated migration test passed. |
| Frontend npm run lint, typecheck, test and build | ESLint and TypeScript clean, 27 Vitest tests passed, production Next.js build succeeded. |
| Chrome npm run test:e2e and npm run test:visual | 17 and 24 passed respectively. Runs overlap. |
| [Isolated role suite](../../frontend/scripts/verify-portals.sh) | 2 passed without baseline updates, including 78 screenshot comparisons, overflow and axe checks across 26 states. These checks cannot establish full accessibility conformance. |
| JUDGE_DEMO=1 sh scripts/verify-portals.sh | 2 passed in 2.2 minutes, 26 paced scenes headlessly. The visible window presentation was not separately tested. |
| [HTTPS probe](../../scripts/check_release.py) | Passed twice using ephemeral local certificate and release overlay. Checked readiness, isolation, secure cookie attributes, foreign origin denial, role denial, logout, worker tick and migration. |
| Local Compose | Config validated. DB, API and web healthy, worker running. Home HTTP 200, liveness live and readiness ready. |

The [walkthrough](../../docs/JUDGE_WALKTHROUGH.md) uses temporary accounts, a distinct generated administrator secret, database cleanup and test-only clocks. The browser journey calls the actual private delivery operation. The separate release rehearsal checks the running worker.

## AI, hosting and handoff

Checked configuration presence without printing values. No model endpoint, model identifier or key configured. LangGraph ran with deterministic routing and scoped local tools. Provider serialization and failure cases used controlled doubles. No live AI result, quality benchmark or clinical claim. See [opt-in variables](../../README.md#model-configuration).

Inspected Codex Sites capabilities read-only. Static or JavaScript Worker hosting with HTTP, D1 and R2 cannot run this stack unchanged. See [release runbook](../../docs/RELEASE.md) for private services, runtime database privileges, HTTPS ingress, abuse controls, backup and recovery gates. No hosted CI, public certificate or remote device scan was verified.

Reviewed Git status, tracked diff and nonignored candidates including previously untracked application files. Checked filenames, text patterns, private paths, email domains, credential URLs and literal matches to generated local secrets without exporting values. The single existing commit was also checked for common key markers and home paths. Reviewed hits were placeholders, isolated CI or synthetic test values and runtime interpolation. Local .env, build output, traces and databases are excluded. No apparent live credential, personal record or dump found. This targeted review cannot guarantee absence of secrets. Share only reviewed files.
