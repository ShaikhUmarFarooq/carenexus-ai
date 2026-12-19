# 01 · Understand the assignment

**2026-12-19 · Source** — the project owner's pasted CareNexus AI brief in the founding Codex session. This entry summarizes the assignment and inspection without copying personal filesystem paths.

## What the owner authorized

Inspect first and report unexpected repository contents before writing. Prepare 15 foundation files covering project guidance, product scope, design, architecture, security, sequencing and genuine evidence. Stop for review before application scaffolding.

Do not install dependencies, start servers, create placeholder functionality, make purchases, configure paid services, create remote repositories, commit, push or change files outside the project.

## What the product must preserve

- Connect the journey before, during and after a consultation across public discovery, patient, doctor and administrator interfaces.
- Keep scheduling, protected access and doctor-controlled issuance deterministic. Preserve immutable issued versions and separate public verification from private documents.
- Constrain the three mandatory assistants to authorized, grounded work with human approval. No independent diagnosis, prescribing, dose changes or issuance. Optional agents remain future scope.
- Use synthetic records only. Maintain the approved visual system without depictions of people. Make no claim of clinical validation or certification.

See the [product vision](../../docs/product/PRODUCT_VISION.md), [PRD](../../docs/product/PRD.md) and [architecture decisions](../../docs/architecture/ARCHITECTURE_DECISIONS.md) for the detailed direction.

## Initial repository inspection

Before edits, the working directory was the Git root. The directory listing contained only Git metadata. The branch was `main` with no commits. No tracked, untracked or ignored project files, configured remotes or existing project instructions were found. There was no unexpected content to reconcile.

The inspection used `pwd`, `ls -la`, `git rev-parse --show-toplevel`, `git status --short --branch --untracked-files=all`, `git ls-files`, untracked and ignored file listings, `git remote` and a search for `AGENTS.md`. An empty search had no matches.

## Local development environment observed before edits

| Area | Observation |
| --- | --- |
| Platform | macOS 26.6.2, arm64, zsh 5.9 |
| Source control | Git 2.55.0 and GitHub CLI 2.101.0. No remote or authentication operations were needed. |
| JavaScript | Node.js 26.14.0. Local package manifests reported npm 11.21.3 and pnpm 11.25.0. The pnpm command resolved to a Codex runtime fallback. |
| Python | System `python3` reported 3.9.6 with pip 21.2.4. uv 0.13.7 was available. A uv-managed interpreter directly reported Python 3.12.16. The bare `python` command was absent from PATH. |
| Database and containers | `psql`, `pg_isready`, `docker`, `docker-compose` and `podman` were absent from PATH. No database connection or container runtime was tested. |
| Checks | `pytest`, `vitest`, `playwright` and `markdownlint` were absent from PATH. No project manifests or test harnesses existed. |

Used platform and version queries, `command -v`, local package metadata and direct interpreter inspection. An initial shell wildcard found no matching Homebrew PostgreSQL path. A subsequent directory check identified the additional uv-managed Python runtime. These observations are specific to this shell. They establish neither system-wide absence nor compatibility with future project dependencies.

## Questions carried forward

Review the proposed [competition scope](../../docs/product/MVP_SCOPE.md) and [implementation sequence](../../docs/DEVELOPMENT_ROADMAP.md). Choose the runtime and local database setup before scaffolding. Resolve verification, consent, booking, prescription, reminder and model policies at their respective review points. See [02 · Plan](02-plan.md).
