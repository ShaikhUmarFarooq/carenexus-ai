# Model usage log

Record only what was observable during an engineering session. This log concerns development tooling. The product's future provider and model choices remain [open](../docs/architecture/ARCHITECTURE_DECISIONS.md).

## 2026-12-19 · Documentation foundation

| Field | Observation |
| --- | --- |
| Assignment | Interpret the owner-supplied founding brief, inspect the local repository and environment, and prepare the requested documentation and ignore rules. |
| Tool and model information | Codex, identified in the session as based on GPT-6. The exact serving model ID and revision were not independently verified. |
| Selection | Used the ongoing Codex session. No model switch, comparative benchmark or explicit model override was requested for the parallel tasks. No cost, token or performance figures were collected. |
| Division of work | Codex delegated separate drafting tasks for product requirements, architecture and design. The coordinating session handled inspection, repository guidance, security, sequencing, evidence and integration review. |
| Rationale | The brief supplied the product direction. Parallel drafting separated distinct documents. Local Git, shell and arithmetic checks provided direct evidence for repository state, tool availability, ignore behavior and color contrast. |
| Output and limits | [Understanding](lifecycle/01-understand.md) and [foundation record](lifecycle/02-plan.md). No product agent was integrated or evaluated. No application tests, deployments or model-provider setup were performed. |

## 2026-12-19 · CN-002 and CN-003

The correction request identifies the earlier read-only audit as CN-002 and this documentation work as CN-003. Both used Codex. The exact serving model and revision were not independently verified. CLI versions observed during the audit identify installed tools only.

| Session | Observed use and rationale | Evidence |
| --- | --- | --- |
| CN-002 | Codex inspected files, Git state, local versions and prior change records. An independent read-only review checked requirements against the brief. The change records helped reconcile the different file counts. | [Audit findings and limits](lifecycle/CN-002-foundation-audit.md) |
| CN-003 | Codex edited the foundation specifications and evidence. A separate drafting task covered the worker architecture and security documents. The coordinating session checked the combined changes against the original files and owner instructions. | [Corrections and verification](lifecycle/CN-003-foundation-corrections.md) |

## How to extend this log

For each later session, record the date, task, available model label and its source, actual selection or switch, observed rationale, capabilities used, linked outcome and checks. Mark unavailable details as unknown. Attribute human review separately. Do not infer a runtime model from a product name, an output style or a planned configuration.
