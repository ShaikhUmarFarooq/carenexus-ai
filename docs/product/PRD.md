# Product requirements

This document translates the [approved vision](PRODUCT_VISION.md) into requirements for CareNexus AI. The requirements describe intended behavior. The **Proposed** acceptance checks are examples for future verification with synthetic data. They do not indicate implementation or passing tests.

## Milestone 1 acceptance boundary

The owner authorized a local development preview. It must show real API liveness and PostgreSQL readiness separately. While checking, show progress. When the API confirms a failed database probe, show the database as unavailable. If the readiness response cannot be verified, show its state as unknown. Allow a manual refresh after recovery.

Apply Q04 and Q05 to the preview. Review the rendered screen at 1440, 768 and 390 pixels wide. Verify the build, startup, disposable PostgreSQL migration, failure handling and automated checks, then record the [observed results](../../codex-evidence/lifecycle/CN-004-application-foundation.md). The public site, role-specific workflows, agents and workers remain outside this increment.

## Approved product capabilities

| ID | Approved requirement | Proposed acceptance check |
| --- | --- | --- |
| P01 | Patients and doctors can register and access their respective portals. | Register one of each. Each can enter the appropriate portal. Changing a client-supplied role cannot confer administrator privileges or doctor verification. |
| P02 | Administrators control doctor verification. | A registering doctor cannot self-verify. An authorized administrator can review and decide the request. The resulting status and responsible actor are traceable. |
| P03 | The public website supports doctor and clinic discovery. | Find a clinic and an associated doctor, check available times and recover from a search with no results. Public views reveal no patient or appointment-holder information. |
| P04 | Patients can schedule, cancel and reschedule appointments without double-booking. | Have two patients request the same slot concurrently. Only one succeeds. A failed move leaves the original booking intact. A successful move releases the old slot, and cancellation releases the new one. |
| P05 | Doctors have a consultation workspace with access limited to authorized records and applicable consent. | An authorized doctor can open the relevant visit and document it. A different doctor without access is denied, as is a new request after required consent is withdrawn. |
| P06 | Issuance requires authenticated doctor approval. Issued prescription versions are immutable. | A draft cannot be presented as issued. Reject issuance by a patient, an agent or a doctor lacking authority. Issue the exact version approved by the authorized doctor and reject attempts to overwrite it. |
| P07 | Authorized users can download prescription PDFs. Public QR verification protects private medical information. | Compare the authorized PDF with the issued version. A valid QR permits verification only. A changed or unknown code yields no private data, and neither path grants PDF or record access. |
| P08 | Patients can access personal health records. | A patient can retrieve their own visit record and issued prescription. Substituting another patient's record identifier in a direct request discloses nothing about its contents. |
| P09 | Patients can use medication schedules, reminders and adherence tracking. Logout or session expiry alone must not cancel authorized reminders. Jobs must be idempotent and never generate duplicate notifications. | Follow an issued instruction through a scheduled reminder. Replay a job after logout and check for a single notification. Cancel a pending reminder and verify suppression. Record and retrieve a patient's adherence report. Delivery alone never marks a dose as taken or changes the prescription. |

## Approved assistance and limits

| ID | Required agent and scope | Proposed acceptance check |
| --- | --- | --- |
| A01 | **Care Navigation Agent** helps discover providers, search availability and manage appointments. | Show options from current availability. Require the patient's confirmation before a change and recheck the slot through the normal booking operation. Report a conflict if it was taken meanwhile. |
| A02 | **Doctor Copilot Agent** summarizes authorized history and structures documentation from doctor-entered information. | Trace a summary to permitted records. Present a draft for doctor review. Omit unsupported findings, reject unauthorized sources and keep unapproved text out of the signed-off record. |
| A03 | **Medication Assistant Agent** explains instructions and information grounded in the patient's prescription. | Identify the source version. When the prescription does not answer a question, state that limitation and direct the patient to the doctor. Decline requests to invent instructions or change a dose. |

All three agents must use restricted tools that independently authorize each invocation, structured outputs, appropriate human approval and auditable execution. Curated retrieval cannot override the issued prescription or expand access. AI must never independently diagnose, prescribe medication, modify dosage or issue prescriptions. No part of the product may fabricate medical information.

## Approved quality and safety requirements

| ID | Approved requirement | Proposed acceptance check |
| --- | --- | --- |
| Q01 | Require valid authenticated user sessions for protected interactive requests. Workers use a restricted service identity. Enforce authorization and applicable consent on every protected operation, including each job attempt. | Deny missing or expired interactive sessions, invalid CSRF protection, wrong roles, wrong records and absent consent. Recheck a queued job after consent withdrawal, prescription revocation, account restriction or reminder cancellation. Verify no unauthorized disclosure, delivery or state change. |
| Q02 | Critical healthcare logic must be deterministic and independent of LLM availability. Database transactions and constraints must prevent double-booking. | Disable the model provider. Repeat booking, consultation, doctor approval, record retrieval and medication tracking. Test concurrent writes against PostgreSQL. |
| Q03 | Agent actions must respect clinical boundaries and be reviewable. Structured logs, audit events and privacy-preserving AI traces must protect secrets and sensitive data. | Reject malformed output and disallowed tool calls. Inspect allowed and denied events for accountability and check that sensitive fixtures, credentials and raw private prompts are absent from logs and traces. |
| Q04 | Premium, distinctive UI/UX is non-negotiable and has at least the same priority as backend and AI functionality. Apply the [design system](../design/DESIGN_SYSTEM.md) to all four interfaces. Require desktop, tablet and mobile screenshot review and visual regression tests for critical user journeys. | Compare the landing page and dashboards for an original, recognizable identity, deliberate hierarchy and layouts tailored to each role. Check responsive behavior, keyboard access, meaningful feedback, loading, empty, success and error states, recovery and the absence of human imagery. |
| Q05 | Use synthetic records for development and competition demonstrations. Preserve genuine engineering evidence and make no clinical validation or certification claims. | Check fixture provenance, demo copy and the [evidence pack](../../codex-evidence/README.md). Distinguish performed checks from planned work and unverified results. |

**Approved visual standard for Q04.** The landing page and each dashboard must reflect an exceptional, professionally designed healthcare startup. Use intentional composition, premium typography, consistent spacing, customized reusable components and meaningful micro-interactions. Reject generic hackathon dashboards, default component-library aesthetics, repetitive layouts, excessive gradients and inconsistent screens. Require accessible, responsive layouts and complete loading, empty, success and error states. Prohibit human imagery, including photographs, stock images of people, AI-generated humans, human illustrations, profile portraits and 3D human characters.

The [security requirements](../security/SECURITY_REQUIREMENTS.md) specify safeguards, including the worker checks required by P09 and Q01. The [system architecture](../architecture/SYSTEM_ARCHITECTURE.md) describes the technical direction.

## Open product decisions

| Decision | Why it matters |
| --- | --- |
| What evidence verifies a doctor, and which actions require verified status? | Determines administrator review, listing eligibility, booking and clinical access. |
| Who maintains clinic availability and what are the timing, cancellation and rescheduling rules? | Defines which slots can be offered and when a change is valid. |
| Which records can be shared, for what purpose and duration, and how does withdrawal affect access? | Defines access to history, consultation notes and agent context. |
| How are corrections, withdrawals and verification results represented for each prescription version? | Determines what a patient downloads and what a public verifier can safely learn. |
| Which reminder channels, time zones, languages and adherence responses are supported initially? | Determines delivery preferences, accessibility and what the patient can record. |

The [MVP proposal](MVP_SCOPE.md) narrows the demonstration. It does not settle these policies.

## CN-005 acceptance scope · P01 and Q01

Register either public role, reject extra privilege fields, sign in, inspect only the current identity and sign out. Reject forged writes, expired or revoked cookies and unauthorized roles. Only a trusted terminal may provision a new administrator. Registration grants no verification or clinical access. Portal entry and P02 review remain pending.

## CN-006 acceptance scope · P01, Q01 and Q04

Visitors can learn which services are planned, choose a registration role and use a real account. Check failed login, restoration after reload, logout and pending doctor verification at desktop, tablet and mobile sizes. A service explanation cannot create a booking or grant access to records. No dashboard or verification decision is included.

## CN-007 acceptance scope · P01, P02, Q01, Q03 and Q04

Open only the matching role workspace. Persist patient name and city, professional profile and private availability. Require an administrator decision with a reason for the current submission. Reject stale revisions, self-verification, unrelated access and slot writes without approval. Review all three dashboards at desktop, tablet and mobile widths. Internal approval has no licensing significance. Leave P03–P09 and agent operations unavailable.

## CN-008 · P03, P04, Q01, Q04 and Q05

Use only synthetic listings. Provide clinic address, specialty, qualifications, internal approval context, published availability, fees and aggregate ratings. Personal registration evidence stays private. Preserve price and reference across an atomic same-doctor reschedule. Verify cancellation, completion, no-show, unauthorized access and one final patient review per completed visit. Completion grants no access to other patient data. Payments and prescription operations are excluded.

## CN-009 · P05–P08 and P09 schedule foundation

An approved active doctor may document a completed assigned visit and explicitly release an exact saved revision. Notes-only releases and multiple medicines are supported. The patient sees every released version with follow-up, status and instructions. Test immutable corrections, reasoned revocation, separate PDF authorization, minimal verification and historical consent withdrawal during a live session. Accept explicit daily IST schedules only. The demonstration has no legal signing, clinical validation, reminder delivery or AI.

## CN-010 · P09, patient assistance, Q01–Q04

A patient may ask for matching open slots, reference an active personal prescription or review a checklist. The requested three routes cover discovery within A01, explanation within A03 and reminder assistance for P09. A02 remains outstanding. Test all three without a provider. Require visible distinction between model routing, deterministic demonstration and failure fallback. Preserve manual confirmation. In-app reminders are opt-in, independent of session lifetime, and separate from adherence reports.

## CN-011 competition acceptance

Demonstrate the existing cross-role journey with fresh synthetic accounts, deterministic assistance and isolated cleanup. Verify responsive screens, authentication throttling, restricted worker operation and secure-cookie behavior through local TLS. Public hosting and clinical use are outside this acceptance check. See [judge walkthrough](../JUDGE_WALKTHROUGH.md).
