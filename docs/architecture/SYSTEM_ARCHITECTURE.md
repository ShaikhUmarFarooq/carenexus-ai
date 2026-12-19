# CareNexus AI system architecture

This document describes the target system. The foundation contains documentation only. The [decision register](ARCHITECTURE_DECISIONS.md) separates approved constraints from proposals and open choices. The [PRD](../product/PRD.md) defines the user journeys and the [security requirements](../security/SECURITY_REQUIREMENTS.md) govern every path.

## Approved architecture

CareNexus AI is a modular monolith. The backend owns clinical and scheduling rules. A patient or doctor must be able to complete critical work when every model and retrieval service is unavailable. Development and competition demonstrations use synthetic records only.

| Boundary | Approved responsibilities and technology |
| --- | --- |
| Web | Public discovery, patient, doctor and administrator interfaces. Next.js App Router, TypeScript, Tailwind CSS, customized shadcn/ui, Motion, Lucide and TanStack Query. Follow the [design system](../design/DESIGN_SYSTEM.md). |
| Application | Python and FastAPI expose the backend. Pydantic validates data, SQLAlchemy handles persistence and Alembic manages migrations. Server-side sessions use HttpOnly cookies, Argon2id password hashing and CSRF protection. Protected operations enforce role, resource access and consent. |
| Persistence and jobs | PostgreSQL stores application data and backs a persistent job worker. Transactions and database constraints protect booking integrity. |
| Assistance | LangGraph coordinates restricted tools, a provider-independent LLM adapter and curated retrieval-augmented generation (RAG). Every tool authorizes its own operation. |
| Engineering and operations | Docker Compose, GitHub Actions, Pytest, Vitest and Playwright. Structured logs, audit events and privacy-preserving AI traces support distinct review needs. |

### Approved authorization for interactive requests and jobs

Every protected interactive request requires a valid authenticated user session. Background workers authenticate with a restricted service identity scoped to the job. They never require or reuse a patient's login session. Logout or session expiry alone leaves previously authorized reminders in place.

Before processing each job, including retries, and again immediately before dispatch, check current permissions, account restrictions, consent, prescription status, schedule validity, cancellation and notification preferences as applicable. Consent withdrawal, prescription revocation, an applicable account restriction or reminder cancellation must block further affected work. If authorization is uncertain, stop without sending.

Jobs must be idempotent. Concurrent claims, retries and restarts must never generate duplicate notifications for the same reminder occurrence. Record privacy-preserving audit events for authorization decisions, suppression and delivery outcomes under the [security requirements](../security/SECURITY_REQUIREMENTS.md).

## Proposed runtime and ownership

The API and worker share domain code and migrations. The modules below keep related writes in one database transaction. Requirement IDs refer to the [PRD](../product/PRD.md).

```text
Browser ──► Next.js interfaces ──► FastAPI ──► application modules ──► PostgreSQL
                                     │                 ▲                  ▲
                                     │                 │                  │
                                     └─► LangGraph ──► authorized tools   │
                                             │                            │
                                             └─► curated retrieval        │
                                                 and model adapter        │
                                                                          │
         Worker ──► same application modules for execution                 │
            └────────────────── claim and complete durable jobs ───────────┘
```

| Module | Requirements | Owns | Example boundary |
| --- | --- | --- | --- |
| Identity and access | P01, Q01 | Accounts, roles, sessions and consent grants | Derive the interactive actor from the session and authenticate workers separately. A supplied patient ID cannot establish access. |
| Directory and verification | P02, P03 | Doctor profiles, clinic affiliations and administrator verification decisions | Publish eligible discovery fields separately from private verification material. |
| Scheduling | P04 | Availability and appointment transitions | Validate eligibility and claim capacity in one transaction. |
| Consultations and records | P05, P08 | Encounters, clinician-entered notes and patient history | Select the authorized subset before returning history or preparing model input. |
| Prescriptions | P06, P07 | Drafts, doctor approval, immutable versions and verification state | Authorize PDF downloads separately from public verification. |
| Medication management | P09 | Schedules, reminder preferences and adherence entries | Reference the exact issued version. A tracking entry cannot change the prescription. |

Call the owning module to change its data. Keep authorization in the operation itself so HTTP handlers, background jobs and AI tools cannot bypass it. Recheck current authority and consent when delayed work executes. Separate public and protected responses. Scope private caches to the active identity and clear them on logout or account change.

## Proposed transaction and failure paths

### Booking, cancellation and rescheduling

1. Treat availability as a snapshot. On confirmation, resolve the actor, check permission and consent, and validate current provider eligibility and capacity.
2. Within a transaction, reserve capacity and write the appointment. Enforce active occupancy with a database constraint. For fixed slots, uniqueness can cover the occupied provider slot. For variable durations, exclude overlapping active intervals for the same provider across clinics. The time model remains open.
3. On conflict, roll back and return a recoverable availability error. A failed reschedule retains the original booking. A successful move releases the old capacity and claims the replacement atomically. Cancellation releases capacity in the same transaction as the status change.
4. Store any required follow-up job with the successful change. Recheck the appointment version before sending a reminder. Competing requests, retries and stale reminders need tests against PostgreSQL.

### Consultation, issuance and verification

1. Restrict the workspace to an authorized doctor and the permitted encounter. Keep generated documentation in review until the doctor accepts or edits it.
2. At issuance, verify the authenticated doctor's eligibility, access, consent and explicit approval of the exact draft revision. Reject stale approvals. Record the issued snapshot and approval event atomically. Retrying the same approval must not create another issuance.
3. Preserve issued content. A correction would require a separately approved version linked to its predecessor. Keep lifecycle events separate so a status change cannot rewrite the original.
4. Authorize each PDF request against its issued version. A proposed public QR lookup uses an opaque reference and returns only a verification status. It provides no authority to read a record or download a PDF. The disclosure contract and handling of superseded versions remain open.

### Reminders and adherence

Create durable work from an eligible schedule. Check the due time and current source version alongside the approved authorization checks. Reserve one durable delivery record per reminder occurrence in PostgreSQL. Keep its opaque delivery key stable across claims and retries. Skip completed occurrences. Recheck eligibility before every send.

If a provider may have accepted a request before a timeout or crash, reconcile its status or use a provider guarantee that replaying the same key cannot send twice. Otherwise hold the attempt for review. Bound retries for confirmed transient failures and surface exhausted retries. Keep delivery separate from patient-reported adherence. A sent reminder cannot establish that medication was taken.

## Approved agent roles and proposed controls

All three agents (A01–A03) are required. AI must never independently diagnose, prescribe, change dosage or issue a prescription. Tool restrictions, structured outputs, appropriate human approval and auditable execution are mandatory.

| Approved agent and purpose | Proposed tool and review boundary | Path without AI |
| --- | --- | --- |
| Care Navigation Agent assists provider discovery, availability search and appointments | Read eligible listings and availability. Present an appointment proposal for patient confirmation. The scheduling module rechecks all conditions at execution. | Search and manage appointments directly. |
| Doctor Copilot Agent summarizes authorized history and structures doctor-entered information | Read only the permitted encounter context. Return a draft linked to its sources. The doctor reviews before saving. No issuance tool. | Read permitted records and write notes directly. |
| Medication Assistant Agent explains instructions from the patient's prescription | Read only an authorized issued version and relevant curated references. Flag missing or conflicting information for clinician clarification. No medication edits. | View the issued instructions, schedule and tracking controls. |

**Proposed execution sequence.** Bind the actor and purpose on the server. Authorize retrieval before selecting the minimum context. Treat retrieved text and model output as untrusted data. Validate structured output, check source support and reject unsupported claims. A proposed action needs appropriate confirmation tied to its exact details. Reauthorize within each tool, including after confirmation. Deny unknown tools and invalid arguments. No model receives direct database access.

**Proposed evidence and recovery.** Record a correlation ID, operation, decision, outcome and timing. Keep raw prompts, retrieved records, tokens and model responses out of routine telemetry. On timeout, refusal, invalid output or missing sources, stop the automated step and preserve access to the direct workflow. Never report an action as successful without confirmation from its owning module.

## Future scope

The Treatment Adherence Agent, Medical Memory Agent and Safety and Governance Agent are optional. Authorization, consent, safety checks and auditing remain mandatory even if none of these agents ships. See the [roadmap](../DEVELOPMENT_ROADMAP.md) for sequencing.
