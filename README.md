# CareNexus AI

**Better care. Beyond the consultation.**

CareNexus AI aims to connect the work that happens before, during and after a consultation. The goal is for a patient to find a doctor, for the doctor to review authorized history and issue a prescription, and for the patient to return to the same care record for medication instructions and follow-up.

This repository is the **documentation foundation** for the GeeksforGeeks × OpenAI Build with Codex competition. It contains no runnable application, installed project dependencies or deployment. The intended release is a production-oriented demonstration using synthetic data only. It has no clinical validation or certification.

## Where to start

| If you want to… | Read |
| --- | --- |
| Work on this repository | [Instructions for contributors and agents](AGENTS.md) |
| Understand the patient journey and four interfaces | [Product vision](docs/product/PRODUCT_VISION.md) |
| Check a behavior or its acceptance criteria | [Product requirements](docs/product/PRD.md) |
| Review the proposed competition release | [MVP scope](docs/product/MVP_SCOPE.md) |
| Design a screen or review its states | [Design system](docs/design/DESIGN_SYSTEM.md) |
| Locate a responsibility or review a trade-off | [System architecture](docs/architecture/SYSTEM_ARCHITECTURE.md) and [decision record](docs/architecture/ARCHITECTURE_DECISIONS.md) |
| Check access, consent, safety or privacy controls | [Security requirements](docs/security/SECURITY_REQUIREMENTS.md) |
| Choose the next increment | [Development roadmap](docs/DEVELOPMENT_ROADMAP.md) |
| Review what actually happened | [Evidence guide](codex-evidence/README.md), [model usage](codex-evidence/MODEL_USAGE_LOG.md), [understanding](codex-evidence/lifecycle/01-understand.md) and [plan](codex-evidence/lifecycle/02-plan.md) |

## How to read these documents

| Label | Meaning |
| --- | --- |
| **Approved** | Required by the project brief or a recorded owner decision. This says nothing about implementation status. |
| **Proposed** | A recommendation awaiting review. |
| **Open** | A question that still needs a decision. |
| **Future** | Explicitly deferred work outside the current increment. |

The approved design is a modular monolith with a Next.js web client, a FastAPI backend and PostgreSQL for durable data and jobs. Three constrained agents can assist people. Booking, authorization, doctor approval and prescription issuance must work with the model unavailable.

**Current review gate** — review this foundation and the proposed first engineering milestone before scaffolding either application. Runtime versions, setup commands and a package manager have yet to be selected.
