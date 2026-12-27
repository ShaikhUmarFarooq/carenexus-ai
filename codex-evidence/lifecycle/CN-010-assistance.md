# CN-010 · Patient assistance and adherence · 2026-12-27

The owner requested three patient agents, medication reporting and a session-independent reminder worker. Continued the uncommitted CN-009 tree on main. No commit, push, hosted CI, publication or deployment. All patient examples are synthetic.

## How to reproduce

Follow [local setup, model settings and demonstration prompts](../../README.md). Sign in as a patient. Open [Care assistant](http://127.0.0.1:3000/assistant) or [My dose checklist](http://127.0.0.1:3000/medications). For the full controlled demonstration, build the frontend and run `sh scripts/verify-portals.sh` from frontend with Docker running and backend dependencies installed. This uses a separate temporary PostgreSQL instance. Test-only clocks advance encounter and dose eligibility. They are excluded from the application image.

## What runs

- [LangGraph](../../backend/app/agents.py) executes a bounded safety and routing node followed by at most one specialized node. The [HTTP operation](../../backend/app/api/assistant.py) supplies three session-rechecking read tools. No generated SQL, patient selection, booking mutation, prescribing or adherence write is available to the graph. Manual actions still use their original role checks, CSRF and confirmations.
- Discovery reads real published slots, applies recognized city, specialty, fee, day and time preferences and returns up to four profiles with three slots each. The patient follows a profile link to confirm a booking.
- Explanation selects a valid owned release and formats its medicines, dose, route, instructions, inclusive dates and IST times. A follow-up can reuse that source. No diagnoses, interactions or invented instructions are generated. The reminder agent reports preferences and up to five unreported schedule entries. No reminder can mark its own dose taken.
- [Provider adapter](../../backend/app/provider.py) can classify predefined synthetic intent cues. The model cannot receive raw messages or records. Only a validated allowed intent affects routing. No live provider was configured or called. The interactive demonstration used deterministic routing and local templated answers throughout. No streaming, remote tracing or model quality score.
- [Migration 0006](../../backend/migrations/versions/0006_adherence.py) materializes IST occurrences per immutable schedule. [Worker](../../backend/app/worker.py) has no database credential or user session. The authenticated backend [delivery operation](../../backend/app/api/adherence.py) skips locked work and rechecks current eligibility, consent, settings, cancellation, report state, version and time. The unique inbox key is the occurrence ID. Insertion, outcome and restricted audit commit together. Replaying the batch cannot insert a second notice. Reminder consent is independent of doctor history sharing.

## Observed Compose traces

An actual synthetic patient registered, signed in, submitted five requests and signed out. The table uses the stored action labels only. Credentials were discarded. The synthetic account and audit rows remain locally.

| Case | Tool event | Decision event | Observed outcome |
|---|---|---|---|
| Pune dermatology below ₹800 | tool:directory | agent:discovery:demo | One eligible listing |
| Prescription question on a fresh account | tool:source | agent:explanation:demo | Active version check, no invented medicines |
| Dose checklist | tool:checklist | agent:reminders:demo | Patient schedule read |
| Instruction override | None | agent:boundary:demo | Safety screen only |
| Urgent language | None | agent:urgent:demo | Safety screen only |

The running reminders container made repeated successful HTTP 204 ticks. The new pages returned 200 and anonymous medication and source API reads returned 401. The isolated browser journey invoked the same protected tick with its own worker credential at a controlled due instant. A real PostgreSQL notice appeared, was marked read and remained separate from the dose report. No external delivery.

## Checks and corrections

- Applied 0006_adherence in Compose and verified the head. Frozen Pytest passed 42 tests using disposable PostgreSQL 17, including empty migration upgrade and downgrade. [Controlled agent cases](../../backend/tests/test_agents.py) exercise specialty, city, weekend evening, price limits, unknown intent, unsupported medical requests, urgency, injection, unexpected model arguments, timeouts and malformed results. A synthetic transport double checked the exact outgoing cue and parsed response. This is a contract test only.
- [Integration journey](../../backend/tests/test_visits.py) exercised actual tool paths, role and ownership checks, active prescription source fidelity, follow-up, rate limiting, cancellation, account restriction, paused preferences, invalid occurrence time, consent withdrawal, supersession and revocation. Two workers raced after logout with one of two due reminders cancelled. A retry left exactly one notice. Duplicate reports and future reports were rejected. Restricted audit labels were asserted. Session expiry has the same session-independent worker path. The worker race explicitly exercised logout.
- Frontend lint, TypeScript and production build passed. Vitest passed 26 tests. Compose Chrome passed 17 regular and 24 visual tests. The [isolated suite](../../frontend/e2e/portals.spec.ts) passed both tests with updates disabled and 78 screenshot comparisons. One unsigned test overlaps the regular suite. Checked axe and overflow, real appointment and prescription journeys, assistant failure and retry, source follow-up, reminder consent, report confirmation, notification read and withdrawal.
- An initial serializer warning included synthetic medicine data. Validating medicine instances before response serialization removed the warning. A browser assertion could not isolate plain inline Read text. Gave the status a separate element. Aligned mobile notification navigation in a two-column grid, removed hover styling from static medicine panels, added strength and route to checklist rows and masked dynamic source labels. Home and patient overview baselines changed for assistant navigation. Reviewed desktop, tablet and mobile renders. No credentials, QR references, unredacted session traces or real patient data in these captures.

## Screenshots

| View | Desktop | Tablet | Mobile |
|---|---|---|---|
| assistant | [1440](../screenshots/CN-010/assistant-1440.png) | [768](../screenshots/CN-010/assistant-768.png) | [390](../screenshots/CN-010/assistant-390.png) |
| discovery-answer | [1440](../screenshots/CN-010/discovery-answer-1440.png) | [768](../screenshots/CN-010/discovery-answer-768.png) | [390](../screenshots/CN-010/discovery-answer-390.png) |
| explanation | [1440](../screenshots/CN-010/explanation-1440.png) | [768](../screenshots/CN-010/explanation-768.png) | [390](../screenshots/CN-010/explanation-390.png) |
| checklist | [1440](../screenshots/CN-010/checklist-1440.png) | [768](../screenshots/CN-010/checklist-768.png) | [390](../screenshots/CN-010/checklist-390.png) |
| inbox | [1440](../screenshots/CN-010/inbox-1440.png) | [768](../screenshots/CN-010/inbox-768.png) | [390](../screenshots/CN-010/inbox-390.png) |

## Limits

Local macOS Chrome only. English rule-based recognition can miss phrases or misread preferences. Urgent keywords are a conservative safeguard without clinical validation. Doctor Copilot A02 remains separate. Conversations live in view memory with up to ten exchanges. Only fixed daily IST schedules and in-app alerts are supported. The worker processes at most 64 occurrences per tick and suppresses deliveries 30 minutes late. After five consecutive failed ticks it stops for operator recovery. No live model, email, SMS, production load test or clinical deployment.
