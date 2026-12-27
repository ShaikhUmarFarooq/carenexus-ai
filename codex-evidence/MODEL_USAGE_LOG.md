# Model usage log

Record only what was observable during an engineering session. This log concerns development tooling. The product's future provider and model choices remain [open](../docs/architecture/ARCHITECTURE_DECISIONS.md).

## 2026-12-19 · Documentation foundation

| Field | Observation |
| --- | --- |
| Assignment | Interpret the owner-supplied founding brief, inspect the local repository and environment, and prepare the requested documentation and ignore rules. |
| Tool and model information | Codex, identified in the session as based on GPT-6. The exact serving model ID and revision were not independently verified. |
| Selection | Used the ongoing Codex session. No model switch, comparative benchmark or explicit model override was requested for the parallel tasks. No cost, token or performance figures were collected. |
| Division of work | Codex delegated separate drafting tasks for product requirements, architecture and design. The coordinating session handled inspection, repository guidance, security, sequencing, evidence and integration review. |
| Rationale | The brief supplied the product direction. Parallel drafting separated distinct documents. Local Git, shell and arithmetic checks provided direct evidence for repository state, tool availability, ignore behavior and color contrast. |
| Output and limits | [Understanding](lifecycle/01-understand.md) and [foundation record](lifecycle/02-plan.md). No product agent was integrated or evaluated. No application tests, deployments or model-provider setup were performed. |

## 2026-12-19 · CN-002 and CN-003

The correction request identifies the earlier read-only audit as CN-002 and this documentation work as CN-003. Both used Codex. The exact serving model and revision were not independently verified. CLI versions observed during the audit identify installed tools only.

| Session | Observed use and rationale | Evidence |
| --- | --- | --- |
| CN-002 | Codex inspected files, Git state, local versions and prior change records. An independent read-only review checked requirements against the brief. The change records helped reconcile the different file counts. | [Audit findings and limits](lifecycle/CN-002-foundation-audit.md) |
| CN-003 | Codex edited the foundation specifications and evidence. A separate drafting task covered the worker architecture and security documents. The coordinating session checked the combined changes against the original files and owner instructions. | [Corrections and verification](lifecycle/CN-003-foundation-corrections.md) |

## 19–22 December 2026 · CN-004

| Field | Observation |
| --- | --- |
| Assignment | Build and verify the owner-authorized local application foundation after the documentation review. |
| Attribution | The session identified Codex as based on GPT-6. Exact serving model, revision and reasoning effort were not independently verifiable. No model comparison or manual model selection was recorded. |
| Division of work | Parallel Codex tasks covered the FastAPI workspace, Compose and CI, the health client and browser tests, and component tests. An independent read-only review flagged the unused input's low-contrast border. The coordinating session integrated the changes, created the branded screen and original SVG artwork, corrected the border and reviewed the combined result. |
| Tools and purpose | Repository inspection and dependency documentation informed the toolchain. Shell commands, Docker, PostgreSQL and test runners verified the implementation. Playwright captures and direct image inspection informed layout changes and distinguished the two real service outages. |
| Limits | See [CN-004 commands, images and observed outcomes](lifecycle/CN-004-application-foundation.md). There was no product AI integration, paid API configuration, hosted workflow run, public deployment or new commit. Owner review of this increment is pending. |

## How to extend this log

For each later session, record the date, task, available model label and its source, actual selection or switch, observed rationale, capabilities used, linked outcome and checks. Mark unavailable details as unknown. Attribute human review separately. Do not infer a runtime model from a product name, an output style or a planned configuration.

## CN-005 · 2026-12-27

Codex (GPT-6 per session instructions, exact runtime variant unknown) inspected partial work, implemented backend authentication and reviewed results with shell tools, Docker, PostgreSQL, Alembic, Ruff and Pytest. Consulted OWASP password storage and CSRF guidance. No model switch observed. See [checks and limits](lifecycle/CN-005-auth.md).

## CN-006 · 2026-12-27

Codex (GPT-6 per session instructions, exact runtime variant unknown) implemented the public site and authentication client. Imagegen created two non-human decorative assets. Shell checks, Docker, Chrome, Playwright, axe, Vitest and Pytest verified the work. Reviewed screenshots directly and in contact sheets. No model switch observed. See [evidence](lifecycle/CN-006-public-identity.md).

## CN-007 · 2026-12-27

Codex (GPT-6 per session instructions, runtime variant unknown) extended the current repository with role portals and internal review. Used shell tools, local Compose, PostgreSQL, Alembic, Pytest, Ruff, Next.js, Vitest, Chrome, Playwright and axe. Reused the CN-006 artwork. Inspected rendered screens directly and in contact sheets. No model switch observed. See [observations and limitations](lifecycle/CN-007-portals.md).

## CN-008 · 2026-12-27

Codex (GPT-6 per session instructions, runtime variant unknown) implemented P03/P04 and appointment-linked reviews. Used shell tools, Docker Compose, PostgreSQL, Alembic, Ruff, Pytest, Next.js, Vitest, Playwright, Chrome and axe. Inspected screenshots directly and in contact sheets. No model switch observed. [Checks, fixes and limits](lifecycle/CN-008-visits.md).

## CN-009 · 2026-12-27

Codex (GPT-6 per session instructions, runtime variant unknown) continued the local uncommitted project and resumed from existing changes. Used repository inspection, shell edits, uv, Ruff, Pytest, Docker Compose, PostgreSQL 17, Alembic, ReportLab, qrcode, pypdf, ZXing, TypeScript, Prettier, Next.js, ESLint, Vitest, Playwright, Chrome, axe and local screenshot review. See [implementation and verification](lifecycle/CN-009-records.md). No product model, AI agent, real medical data, remote QR service, hosted deployment or commit.

## CN-010 · 2026-12-27

Codex (GPT-6 per session instructions, exact runtime variant unknown) implemented the three requested patient agents, LangGraph routing, PostgreSQL jobs and in-app medication tracking. Used shell, uv, Docker Compose, PostgreSQL 17, Alembic, Pytest, Ruff, npm, Prettier, Next.js, ESLint, TypeScript, Vitest, Playwright, Chrome, axe and screenshot review. The application ran locally with no LLM endpoint configured. Provider contract tests use controlled doubles. No paid inference, external AI request or publication. See [sanitized observations](lifecycle/CN-010-assistance.md).

## CN-011 · 2026-12-27

Codex (GPT-6 per session instructions, exact runtime variant unknown) reviewed the release, edited application code and documentation, and ran local checks using shell, Docker Compose, PostgreSQL, Alembic, Ruff, Pytest, npm, Next.js, Vitest, Playwright, Chrome, axe, OpenSSL and screenshot review. Inspected Sites hosting capabilities read-only. No live application LLM was configured. Controlled provider responses and deterministic execution are separated in the [release record](lifecycle/CN-011-release.md).

## CN-012 · 2026-12-27

Codex (GPT-6 per session instructions, exact runtime variant unknown) prepared the local competition repository. Used Git, shell, Python, Node, Sharp, Docker Compose and the existing local TLS probe. See the [repository review](lifecycle/CN-012-repository.md). No product inference, upload or hosting activity.
