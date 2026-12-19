# CareNexus AI

**Better care. Beyond the consultation.**

## Approved direction

CareNexus AI connects patients, doctors and clinics across a consultation and the care that follows. A patient should be able to find a doctor, manage a visit, retrieve the instructions that doctor approved and keep track of what happens next. The doctor should have the authorized context needed for that visit and retain control of the clinical record and prescription.

The first intended release is a production-oriented demonstration for the GeeksforGeeks × OpenAI Build with Codex competition. Development and demonstrations use synthetic medical records only. The longer-term ambition is a healthcare technology business. The demonstration makes no claim of clinical validation or certification.

## The journey

| Stage | What the patient needs | How the other interfaces support it |
| --- | --- | --- |
| Before a visit | Find a doctor or clinic, check availability and manage an appointment. | The public website supports discovery. Doctors register through the doctor portal and administrators control verification in their own portal. |
| During a visit | Share the relevant history within the scope of consent and receive a doctor-approved plan. | The doctor portal brings the consultation, authorized history, documentation and prescription approval together. |
| After a visit | Find the issued prescription in the patient portal, download it, understand the instructions and track follow-through. | A public QR check verifies the prescription without disclosing private medical information. Medication schedules, reminders and adherence records support the patient between visits. |

## What trust means here

- **The patient controls access within the consent policy.** Each protected operation must check both authority and applicable consent. A role alone cannot grant unrestricted access to records.
- **The doctor makes clinical decisions.** AI can help navigate care, summarize authorized history, structure doctor-entered information and explain existing instructions. It must never independently diagnose, prescribe, change dosage or issue a prescription.
- **The original instructions remain available.** Issued versions are immutable. Patients must be able to use essential functions even when AI is unavailable.
- **The interface earns confidence.** Apply the [design system](../design/DESIGN_SYSTEM.md) across all four interfaces, including accessible recovery from errors. No depictions of people are permitted.

## Proposed measures of progress

Evaluate whether a participant can complete the [synthetic demonstration](MVP_SCOPE.md) unaided, identify which prescription the doctor approved and recover from a booking conflict. Repeat the essential steps with AI unavailable. Record observed outcomes and points of confusion without collecting medical content. These are proposed usability checks. No benchmarks or health outcomes have been established.

## Open and future direction

The first market, languages at launch, clinical partners and conditions for real-world use remain **Open**. Real-patient use is **Future** work requiring its own safety, privacy and readiness review. See the [product requirements](PRD.md) for the approved capabilities and the [proposed MVP](MVP_SCOPE.md) for the suggested competition boundary.
