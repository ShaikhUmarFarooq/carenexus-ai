# Development roadmap

**Current milestone — foundation review.** The brief authorizes inspection, repository guidance, documentation and evidence planning only. Stop for owner review before scaffolding. No application work, dependency installation, server startup, remote configuration, commits or pushes are part of this milestone.

## Proposed sequence

Each row describes an outcome for review. Split large rows into smaller sessions. Authorize and verify one increment at a time. The [PRD](product/PRD.md) supplies the requirement IDs. The [MVP proposal](product/MVP_SCOPE.md) describes the end-to-end scenario. All checks below are planned.

| Milestone | Deliverable | Evidence needed to exit |
| --- | --- | --- |
| 1. Reproducible local baseline | Agree on tooling, then scaffold the smallest web, API and PostgreSQL development setup. Establish the first test and migration checks. | Repeat setup from documented inputs. Verify the browser can reach a real API check and the API can reach the intended local database. Record actual failures and fixes. |
| 2. Identity and verification · P01–P02 | Register patient and doctor accounts, establish secure sessions, apply consent and role policies, and let an authorized administrator review doctors. | Exercise login, logout, expiry, CSRF rejection, role escalation attempts, restricted access and the administrator decision trail. |
| 3. Discovery and appointments · P03–P04 | Publish eligible doctors and clinics, expose availability and implement booking, rescheduling and cancellation. | Show a concurrent booking conflict in PostgreSQL, rollback of an unsuccessful move and a successful cancellation. Verify the public view discloses no patient information. |
| 4. Consultation and records · P05, P08 | Build the doctor's authorized workspace and the patient's view of the resulting record. | Demonstrate allowed access, cross-patient denial and withdrawal of consent during a session. Review clinical content for source fidelity. |
| 5. Prescriptions · P06–P08 | Separate drafts from immutable, doctor-approved versions. Provide protected PDFs and a minimal public QR result. | Reject stale or unauthorized approvals and edits to issued content. Compare the PDF to its source and review public responses for leaks. |
| 6. Follow-up · P09 | Add a PostgreSQL-backed worker, schedules, reminders, preferences and adherence reporting. | Restart the worker with pending work, exercise retries and withdrawn permission, and verify that delivery never marks medication as taken. |
| 7. Restricted assistance · A01–A03 | Add Care Navigation, Doctor Copilot and Medication Assistant individually over the existing operations. Evaluate each before connecting the next. | Demonstrate grounded output, independent tool denial, human review and sanitized audit events. Repeat the critical journey with the provider unavailable. |
| 8. Competition rehearsal · Q01–Q05 | Review the complete synthetic demonstration, accessibility, privacy, recovery and delivery process. Deploy only to an approved target with authorization. | Retain genuine test, review, automation and deployment evidence where performed. List skips, unresolved failures and limitations. Make no clinical validation claim. |

## Next review — local baseline

**Open before implementation.** Select supported Node.js and Python versions, JavaScript and Python package managers, lockfile policy, repository layout, PostgreSQL version and a local Docker Compose path. Check local and CI compatibility. Environment observations in the [understanding record](../codex-evidence/lifecycle/01-understand.md) are inventory only.

**Proposed first increment after approval**

1. Record the selected toolchain and local prerequisites. Keep dependencies minimal and provide only example configuration without secrets.
2. Establish a Next.js App Router and TypeScript entry point with the approved tokens, and a FastAPI health check. Verify database readiness separately so a healthy process cannot mask a disconnected database. Use PostgreSQL and exercise the Alembic migration path on a disposable local database.
3. Add a focused Pytest check, a Vitest check and a Playwright smoke journey. Document commands and define equivalent GitHub Actions checks. Separate local results from any later hosted run.
4. Review the diff and capture what actually ran before moving to identity. Exclude user accounts, clinical data, agents, reminder delivery, paid providers and deployment from this increment.

## Checks throughout

Apply Q01–Q05 as each feature arrives. Review [security](security/SECURITY_REQUIREMENTS.md), [design](design/DESIGN_SYSTEM.md) and the [architecture decisions](architecture/ARCHITECTURE_DECISIONS.md) before implementation. Test positive and negative paths, trace outcomes to requirements and preserve [sanitized evidence](../codex-evidence/README.md). Resolve each workflow's open policy choices before enabling it.

**Future** work includes the optional Treatment Adherence, Medical Memory and Safety and Governance agents. Deterministic safety, access control, medication tracking and auditability apply from the relevant first increment. Real-world clinical use requires separate approval and assessment.
