# CN-004 · Reproducible full-stack application foundation

**19–22 December 2026 · Local verification complete, owner review pending.** The owner approved CN-001 through CN-003 and authorized [Milestone 1](../../docs/DEVELOPMENT_ROADMAP.md). The starting revision was `504dc2e` on `main`. No commit, push, remote creation, paid integration or public deployment was performed. There are no accounts, clinical records, clinical workflows, product agents or workers in this increment.

## What changed

The [PRD boundary and Q04–Q05](../../docs/product/PRD.md), [design system](../../docs/design/DESIGN_SYSTEM.md) and [ADR-001 through ADR-003](../../docs/architecture/ARCHITECTURE_DECISIONS.md) apply. The [model log](../MODEL_USAGE_LOG.md) records the available attribution and parallel work.

- The [Next.js page](../../frontend/src/app/page.tsx) combines a custom [mark](../../frontend/src/app/icon.svg), [network illustration](../../frontend/src/features/foundation/care-network.tsx), [navigation and dialog](../../frontend/src/components/navigation.tsx), [shared components](../../frontend/src/components/ui/) and [design tokens](../../frontend/src/styles/globals.css). It contains no human imagery or invented health data.
- [TanStack Query](../../frontend/src/features/foundation/system-status.tsx) checks both services on load, on refresh and every 30 seconds while active. The [client](../../frontend/src/lib/health.ts) and [server route](../../frontend/src/app/api/v1/health/%5Bcheck%5D/route.ts) verify the HTTP status and payload together. Browser credentials and arbitrary query data are excluded.
- The [FastAPI application](../../backend/app/main.py) includes [validated configuration](../../backend/app/config.py), [centralized error handling and minimized request logs](../../backend/app/http.py) and [versioned health routes](../../backend/app/api/health.py). Only readiness runs the [bounded PostgreSQL query](../../backend/app/database.py). The [first migration](../../backend/migrations/versions/0001_application_schema.py) creates an empty application schema. Downgrade refuses to cascade.
- [Compose](../../compose.yaml) starts PostgreSQL, applies migrations, then starts the API and web preview with health checks. Ports bind to loopback. A local password was generated in an ignored, owner-readable and writable environment file. Examples contain placeholders. [Setup and shutdown](../../README.md) preserve the development volume.

## Environment and versions

The owner reported Docker 29.10.2, Compose v5.8.1 and a successful hello-world run. Codex independently ran the commands below. The hello-world result is owner evidence only.

| Local observation | Observed output or decision |
| --- | --- |
| `uname -m`, `sw_vers`, `git --version`, `git status --short --branch` | arm64, macOS 26.6.2, Git 2.55.0, main. Changes remain unstaged. |
| `node --version`, `npm --version`, `pnpm --version`, `python3 --version`, `uv --version` | Node 26.14.0, npm 11.21.3, pnpm 11.25.0, system Python 3.9.6, uv 0.13.7. Used npm and uv with separate lockfiles. The backend's managed Python was 3.12.16. |
| `docker version --format 'client={{.Client.Version}} server={{.Server.Version}}'`, `docker compose version` | `client=29.10.2 server=29.10.2`, `Docker Compose version v5.8.1`. Container execution and real service checks also succeeded. |
| `docker compose exec -T` with `frontend node --version`, `frontend npm --version`, `backend python --version`, `db postgres --version` | Node 24.24.0, npm 11.21.3, Python 3.12.16, PostgreSQL 17.12. Compose and CI target Node 24 and Python 3.12. Image tags permit patch updates. |
| `npm ls --depth=0` and [npm lock](../../frontend/package-lock.json) | Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3, Tailwind 4.3.5, TanStack Query 5.108.9, Motion 12.43.0, Lucide 1.94.0, Radix Dialog 1.3.6 and Slot 1.5.4. Local Fontsource packages serve the four approved families. |
| Python distribution metadata and [uv lock](../../backend/uv.lock) | FastAPI 0.168.3, Pydantic 2.14.4, pydantic-settings 2.16.4, SQLAlchemy 2.0.59, Psycopg 3.3.10, Alembic 1.20.1, Uvicorn 0.58.0. One PostgreSQL driver supports both async checks and synchronous migrations. |
| Local verification tools | Pytest 9.2.0, HTTPX2 2.18.1, Ruff 0.17.8, ESLint 10.17.0, Vitest 5.1.2, Playwright 1.66.1 and axe integration 4.14.1. See [version rationale](../../docs/architecture/ARCHITECTURE_DECISIONS.md). |

## Commands and observed results

These are sanitized observations. Commands ran at the repository root or in the named workspace. A repeated pass counts once. The [README](../../README.md) includes the disposable database setup.

| Check | Command and observed output |
| --- | --- |
| Container configuration | `docker compose --env-file .env.example config --quiet` exited 0. The development services started with `docker compose up -d --build --wait backend` and `docker compose up -d --build --no-deps --wait frontend`. |
| Repeat setup | Copied Git-visible files into a new temporary directory without the local environment, installations or build outputs. Generated a fresh local password using the README command. Used a separate Compose project and loopback ports 43110, 48110 and 45437. `docker compose up --build -d --wait` built both images and started three healthy containers with a new volume. Docker reused cached dependency layers. |
| Stop and restart | In the isolated project, `docker compose stop`, `docker compose start --wait` and `docker compose ps` returned all three services healthy. The proxied readiness endpoint returned `{"status":"ready"}` before and after restart. Removed only the temporary project's resources and scratch copy. The main preview retained its volume. |
| Backend environment | In backend, `uv lock --check` resolved 36 packages and `uv sync --frozen` checked 32. `uv run --no-cache --frozen ruff check .` reported `All checks passed!` and `uv run --no-cache --frozen ruff format --check .` reported `12 files already formatted`. |
| [Pytest](../../backend/tests/) | Started a fresh PostgreSQL 17 container with `docker run --rm -d`, tmpfs storage and loopback port 55437. Pointed the test and migration URLs only at that isolated database. `uv run --frozen pytest -q` reported **8 passed**, including real readiness and schema checks, no skips. |
| Migrations | On the disposable database ran `uv run --frozen alembic upgrade head`, `uv run --frozen alembic current --check-heads`, `uv run --frozen alembic downgrade base`, then upgraded and checked again. Both head checks reported `0001_application_schema (head)`. Stopped the throwaway container. On the persistent preview only the forward migration and `docker compose exec -T backend alembic current --check-heads` ran. |
| Frontend install and build | In frontend, `npm ci --no-fund --no-audit` installed 313 packages on the host. `npm run lint` and `npm run typecheck` exited 0. `NEXT_TELEMETRY_DISABLED=1 npm run build` succeeded. The separate Compose build compiled Next.js, generated 4/4 static pages and listed the health handler as dynamic. |
| [Vitest](../../frontend/vitest.config.ts) | `npm test` reported **19 passed** in 3 files. Tests exercise the client, route allowlist, sanitized errors, loading, stale response replacement and keyboard recovery with controlled inputs. |
| [Browser checks](../../frontend/e2e/foundation.spec.ts) | `npm run test:e2e` reported **7 passed** on both local stacks. Real healthy responses, delayed requests, keyboard navigation, dialog focus return and refresh were checked. axe reported no violations for the selected WCAG 2.0/2.1 A and AA rules on the three healthy views and open dialog. Two browser tests deliberately inject failure conditions. Separate actual outages are recorded below. |
| Visual comparison | After review, `npm run test:visual -- --update-snapshots` wrote three [macOS baselines](../../frontend/e2e/foundation.spec.ts-snapshots/). Only the live timestamp area is masked. A separate `npm run test:visual` reported **3 passed**. All three also matched the fresh Compose project. |

**37 distinct local automated checks passed** across Pytest, Vitest, Playwright behavior and snapshot comparison. Lint, builds, migration commands and manual inspections are additional checks.

## Real outage and recovery checks

Used `curl -i` against the API on port 8000 and the Next.js route on port 3000. Ran the [Playwright capture script](../../frontend/scripts/capture.mjs) in each state at all three widths. Each stop was limited to one development service with a restart safeguard. No mocked responses were used in these runs.

| Condition | Observed API and browser behavior |
| --- | --- |
| Both services available | GET `/api/v1/health/live` returned 200 with `{"status":"live"}`. GET `/api/v1/health/ready` returned 200 with `{"status":"ready"}`. Cards read **Connected** and **Ready**. |
| `docker compose stop db` | Liveness stayed 200. Direct and proxied readiness returned 503 with `{"status":"unavailable"}` and `Cache-Control: no-store`. The [desktop capture](../screenshots/CN-004/database-unavailable.png) shows **Connected** and **Unavailable**. `docker compose start --wait db` restored readiness. |
| `docker compose stop backend` | Both Next.js routes returned 502 with `{"error":"Health check failed"}`. The [mobile capture](../screenshots/CN-004/api-unreachable.png) shows **Unreachable** and **Unknown**. `docker compose start --wait backend` restored readiness. All three containers reported healthy. |

## Visual inspection and corrections

Ran `CAPTURE_DIR=../codex-evidence/screenshots/CN-004 npm run capture` in frontend. Inspected the unmasked PNGs from local Chrome. The healthy captures reported HTTP 200 for each probe, and measured document widths and heights matched each viewport.

| [Desktop · 1440 × 900](../screenshots/CN-004/desktop.png) | [Tablet · 768 × 1024](../screenshots/CN-004/tablet.png) | [Mobile · 390 × 844](../screenshots/CN-004/mobile.png) |
| --- | --- | --- |
| Two-column hero and side-by-side statuses | Split hero and full-width stacked statuses | Centered text and graphic, stacked statuses and visible footer |

| Observed problem | Correction and verification |
| --- | --- |
| Docker was initially outside the shell search path. Later the daemon was stopped. Sandbox access also prevented initial Docker and loopback checks. | Located the existing CLI under the home Docker bin directory. Used approved access and `docker desktop start --timeout 110` when needed. Verified client, daemon, container versions and live HTTP responses. No Docker reinstall. |
| An early backend run had one failed log assertion, five passes and two skipped integration tests. The registered template was `/health/ready`. | Corrected the assertion to inspect the registered path and verify that user inputs stay out of logs. The separate real PostgreSQL run passed all eight tests. |
| An ESLint dependency change hit an npm peer resolution conflict. A sandboxed host build stalled. | Resolved the compatible flat-config plugin graph from a clean lockfile without forcing peers. Reinstalled with npm ci. Lint, authorized host build and container builds succeeded. |
| The headline was tight and the first mobile document extended to 883 px at a height of 844 px. | Adjusted tracking, weight, artwork size and vertical spacing. Reviewed all three widths again. The healthy mobile capture now fits 844 px. Longer recovery messages can scroll vertically. |
| Early captures could precede logo decoding or completion of the status transition. | Wait for font readiness, image decoding and full badge opacity. Recaptured the screen and compared all three baselines in a separate run. |
| Static review flagged low contrast on the unused form input border. | Applied the approved muted token. Its calculated contrast is 4.76∶1 on white and 4.45∶1 on the page. The preview has no form, so this was a token calculation, not a rendered form test. |

## Acceptance and remaining limits

| Milestone 1 criterion | Verdict | Evidence |
| --- | --- | --- |
| Frontend production build | PASS | Host and container builds |
| Backend startup | PASS | Healthy Compose service and direct liveness response |
| Branded responsive screen | PASS | Reviewed PNGs and regression comparisons |
| Browser reaches FastAPI | PASS | Real response checks, manual refresh and API outage |
| PostgreSQL connectivity | PASS | Successful query and database stop/restart |
| Migration baseline | PASS | Disposable forward, reverse and repeat migration |
| Database failure handling | PASS | Live 200, ready 503 and correct visible distinction |
| Baseline automated checks | PASS | 8 + 19 + 7 + 3 distinct passes |
| Setup instructions | PASS | Isolated reproduction and restart from documented inputs |
| Genuine evidence | PASS | This record, actual screenshots and model usage entry |

**NOT VERIFIED** — [GitHub Actions](../../.github/workflows/ci.yml) is configured but has no hosted run. Visual checks used Chrome on macOS. Other engines, physical devices, screen readers and full accessibility conformance were not evaluated. The checks establish only local technical readiness. Owner acceptance remains pending.

## File inventory

At review time, `git diff --name-only` listed 10 modified files. `git ls-files --others --exclude-standard` listed 65 new files. This inventory excludes ignored configuration, installed packages, build products and temporary captures. Earlier lifecycle records are unchanged.

`git diff --check` passed and the index was empty of changes. A local path check resolved 238 relative links across 17 Markdown files and matched the inventory to Git. All 17 PRD IDs and 11 decision IDs remained present. The local password was absent from all 82 Git-visible files. The ignored environment file had mode 0600. These targeted checks do not constitute a comprehensive security audit.

<details>
<summary>Show all 75 changed paths</summary>

**Modified**

- [`README.md`](../../README.md)
- [`codex-evidence/MODEL_USAGE_LOG.md`](../../codex-evidence/MODEL_USAGE_LOG.md)
- [`codex-evidence/README.md`](../../codex-evidence/README.md)
- [`docs/DEVELOPMENT_ROADMAP.md`](../../docs/DEVELOPMENT_ROADMAP.md)
- [`docs/architecture/ARCHITECTURE_DECISIONS.md`](../../docs/architecture/ARCHITECTURE_DECISIONS.md)
- [`docs/architecture/SYSTEM_ARCHITECTURE.md`](../../docs/architecture/SYSTEM_ARCHITECTURE.md)
- [`docs/design/DESIGN_SYSTEM.md`](../../docs/design/DESIGN_SYSTEM.md)
- [`docs/product/MVP_SCOPE.md`](../../docs/product/MVP_SCOPE.md)
- [`docs/product/PRD.md`](../../docs/product/PRD.md)
- [`docs/security/SECURITY_REQUIREMENTS.md`](../../docs/security/SECURITY_REQUIREMENTS.md)

**Created**

- [`.env.example`](../../.env.example)
- [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)
- [`backend/.dockerignore`](../../backend/.dockerignore)
- [`backend/.env.example`](../../backend/.env.example)
- [`backend/.python-version`](../../backend/.python-version)
- [`backend/Dockerfile`](../../backend/Dockerfile)
- [`backend/alembic.ini`](../../backend/alembic.ini)
- [`backend/app/__init__.py`](../../backend/app/__init__.py)
- [`backend/app/api/__init__.py`](../../backend/app/api/__init__.py)
- [`backend/app/api/health.py`](../../backend/app/api/health.py)
- [`backend/app/config.py`](../../backend/app/config.py)
- [`backend/app/database.py`](../../backend/app/database.py)
- [`backend/app/http.py`](../../backend/app/http.py)
- [`backend/app/main.py`](../../backend/app/main.py)
- [`backend/migrations/env.py`](../../backend/migrations/env.py)
- [`backend/migrations/script.py.mako`](../../backend/migrations/script.py.mako)
- [`backend/migrations/versions/0001_application_schema.py`](../../backend/migrations/versions/0001_application_schema.py)
- [`backend/pyproject.toml`](../../backend/pyproject.toml)
- [`backend/tests/conftest.py`](../../backend/tests/conftest.py)
- [`backend/tests/test_health.py`](../../backend/tests/test_health.py)
- [`backend/tests/test_migrations.py`](../../backend/tests/test_migrations.py)
- [`backend/uv.lock`](../../backend/uv.lock)
- [`codex-evidence/lifecycle/CN-004-application-foundation.md`](../../codex-evidence/lifecycle/CN-004-application-foundation.md)
- [`codex-evidence/screenshots/CN-004/api-unreachable.png`](../../codex-evidence/screenshots/CN-004/api-unreachable.png)
- [`codex-evidence/screenshots/CN-004/database-unavailable.png`](../../codex-evidence/screenshots/CN-004/database-unavailable.png)
- [`codex-evidence/screenshots/CN-004/desktop.png`](../../codex-evidence/screenshots/CN-004/desktop.png)
- [`codex-evidence/screenshots/CN-004/mobile.png`](../../codex-evidence/screenshots/CN-004/mobile.png)
- [`codex-evidence/screenshots/CN-004/tablet.png`](../../codex-evidence/screenshots/CN-004/tablet.png)
- [`compose.yaml`](../../compose.yaml)
- [`frontend/.dockerignore`](../../frontend/.dockerignore)
- [`frontend/.env.example`](../../frontend/.env.example)
- [`frontend/Dockerfile`](../../frontend/Dockerfile)
- [`frontend/components.json`](../../frontend/components.json)
- [`frontend/e2e/foundation.spec.ts`](../../frontend/e2e/foundation.spec.ts)
- [`frontend/e2e/foundation.spec.ts-snapshots/foundation-desktop-darwin.png`](../../frontend/e2e/foundation.spec.ts-snapshots/foundation-desktop-darwin.png)
- [`frontend/e2e/foundation.spec.ts-snapshots/foundation-mobile-darwin.png`](../../frontend/e2e/foundation.spec.ts-snapshots/foundation-mobile-darwin.png)
- [`frontend/e2e/foundation.spec.ts-snapshots/foundation-tablet-darwin.png`](../../frontend/e2e/foundation.spec.ts-snapshots/foundation-tablet-darwin.png)
- [`frontend/eslint.config.mjs`](../../frontend/eslint.config.mjs)
- [`frontend/next.config.mjs`](../../frontend/next.config.mjs)
- [`frontend/package-lock.json`](../../frontend/package-lock.json)
- [`frontend/package.json`](../../frontend/package.json)
- [`frontend/playwright.config.ts`](../../frontend/playwright.config.ts)
- [`frontend/postcss.config.mjs`](../../frontend/postcss.config.mjs)
- [`frontend/scripts/capture.mjs`](../../frontend/scripts/capture.mjs)
- [`frontend/src/app/api/v1/health/[check]/route.test.ts`](../../frontend/src/app/api/v1/health/%5Bcheck%5D/route.test.ts)
- [`frontend/src/app/api/v1/health/[check]/route.ts`](../../frontend/src/app/api/v1/health/%5Bcheck%5D/route.ts)
- [`frontend/src/app/icon.svg`](../../frontend/src/app/icon.svg)
- [`frontend/src/app/layout.tsx`](../../frontend/src/app/layout.tsx)
- [`frontend/src/app/page.tsx`](../../frontend/src/app/page.tsx)
- [`frontend/src/app/providers.tsx`](../../frontend/src/app/providers.tsx)
- [`frontend/src/components/navigation.tsx`](../../frontend/src/components/navigation.tsx)
- [`frontend/src/components/ui/button.tsx`](../../frontend/src/components/ui/button.tsx)
- [`frontend/src/components/ui/card.tsx`](../../frontend/src/components/ui/card.tsx)
- [`frontend/src/components/ui/feedback.tsx`](../../frontend/src/components/ui/feedback.tsx)
- [`frontend/src/components/ui/input.tsx`](../../frontend/src/components/ui/input.tsx)
- [`frontend/src/features/foundation/care-network.tsx`](../../frontend/src/features/foundation/care-network.tsx)
- [`frontend/src/features/foundation/system-status.test.tsx`](../../frontend/src/features/foundation/system-status.test.tsx)
- [`frontend/src/features/foundation/system-status.tsx`](../../frontend/src/features/foundation/system-status.tsx)
- [`frontend/src/lib/health.test.ts`](../../frontend/src/lib/health.test.ts)
- [`frontend/src/lib/health.ts`](../../frontend/src/lib/health.ts)
- [`frontend/src/lib/utils.ts`](../../frontend/src/lib/utils.ts)
- [`frontend/src/styles/globals.css`](../../frontend/src/styles/globals.css)
- [`frontend/src/test/setup.ts`](../../frontend/src/test/setup.ts)
- [`frontend/tsconfig.json`](../../frontend/tsconfig.json)
- [`frontend/vitest.config.ts`](../../frontend/vitest.config.ts)

</details>
