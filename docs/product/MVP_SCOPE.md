# Competition MVP scope

**Approved** product direction covers all four interfaces, the core care journey and three mandatory agents. **Proposed** below is a narrow demonstration of those requirements. The precise release boundary remains **Open** for review. [Milestone 1](../../codex-evidence/lifecycle/CN-004-application-foundation.md) covers only the local technical preview.

## Proposed demonstration

Use one synthetic clinic, one administrator, one doctor and two patients. The second patient makes it possible to demonstrate both booking contention and record isolation. Use synthetic records throughout, including in screenshots and traces.

| Step | What to demonstrate | [Requirements](PRD.md) |
| --- | --- | --- |
| 1. Establish trust | Register patients and a doctor. Have an administrator verify the doctor. For this demonstration, make verification a prerequisite for public booking. | P01, P02 |
| 2. Arrange a visit | Find the clinic and doctor on the public website. Compare ordinary availability search with navigation assistance. Confirm one appointment, handle a competing request, reschedule and demonstrate cancellation on a separate booking. | P03, P04, A01 |
| 3. Conduct the consultation | Open only the permitted patient's history. Review a copilot summary and a structured draft based on doctor input. The doctor reviews the documentation and explicitly approves the prescription for issuance. | P05, P06, A02 |
| 4. Retrieve and verify | Open the patient's record, download the issued PDF and check its QR from a public session. Show that the second patient cannot retrieve the first patient's record or PDF. | P07, P08 |
| 5. Follow through | Show a medication schedule, deliver a reminder and record a patient-reported adherence event. Explain the issued instructions with the Medication Assistant and demonstrate a safe response when information is missing. | P09, A03 |

## Proposed readiness checks

- Repeat the essential journey with model access disabled. Preserve manual discovery, booking, clinical work, prescription retrieval and follow-up.
- Exercise failures as well as successful paths. Include stale availability, missing consent, denied issuance, attempted changes to an issued version and an invalid QR.
- Review all four interfaces against the [design system](../design/DESIGN_SYSTEM.md). Apply [security requirements](../security/SECURITY_REQUIREMENTS.md) and PRD checks Q01–Q05 throughout.
- Link each demonstrated behavior to actual test or review evidence. Record outstanding failures and skipped checks explicitly in the [evidence pack](../../codex-evidence/README.md).

## Open boundaries

Decide the smallest supported verification process, consent policy, appointment rules, prescription correction and QR semantics, reminder channel and language coverage before implementing each affected workflow. The [PRD](PRD.md) explains what each choice affects. A demonstration scenario cannot substitute for an approved policy.

## Future scope

The **Treatment Adherence Agent**, **Medical Memory Agent** and **Safety and Governance Agent** are optional extensions. Medication tracking, authorized record access and deterministic safety enforcement are still required without them. Real-patient deployment, clinical validation and certification are outside this demonstration.

See the [development roadmap](../DEVELOPMENT_ROADMAP.md) for the proposed build sequence and review points.
