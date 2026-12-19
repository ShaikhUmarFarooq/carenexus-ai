# Working on CareNexus AI

These instructions apply throughout this repository. Read the [README](README.md), the [roadmap](docs/DEVELOPMENT_ROADMAP.md) and the documents for the requested area before editing. Check for more specific instructions in the directories you touch.

## Work one increment at a time

1. Inspect the working tree, branch, relevant files and available tooling. Preserve other people's changes. Report unexpected files or conflicts before editing affected paths.
2. Identify the requested outcome, applicable [requirements](docs/product/PRD.md), exclusions and observable checks. Treat **Approved** as binding, **Proposed** as awaiting review, **Open** as undecided and **Future** as deferred. Surface conflicts with safety requirements before proceeding.
3. Pick the smallest coherent change. Keep application work behind the foundation review gate until the owner authorizes scaffolding. A roadmap entry alone never authorizes the next milestone. Make no external, paid or destructive changes without authorization.
4. Implement real behavior within scope. Do not present fixtures, placeholders, mock responses or a planned integration as a working feature. Update relevant requirements, [decisions](docs/architecture/ARCHITECTURE_DECISIONS.md) and tests with the change.
5. Review the diff, verify the result and report remaining limits. Stop at the agreed boundary. Commit or push only when authorized. Keep commits focused and attributable, preserve existing history and never manufacture activity for the competition.

## Preserve the architecture

- Follow the [system architecture](docs/architecture/SYSTEM_ARCHITECTURE.md). Keep a modular monolith, with clear ownership of writes and business rules. Avoid speculative services, generic frameworks and new dependencies without a concrete need.
- Use Next.js App Router and TypeScript with Tailwind CSS, customized shadcn/ui, Motion, Lucide and TanStack Query. Keep secrets and authoritative decisions on the server.
- Use Python, FastAPI, Pydantic, SQLAlchemy, Alembic and PostgreSQL. Validate inputs and outputs. Review migrations for existing data, constraints, rollback or recovery, and concurrent writes. Use persistent PostgreSQL jobs for background work. Design retryable work to avoid duplicate effects.
- Keep critical paths deterministic with AI disabled. Protect bookings with database transactions and constraints. Check eligibility, consent and current state again at the write boundary.

## Protect people and records

- Use **synthetic data only** in development, fixtures, screenshots, prompts, traces and demonstrations. Never paste real medical records, credentials or private identifiers into tools or evidence. Never claim clinical validation or certification.
- Apply the [security requirements](docs/security/SECURITY_REQUIREMENTS.md) to API handlers, downloads, jobs and agent tools. Deny by default. Require a valid authenticated server-side user session for every protected interactive request. Independently verify role, resource access and applicable consent for each protected operation, including every tool call. A hidden button, client-supplied ID or earlier agent authorization proves nothing.
- Run background workers under a restricted service identity. Never reuse a patient's login session. Logout or session expiry alone must not cancel previously authorized reminders. Before processing each job or retry and immediately before delivery, revalidate applicable permissions, consent, account restrictions, prescription status, schedule validity, cancellation state and notification preferences. Block unauthorized work after consent withdrawal, prescription revocation, account restrictions or reminder cancellation. If authorization is uncertain, do not send.
- Make jobs idempotent. Prevent duplicate notifications across retries, concurrent workers and restarts. When delivery is uncertain, retry only if duplicate delivery can be ruled out. Record privacy-preserving audit events for decisions and outcomes without patient details, message content or credentials.
- Use Argon2id, HttpOnly session cookies and CSRF protection. Keep secrets out of source control. Use structured, minimized logs, audit events and privacy-preserving AI traces. Redact at collection and inspect failure paths.
- Keep doctor verification under administrator control. Resolve which privileges require verification before enabling them. Require explicit authenticated doctor approval for the exact prescription issued. Preserve every issued version. Keep QR verification public output free of private medical information. Enforce separate access checks for the PDF.
- Use LangGraph, controlled tools, structured outputs, a provider-independent adapter and curated retrieval for the approved agents. Restrict each tool to the requester's authority and purpose. Validate model outputs, require the applicable human confirmation and audit execution. Treat retrieved text and model suggestions as untrusted.
- **AI must never independently diagnose, prescribe, change dosage or issue a prescription.** Never infer missing clinical facts. When grounding or permissions are missing, stop the affected action and offer a safe manual path. Never let an outage bypass a check.

## Design for a distinctive healthcare product

- **Premium UI/UX is non-negotiable.** Give visual quality at least as much priority as backend and AI functionality. The public landing page and patient, doctor and administrator dashboards must look exceptional, professionally designed and recognizably CareNexus AI.
- Follow the [design system](docs/design/DESIGN_SYSTEM.md). Build an original brand identity through intentional composition, clear visual hierarchy, premium typography, consistent spacing, shared tokens and customized reusable components. Use the approved typefaces, keep clinical details readable and make action labels specific. Reject generic hackathon dashboards, default component-library styling, repetitive layouts, excessive gradients and inconsistent screens.
- **No human imagery** anywhere, including previews and profile avatars. Exclude human photographs, stock images of people, AI-generated humans, human illustrations, profile portraits and 3D human characters. Use abstract non-human graphics, custom non-human SVGs, initials-based avatars, professional icons and actual product interface previews.
- Design responsive, accessible layouts with meaningful micro-interactions and complete loading, empty, success, error and denied states. Preserve input safely after recoverable errors. Make pending actions and irreversible consequences clear. Support keyboard operation, visible focus, readable contrast, reduced motion and narrow screens. Check Hindi text when applicable.
- Before accepting UI changes, review screenshots at desktop, tablet and mobile sizes against [PRD Q04](docs/product/PRD.md). Require visual regression tests for critical user journeys. Use synthetic data, inspect differences and document the reason for any baseline change.

## Verify and leave a record

- Use the repository's documented commands when available. For documentation, check paths, links, consistent decisions, formatting and Git status. Do not invent setup instructions or claim an application test ran before its harness exists.
- Add Pytest coverage for backend rules, authorization, consent and error paths. Use real PostgreSQL integration tests for migrations, racing bookings, immutable versions and worker retries. Use Vitest for frontend behavior and Playwright for cross-role journeys, failure states and responsive layouts. Exercise keyboard access and review rendered screens.
- Test AI boundaries with controlled inputs, including unauthorized tool requests, unsupported claims, malformed outputs and provider failure. Demonstrate the deterministic path separately. A successful model response alone cannot establish safety.
- Check the [evidence guide](codex-evidence/README.md). Record actual tools, known model information, decisions, review findings, failures, fixes and checks. Distinguish observed results from planned checks. Keep evidence sanitized. Report exactly what ran, what did not run and why.
