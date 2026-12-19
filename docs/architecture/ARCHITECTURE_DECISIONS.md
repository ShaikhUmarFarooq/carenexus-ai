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

## Open decisions and review points

| Decide before | Question | Evidence needed |
| --- | --- | --- |
| Scaffolding | Which runtime versions, package managers, lockfiles, repository layout and local PostgreSQL setup should be used? | A compatible local and CI toolchain, a reproducible setup path and approval to scaffold. |
| Identity and access | How are administrators provisioned, doctors verified and access withdrawn? How are session expiry, consent scope, duration and revocation represented? | An actor, resource and purpose matrix covering revocation during an active session or queued job. |
| Scheduling | Are slots fixed or variable? Which resources must be protected across clinics, time zones and cancellations? | Examples of allowed and conflicting bookings, the matching constraint design and a concurrent rollback test plan. |
| Prescriptions and records | What constitutes approval, correction, supersession or revocation? What can a verifier learn? How are PDFs stored or regenerated? | An approved state diagram, public response fields, access rules and a retention policy. |
| Reminders | Which channels meet the no-duplicate requirement, and how will they handle preferences, local time and uncertain delivery outcomes? | A consent-aware delivery contract and failure cases for stale jobs, concurrent retries and provider outages. |
| Agent integration | Which models, providers, context policies, sources and evaluation thresholds are acceptable? | Review data handling and source provenance. Evaluate grounding, denied tools, human approval and outage behavior using synthetic cases. |
| Deployment | Where will the demo run and who can inspect, retain or delete each class of operational data? | A deployment and recovery plan, access and retention decisions, and redaction checks. Any real clinical use needs a separate review. |

## Future scope and changes

Optional agents remain deferred as described in [MVP scope](../product/MVP_SCOPE.md). Revisit service separation only if measured operational or ownership constraints warrant it.

For later reviews, preserve existing IDs. Record the actual date, rationale, scope and review evidence when a proposal is accepted or an open question is resolved. Link any replacement decision to its predecessor. Track implementation and verification separately in the [evidence pack](../../codex-evidence/README.md).
