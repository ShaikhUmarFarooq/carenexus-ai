# Architecture decision register

The founding product brief and recorded owner decisions establish the approved direction. A decision here describes intent and carries no claim of implementation, testing or clinical validation. See the [system architecture](SYSTEM_ARCHITECTURE.md) for the flows these choices support.

| Status | Meaning |
| --- | --- |
| Approved | Required by the product brief or explicitly accepted in a later review. |
| Proposed | A candidate implementation that still needs review. |
| Open | A choice with unresolved requirements or trade-offs. |
| Future | Deferred scope with no current delivery commitment. |

## Approved decisions

| ID | Decision | Consequence for implementation and review |
| --- | --- | --- |
| ADR-001 | Use a modular monolith with PostgreSQL and a PostgreSQL-backed persistent job worker. | Booking and related writes can share a transaction. Keep module responsibilities clear and monitor job contention with interactive work. Avoid unnecessary microservices. |
| ADR-002 | Use Next.js App Router, TypeScript, Tailwind CSS, customized shadcn/ui, Motion, Lucide and TanStack Query across the four interfaces. | Share [design tokens and interaction patterns](../design/DESIGN_SYSTEM.md). UI visibility cannot grant permission. |
| ADR-003 | Use Python, FastAPI, Pydantic, SQLAlchemy and Alembic. | Validate inputs at application boundaries. Evolve the PostgreSQL schema through reviewed migrations and exercise database invariants against PostgreSQL. |
| ADR-004 | Require valid authenticated server-side sessions for protected interactive requests. Use HttpOnly cookies, Argon2id, CSRF protection and role-based authorization. Workers use a restricted service identity. Enforce resource access and consent at each protected operation. | Expire and revoke sessions without automatically cancelling authorized reminders. Test cross-patient denial and recheck current permissions and consent on every job attempt. |
| ADR-005 | Prevent double-booking with transactions and database constraints. | Availability checks alone can race. Test concurrent reservations, cancellation and rescheduling, including rollback when the replacement slot is taken. |
| ADR-006 | Require authenticated doctor approval, immutable issued prescription versions, downloadable PDFs and privacy-preserving public QR verification. | Approval must correspond to the content issued. Public verification cannot disclose private information. Test stale approval, unauthorized download and attempts to overwrite an issued version. |
| ADR-007 | Use LangGraph, a provider-independent adapter, controlled tools, structured outputs, curated RAG, human review and auditable execution. Keep critical operations deterministic. | Each tool authorizes its own work. Test unsupported claims, rejected actions and model outages. AI may never independently diagnose, prescribe, change a dose or issue a prescription. |
| ADR-008 | Use Docker Compose, GitHub Actions, Pytest, Vitest and Playwright. Provide structured logs, audit events and privacy-preserving AI traces. | Preserve actual run evidence. Exercise failure paths with synthetic data. Exclude secrets and sensitive payloads from logs, traces and shared artifacts. |

**2026-12-19 · [CN-003](../../codex-evidence/lifecycle/CN-003-foundation-corrections.md).** The owner clarified ADR-001 and ADR-004 so reminders can outlive a browser session without bypassing current permissions. Jobs must be idempotent, prevent duplicate notifications and produce privacy-preserving audit events. ADR-010 proposes one implementation of these obligations.

## Proposed implementation choices

| ID | Candidate and rationale | Trade-off and review check |
| --- | --- | --- |
| ADR-009 | Keep module-owned writes behind shared application operations. Have HTTP routes, jobs and agent tools use those operations. | This reduces duplicated policy checks but requires discipline at module boundaries. Trace a protected operation from each entry point and demonstrate equivalent denials. |
| ADR-010 | Insert job records with the business transaction. Use expiring leases, bounded retries and a durable delivery key per reminder occurrence. | A lease alone cannot prevent a second send after a crash. Reconcile uncertain outcomes or guarantee safe replay with the same key. Hold unresolved attempts for review. Test concurrent claims and interruption after provider acceptance. |
| ADR-011 | Put an opaque verification reference in the QR code. Serve a minimal status from a dedicated public operation. Require separate authorization for every PDF retrieval. | A copied reference may be replayed. Review public disclosure, abuse controls, expiry, revocation, caching and log redaction. Define what verification proves before choosing its wording. |

## CN-004 implementation choices · 22 December 2026

The owner authorized Milestone 1. The following choices implement the approved architecture within that scope. They can be reviewed independently of the proposed domain mechanics above.

| Choice | Reason and boundary |
| --- | --- |
| Separate frontend and backend workspaces, root Compose | npm and uv own their respective lockfiles. The same PostgreSQL-backed application serves the health routes. No new domain service or job runner is needed. |
| Node 24 LTS and npm 11, Next.js 16, React 19, strict TypeScript and Tailwind 4 | Use a supported [Node LTS](https://nodejs.org/en/about/previous-releases) line in Compose and CI and a [supported Next.js major](https://nextjs.org/support-policy). The host build also ran on Node 26. Self-hosted Fontsource packages avoid runtime font requests. The [npm lock](../../frontend/package-lock.json) pins the dependency graph. |
| Python 3.12, uv, FastAPI, Pydantic 2 and SQLAlchemy 2 | The managed interpreter matches the [supported Python minor](https://devguide.python.org/versions/) in the container. Psycopg 3 serves both asynchronous readiness and synchronous Alembic migrations. See the [uv lock](../../backend/uv.lock). |
| PostgreSQL 17 on Debian Bookworm | A [supported major](https://www.postgresql.org/support/versioning/) shared by development and integration tests. Compose uses a persistent project volume. Migration rollback tests use isolated disposable storage. Image tags allow patch updates, so runtime patch versions can change between rebuilds. |
| Same-origin browser requests | A server-only API origin keeps the browser configuration independent of Compose DNS. Only validated health verdicts cross the proxy. Revisit the authorization boundary before adding protected operations. |

## Open decisions and review points

| Decide before | Question | Evidence needed |
| --- | --- | --- |
| Identity and access | How are administrators provisioned, doctors verified and access withdrawn? How are session expiry, consent scope, duration and revocation represented? | An actor, resource and purpose matrix covering revocation during an active session or queued job. |
| Scheduling | Are slots fixed or variable? Which resources must be protected across clinics, time zones and cancellations? | Examples of allowed and conflicting bookings, the matching constraint design and a concurrent rollback test plan. |
| Prescriptions and records | What constitutes approval, correction, supersession or revocation? What can a verifier learn? How are PDFs stored or regenerated? | An approved state diagram, public response fields, access rules and a retention policy. |
| Reminders | Which channels meet the no-duplicate requirement, and how will they handle preferences, local time and uncertain delivery outcomes? | A consent-aware delivery contract and failure cases for stale jobs, concurrent retries and provider outages. |
| Agent integration | Which models, providers, context policies, sources and evaluation thresholds are acceptable? | Review data handling and source provenance. Evaluate grounding, denied tools, human approval and outage behavior using synthetic cases. |
| Deployment | Where will the demo run and who can inspect, retain or delete each class of operational data? | A deployment and recovery plan, access and retention decisions, and redaction checks. Any real clinical use needs a separate review. |

## Future scope and changes

Optional agents remain deferred as described in [MVP scope](../product/MVP_SCOPE.md). Revisit service separation only if measured operational or ownership constraints warrant it.

For later reviews, preserve existing IDs. Record the actual date, rationale, scope and review evidence when a proposal is accepted or an open question is resolved. Link any replacement decision to its predecessor. Track implementation and verification separately in the [evidence pack](../../codex-evidence/README.md).

## CN-005 local implementation · ADR-004

Retain the draft's 12-hour absolute expiry. Store SHA-256 digests of random session tokens. Login replaces the presented session. PostgreSQL revokes all sessions on role, verification, active status or password hash changes. Login locks and rechecks the account after Argon2id verification to serialize issuance with those updates. Keep administrator creation in an interactive operator command with no promotion path. These are local choices pending deployment review.

## CN-006 · Browser account access

Extend the server-side Next.js relay to fixed authentication paths and methods. Forward only the expected cookies and CSRF header with JSON writes. Preserve separate Set-Cookie values and disable caching. FastAPI retains all authorization decisions. The browser obtains a fresh CSRF value before each write, then restores identity through the current-user endpoint. Registration and login remain separate server operations so a failed login does not require another registration.

## CN-007 local choices · internal verification

The owner authorized administrator review. For this synthetic build only, private availability is the sole privilege gated on internal approval. A complete submission is required for a decision. An approved doctor who submits changes returns to pending. Rejected profiles can be corrected. Suspended profiles require administrator reopening. Account access remains a separate switch.

Keep whole INR fees and 30-minute private slots displayed in Asia/Kolkata, persisted as absolute instants on a half-hour grid. Remove slots on suspension, disabling or profile resubmission. Revisit this rule before introducing booking dependencies. Require a fresh decision on authorization and consent before exposing clinical or directory operations.

## CN-008 · ADR-005 implementation choices

Use fixed 30-minute slots on the IST half-hour grid. Existing private rows default to unpublished. An approved doctor opts into the public demo by publishing a slot. Remove the listing on suspension, disabling or profile resubmission. Block profile edits while confirmed visits remain. Administrative restrictions cancel affected confirmed appointments and preserve history. Cancellation releases future capacity. Rescheduling keeps the same provider, fee and reference.

Time rules for this local build allow either participant to cancel before the start, the doctor to complete from the start, and the doctor to mark no-show after the full slot. Patients may review their own completed visit once. Only counts and mean ratings appear publicly. No clinical permissions follow from these transitions.

## CN-009 local decisions · ADR-006 and ADR-011

Use an append-only draft snapshot per save. The doctor approves a specific latest snapshot under the completed visit lock. Release, daily medication schedules and audit event commit together. A later release supersedes earlier unrevoked releases permanently. Revocation records a fixed reason and takes precedence over supersession. Version labels use draft revision numbers, so releases may skip numbers. No previous version reactivates. Render PDFs on demand from the same snapshot. Keep local synthetic history until the development database is retired. Production retention and trust policy remain open.

## CN-010 local decisions

Use LangGraph for one bounded patient intent decision followed by zero or one allowlisted read tool. Keep prompts in memory and disable graph tracing. The optional provider may classify synthetic cues only. Reject unvalidated output and never use generated text for clinical content. Keep answers tied to authorized projections and explicitly entered instructions.

Use a worker with an independent random capability, no database credentials and no interactive session. It can ask the backend to process a due batch but cannot supply an actor, schedule or notification payload. Store delivery and the terminal job outcome in a single transaction. A patient preference grant covers future valid schedule occurrences. Doctor history sharing is independent.

## CN-011 release rehearsal

Reserve authentication attempts in PostgreSQL before password hashing so limits survive API restarts. Keep transient counters separate from session validity. Use the existing restricted tick for bounded cleanup. Configure one canonical origin on both servers for browser writes and generated QR links. Keep database and API ports private in the release override. See [hosting prerequisites](../RELEASE.md).
