# Security, privacy and medical safety

The controls below apply to the [product requirements](../product/PRD.md) across all four interfaces. CN-004 implements public local health checks only. It limits proxy destinations, hides exception details, logs a small set of request fields and binds published ports to loopback. See the [HTTP tests](../../backend/tests/test_health.py). Authentication, protected records, clinical workflows, workers and AI tools remain outside this increment.

## Approved boundaries

- **Data and claims** — use synthetic medical records for development and competition demonstrations. Never fabricate clinical facts or present the product as clinically validated or certified.
- **Identity and access** — require a valid authenticated server-side user session for each protected interactive request. Use HttpOnly cookies, Argon2id for passwords, CSRF protection and role-based authorization. Enforce authorization and consent on every protected backend operation. Prevent unauthorized access to patient data.
- **Scheduling** — protect appointments with transactions and database constraints. A stale availability result must never enable double-booking.
- **Prescriptions** — only an authenticated, authorized doctor can approve issuance. Preserve immutable issued versions. A public QR check must never expose private medical information.
- **AI** — independently authorize restricted tools, validate structured outputs, obtain appropriate human approval and make execution auditable. AI must never independently diagnose, prescribe medication, modify dosage or issue prescriptions. Critical business rules must work with AI unavailable.
- **Observability** — use structured logs, audit events and privacy-preserving AI traces. Exclude secrets and sensitive data from logs.

### Approved worker safeguards

- Authenticate workers with a restricted service identity limited to the assigned operation. Never store or replay a patient's session to authorize a job. Logout or session expiry alone must not cancel previously authorized reminders.
- Before processing each job or retry and immediately before sending, revalidate applicable permissions, account restrictions, consent, prescription status, schedule validity, cancellation and notification preferences against current server state. Stop affected work on consent withdrawal, prescription revocation, account restriction, reminder cancellation or any failed or inconclusive check.
- Make jobs idempotent. Concurrent attempts, restarts and retries must never generate duplicate notifications. An uncertain delivery outcome does not authorize another send.
- Record privacy-preserving audit events for authorization decisions, blocked work, duplicate suppression and delivery outcomes. Use restricted references and minimal reason codes. Exclude patient identifiers, contact details, session credentials, clinical content and message bodies.

## Proposed access policy

Apply a default denial until a rule establishes the actor, action, target, purpose and applicable consent. Determine these from trusted server state. Never take a role, owner, approval or consent claim directly from a form, URL, job payload or model. Scope queries before retrieving, exporting or summarizing records. Recheck authority at the time of a mutation or delayed action.

| Actor | Permit only within the approved workflow | Deny even when an identifier is known |
| --- | --- | --- |
| Public visitor | Published directory fields, available slots and the agreed QR status | Appointment holders, private verification material, patient identity, records and PDFs |
| Patient | Own appointments, released records, issued PDFs, schedules, preferences and adherence reports | Other patients' resources, verification decisions and prescription edits |
| Doctor | Authorized encounters and permitted history for a defined care purpose, documentation and explicit approval of a reviewed prescription | Unrelated records, work outside applicable consent, self-verification and edits to issued content |
| Administrator | Doctor verification decisions and the minimum evidence needed for review | Blanket patient chart access, clinical authorship and issuance by virtue of administrator status |
| Worker | A specific authorized job, if its subject, version, eligibility and consent still match | Stale reminders, broad record access and bypassing permissions with service credentials |
| Agent tool | The intersection of the caller's rights, the agent's permitted tools and the confirmed action | Direct database access, expanding scope through retrieved instructions, or signing or issuing prescriptions |

**Proposed consent handling.** Track the subject, permitted party, purpose, data scope, effective period and withdrawal state. Decide explicitly which rule applies to each operation. If required consent is missing, expired, withdrawn or cannot be established, deny access and record the decision. Invalidate stale views and recheck queued jobs and tool calls. Withdrawal must never silently rewrite historical prescriptions.

## Proposed enforcement and failure checks

The following are implementation candidates and acceptance checks for later milestones. Use synthetic actors and data. Exercise direct requests as well as visible UI paths.

| Risk | Control to design | Evidence to collect |
| --- | --- | --- |
| Session theft or unintended writes | Use HTTPS, Secure and HttpOnly cookies, a deliberate SameSite policy, server expiry and revocation. Rotate session identifiers on login or privilege changes. Validate CSRF on state-changing browser requests. Rate-limit authentication. | Reuse a logged-out session, omit the CSRF token, change the requested role and exercise an expired session. Show denial and unchanged state. |
| Record disclosure | Check resource access before serialization, including lists, search, files and exports. Keep private responses out of shared caches. Clear user-specific client state when identity changes. | Switch patients, try another patient's identifiers, withdraw consent during an open consultation and inspect browser history and caches. |
| Racing appointments | Check provider capacity and change the reservation in a single transaction. Protect active occupancy in PostgreSQL. | Run competing requests on independent database connections. Show one success, a recoverable conflict and preservation of the original booking after a failed move. |
| Unapproved or altered issuance | Bind approval to the exact draft revision and authorized doctor. Reject stale revisions and duplicate effects on retry. Prevent overwrites and deletion of issued content. | Attempt issuance as a patient or agent, edit the draft after approval, repeat a submission and try to mutate an issued version. Compare the authorized PDF with the issued snapshot. |
| Disclosure through a QR code | Use an opaque reference with a minimal public response, separate from the authenticated PDF. Exclude identifiers, medication details and record links. Limit repeated lookups and suppress reference values in telemetry and referrers. | Compare valid, changed, unknown and superseded references. Inspect response bodies, headers, redirects and logs. Show the public reference grants no file access. |
| Worker overreach or obsolete reminders | Limit service privileges to the job and apply the approved worker safeguards. Minimize lock-screen content. | Confirm eligible reminders survive logout and expiry. Separately withdraw consent, revoke a prescription, restrict an account, invalidate a schedule, disable notifications or cancel a reminder while queued. Verify no affected send and a sanitized denial event. |
| Duplicate notifications | Track each occurrence durably. If delivery is uncertain, reconcile the outcome or establish that replay cannot duplicate delivery before retrying. | Race workers, restart after provider acceptance and replay a job. Verify at most one notification per occurrence and no sensitive audit fields. Distinguish delivery from reported adherence. |
| Unsafe AI actions | Authorize sources before retrieval. Treat retrieved text as data. Restrict tools and arguments, validate output against sources and bind approval to the precise proposed change. | Use conflicting sources, out-of-scope records, instructions embedded in documents, malformed output and an unavailable provider. Show safe refusal or manual recovery without a prohibited action. |

### Proposed audit and data handling

Separate operational diagnostics, restricted audit records and AI traces. Attribute verification, consent changes, protected access decisions, bookings, approvals, issuance and tool calls through access-controlled audit references. Keep the event type, time, actor reference, resource reference, decision, outcome and correlation ID to the minimum needed for review. Restrict modification and access to the audit trail.

Use an allowlist for diagnostic fields and AI trace metadata such as operation, elapsed time, outcome and policy decision. Exclude passwords, cookies, tokens, QR references, keys, raw prompts, retrieved text, generated answers, health records and identifying details. Apply redaction before export, including exceptions, request URLs and CI artifacts. Inspect failure output with synthetic markers. Never copy raw logs, browser state or unreviewed screenshots into the [evidence pack](../../codex-evidence/README.md).

## Open decisions and future use

Resolve administrator provisioning, verification privileges, consent rules, session lifetime and recovery before opening protected workflows. Set prescription correction and verification semantics before enabling QR checks. Decide reminder channels, model data handling, hosting, retention, backups, access review and incident response before deploying a demonstration. See the [decision register](../architecture/ARCHITECTURE_DECISIONS.md) for review points.

**Future** real-patient use requires a separate clinical, privacy, legal and operational assessment for the intended setting. A competition demonstration cannot establish readiness for that use.

## CN-005 local coverage

[Authentication tests](../../backend/tests/test_auth.py) exercise session, role and CSRF controls. Anonymous writes require a random cookie and matching custom header. Signed-in writes require a header derived from the session secret. Keep the API same-origin and do not allow untrusted credentialed origins. Cookies use HttpOnly and SameSite Strict, with Secure and the host prefix enabled by default. The loopback HTTP preview is an explicit exception. Review rate limits, duplicate-address disclosure, recovery, expired session cleanup and audit retention before external exposure.

## CN-007 enforcement

The server derives the actor and self-service target from the active session. Only administrators can change review state or manage non-administrator access. Account management exposes a name, role, restricted reference, revision and access state. Doctor review includes submitted practice details. Clinical records remain unavailable. Session privacy revokes all other sessions.

Audit events record restricted references, server time, action, revision and a bounded reason code. The API offers no edit or delete operation. A database trigger rejects changes to the trail. The administrator view shows the 100 most recent administrative actions. A privileged database operator is outside that protection. Deployment still requires a restricted database identity, retention policy and independent access review.

## CN-008 scheduling access

The directory excludes account identifiers, registration numbers, emails, patient details, private slots and review text. Listing IDs are public references. Knowing a reference, slot or appointment ID does not confer authority. Protected writes still require the active session, role, CSRF check and scoped database operation. The doctor schedule shows the linked patient name for non-cancelled visits only. Administrators have no participant schedule access. External directions open only on request and use public clinic details. Internal approval is a demonstration decision with no license assurance.

## CN-009 local access rules

Only active participants can access their own completed visit. The assigned doctor also needs current internal approval. Drafts are doctor-only. The patient can share one valid released version, including its notes, with another approved treating doctor for an open appointment. Scope binds the patient, exact release, appointment and selected slot. Require a fresh grant after rescheduling. Access ends on withdrawal, slot end, loss of eligibility, appointment closure or invalidation of that version. No delegated export or editing. A grant never expands the administrator role. Previously viewed or downloaded copies cannot be recalled.

Generate an independent 32-byte random verification reference. Keep it in a URL fragment and POST it in the body without cookies. Return only valid, superseded, revoked or unknown. A local process caps well-formed lookups at 120 a minute. Production requires distributed abuse controls and a trusted HTTPS origin. Never include clinical content or QR material in diagnostic or audit events.

## CN-010 boundaries

Use a separate random worker credential in the local environment. Reject cookies on the internal operation. The Next.js relay exposes no tick route. Lock patient, clinician and visit state and check eligibility and consent on every attempt and immediately before insertion. Suppress stale, invalid, cancelled, reported, pre-consent or pre-issuance doses. Deny inactive accounts and unapproved doctors. Keep in-app text generic. Use only synthetic demonstrations.

The assistant accepts at most 480 characters and 15 completed requests per patient per minute, serialized by the existing authenticated write lock. Doctor discovery, released-version retrieval and schedule reads each reauthorize. No caller-supplied owner IDs. Do not allow a provider to construct queries, actions, clinical facts or authorization decisions. Trace only route, tool, mode, outcome, time and restricted opaque references.

## CN-011 release controls

Enforce 12-hour expiry on access regardless of cleanup. A restricted tick can remove up to 250 expired sessions and 250 expired attempt windows, skipping locked rows. Count accepted authentication attempts, including failures, before Argon2id. Permit ten per canonical email digest per operation in five minutes and 120 across login and registration per minute. These fixed windows can be exhausted deliberately. Require additional ingress abuse controls before public use.

Reject conflicting Origin and Fetch Metadata on writes. Preserve independent CSRF checks even when metadata is absent. Production requires a bare HTTPS origin, secure cookies and a dedicated worker token. Disable public API documentation and development seeding. See the [release gate](../RELEASE.md).
