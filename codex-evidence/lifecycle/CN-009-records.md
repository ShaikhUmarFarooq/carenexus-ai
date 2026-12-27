# CN-009 · Consultation records and prescriptions · 2026-12-27

The owner requested P05–P08 and the schedule foundation of P09 after CN-008, then asked for continuation from the interrupted working tree. Work stayed local on main. No clinical use, product AI, reminder delivery, hosted CI or deployment.

## Implementation and decisions

- [Clinical API](../../backend/app/api/records.py) and [migration](../../backend/migrations/versions/0005_records.py) link each immutable save to one completed appointment. Only the approved, active assigned doctor may approve its latest draft. A unique release per draft, schedule rows and restricted events commit together. Corrections preserve prior versions. Revocation stores a reason and never restores a previous version.
- [Editor and timeline](../../frontend/src/features/records/) support notes-only release, multiple synthetic medicines, explicit clock times, follow-up, filters, version history and one-version sharing. A different doctor needs a patient grant bound to a confirmed visit and slot. Shared reads exclude download authority. Patients see released versions only. Administrators receive no clinical access.
- [Print renderer](../../backend/app/printout.py) builds protected PDFs and QR images locally. The QR fragment carries a random reference, posted without cookies. Public output contains only status. The status cannot certify a paper copy, identity, signature or license. Logs exclude clinical payloads and QR references. Audit stores opaque references, actions and timestamps.

## Checks and corrections

- Applied Alembic 0005_records on local Compose. All three containers healthy. Checked the active head and readiness, HTTP 200 on /records, /prescriptions and /verify, and HTTP 401 from the unsigned records API.
- Ruff passed lint and format across 31 Python files. Frozen Pytest passed 28 tests using disposable PostgreSQL 17, with empty upgrade and downgrade and a separate upgrade to head. The [cross-role test](../../backend/tests/test_visits.py) exercises booking and issuance races, stale approvals, access denials, corrections, revocation, notes-only release, scoped history, withdrawal and database immutability. Concurrent issuance returned 204 and 409. Verified schedule rows and restricted audit actions, decoded generated QR images with ZXing and compared PDF text to the source using pypdf.
- Frontend lint, typecheck and production build passed. Vitest passed 24 tests across five files. Compose Chrome suites passed 17 regular tests and 24 visual tests. The regular suite also includes the unsigned portal test in the isolated suite.
- Fixed ambiguous ORM joins after a records read returned 500 and an incorrectly placed slot assignment after a grant returned 500. Bound grants to the selected slot, cleared grants on reschedule and tied the approval checkbox to a draft ID. Replaced an impure render-time clock with the visit refresh timestamp. Fixed browser locators that matched help copy or headings instead of controls.
- Reviewed Chrome screenshots at 1440, 768 and 390 px. Aligned the editor title and verification label, reduced filter height on narrow screens and shortened a clipped search hint. Home and portal baselines changed for the live clinical navigation and visit actions. Screenshots mask dynamic dates, references and QR material. No clinical traces, credentials or PDFs retained in evidence.

The [isolated Playwright suite](../../frontend/e2e/portals.spec.ts) passed both tests with snapshot updates disabled. Compared 63 portal images including 21 new clinical captures. Checked axe rules and horizontal overflow at each size. Two approved synthetic doctors, a patient and an administrator exercised booking, completion, release, print-media visibility, download, sharing, active-session withdrawal, corrected release, three QR states, suspension and account restrictions. The [test clock](../../backend/tests/portal_server.py) advances encounter eligibility after real booking in a disposable database. Production uses normal time.

## Remaining limits

Local Chrome only. No physical printer or phone scan. QR links use the local frontend origin and the throttle is per process. Direct PDFs support Windows-1252 text. For other scripts use browser Print and Save as PDF. Documents already viewed or saved cannot be recalled. Only fixed daily times in IST with explicit inclusive dates are supported. No drug validation, production retention policy, reminders, agent or legal signature. See [demo instructions](../../README.md).

## Reviewed synthetic screenshots

| View | Desktop | Tablet | Mobile |
|---|---|---|---|
| editor | [1440](../screenshots/CN-009/editor-1440.png) | [768](../screenshots/CN-009/editor-768.png) | [390](../screenshots/CN-009/editor-390.png) |
| approval | [1440](../screenshots/CN-009/approval-1440.png) | [768](../screenshots/CN-009/approval-768.png) | [390](../screenshots/CN-009/approval-390.png) |
| timeline | [1440](../screenshots/CN-009/timeline-1440.png) | [768](../screenshots/CN-009/timeline-768.png) | [390](../screenshots/CN-009/timeline-390.png) |
| medicines | [1440](../screenshots/CN-009/medicines-1440.png) | [768](../screenshots/CN-009/medicines-768.png) | [390](../screenshots/CN-009/medicines-390.png) |
| prescription | [1440](../screenshots/CN-009/prescription-1440.png) | [768](../screenshots/CN-009/prescription-768.png) | [390](../screenshots/CN-009/prescription-390.png) |
| consent | [1440](../screenshots/CN-009/consent-1440.png) | [768](../screenshots/CN-009/consent-768.png) | [390](../screenshots/CN-009/consent-390.png) |
| verification | [1440](../screenshots/CN-009/verification-1440.png) | [768](../screenshots/CN-009/verification-768.png) | [390](../screenshots/CN-009/verification-390.png) |
