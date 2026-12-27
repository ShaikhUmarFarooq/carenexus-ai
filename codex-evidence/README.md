# CareNexus AI · Codex Evidence Pack

This directory records how the project was built for the GeeksforGeeks × OpenAI Build with Codex competition. Each entry should let a reviewer distinguish a requirement, a planned check, an observed result and an unresolved issue.

## Available records

| Record | What it establishes |
| --- | --- |
| [01 · Understand](lifecycle/01-understand.md) | Brief interpretation, initial repository state, local tool observations and scope restrictions |
| [02 · Plan](lifecycle/02-plan.md) | Foundation work, review findings, documentation checks and the proposed next increment |
| [CN-002 · Read-only foundation audit](lifecycle/CN-002-foundation-audit.md) | Original verdicts, the file-count reconciliation and the limits of the audit |
| [CN-003 · Foundation corrections](lifecycle/CN-003-foundation-corrections.md) | Owner-directed corrections, documentation checks and outstanding runtime verification |
| [CN-004 · Local application foundation](lifecycle/CN-004-application-foundation.md) | Environment, implementation, test counts, real service outages, recovery and [reviewed screenshots](screenshots/CN-004/) |
| [CN-005 · Authentication backend](lifecycle/CN-005-auth.md) | Local migration, API checks and remaining limitations |
| [CN-006 · Public website and authentication](lifecycle/CN-006-public-identity.md) | Real browser journeys and responsive screenshots |
| [CN-007 · Portals](lifecycle/CN-007-portals.md) | Internal verification, authorization, private availability and browser evidence |
| [CN-008 · Discovery and visits](lifecycle/CN-008-visits.md) | PostgreSQL race, booking and review journeys, visual checks and corrections |
| [CN-009 · Records and prescriptions](lifecycle/CN-009-records.md) | Clinical versioning, protected PDF, QR status, consent checks and [responsive evidence](screenshots/CN-009/) |
| [CN-010 · Patient assistance and adherence](lifecycle/CN-010-assistance.md) | LangGraph routes, sanitized traces, worker races, controlled evaluations and [responsive evidence](screenshots/CN-010/) |
| [CN-011 · Release review](lifecycle/CN-011-release.md) | Security fixes, local TLS, browser comparisons, judge demonstration and hosting limits |
| [CN-012 · Repository release](lifecycle/CN-012-repository.md) | Local submission review, clean export and publication boundary |
| [Model usage log](MODEL_USAGE_LOG.md) | What Codex did, the available model information and limits on attribution |

The [roadmap](../docs/DEVELOPMENT_ROADMAP.md) is a plan. The [PRD](../docs/product/PRD.md) contains acceptance criteria. Neither establishes that a feature exists or that a test passed. CN-004 records local execution only. Hosted CI and deployment have no recorded runs.

## Recording subsequent work

1. Record the actual date, authorized scope, applicable requirement or decision IDs and starting state. Link the relevant files and genuine commit or review references once available.
2. Describe the task given to Codex, why the available capability was used, what changed and how a person or tool checked it. Update the model log from observed information. Keep a short sanitized account of decisions rather than private reasoning or full transcripts.
3. Separate **performed** checks from **planned**, **skipped** or **blocked** checks. Record the command or review method, environment, result, limitations and a reference to the reviewed artifact. Keep failed attempts and the outcome of a later retry distinct.
4. For debugging, include the observed symptom, cause when established, change and regression check. For review, identify the issue and its disposition. Record an owner approval only if received.
5. For automation and deployment, distinguish configuration, execution and verification. Link an actual run and revision, identify the target in non-sensitive terms and record smoke checks and rollback outcomes only when performed.

Keep additions chronological. Explain corrections without rewriting the original outcome. Never create a backdated entry, synthetic test result, invented model comparison, empty lifecycle stage or artificial Git history.

## Before sharing

Use synthetic examples only. Review screenshots, logs, diffs and generated artifacts for credentials, cookies, QR references, personal paths, patient information and private prompts. Summarize or redact sensitive material before it enters Git. Do not assume an ignored file is safe to share. Follow the [security requirements](../docs/security/SECURITY_REQUIREMENTS.md) and [repository instructions](../AGENTS.md).
