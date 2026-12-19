# CN-003 · Foundation corrections

**19 December 2026** · The owner reviewed [CN-002](CN-002-foundation-audit.md) and authorized targeted documentation corrections, evidence recording and reverification. Application scaffolding remains outside this work.

## Corrections made

| Finding | Change | Sources |
| --- | --- | --- |
| Premium design was implicit | Made distinctive, professionally designed UI/UX a requirement with at least the priority of backend and AI functionality. Specified the visual identity, layouts, components, typography, spacing, feedback and complete states. Retained the prohibition on human imagery. Required screenshot review at desktop, tablet and mobile sizes and visual regression tests for critical journeys. | [Repository instructions](../../AGENTS.md), [design system](../../docs/design/DESIGN_SYSTEM.md) and [PRD Q04](../../docs/product/PRD.md) |
| Worker access after logout was ambiguous | Separated authenticated interactive requests from a restricted worker service identity. Logout or session expiry alone preserves authorized reminders. Each job and retry must recheck current authority and eligibility before processing and dispatch. Invalid or uncertain authorization blocks delivery. | [PRD P09 and Q01](../../docs/product/PRD.md), [system architecture](../../docs/architecture/SYSTEM_ARCHITECTURE.md) and [security requirements](../../docs/security/SECURITY_REQUIREMENTS.md) |
| Additional CN-003 delivery requirements | Required idempotent jobs, no duplicate notifications and privacy-preserving audit events. Durable delivery keys and reconciliation remain proposed implementation techniques. | [Architecture decisions ADR-001, ADR-004 and ADR-010](../../docs/architecture/ARCHITECTURE_DECISIONS.md) |

## Documentation verification performed

| Check | Verdict | Observed evidence |
| --- | --- | --- |
| Premium UI/UX specification | PASS | The repository instructions, design system and PRD Q04 agree on priority, prohibited imagery, responsive states, screenshot review and critical visual regression coverage. The existing palette and typography tables are unchanged. |
| Worker authorization specification | PASS | The instructions, PRD, architecture and security rules distinguish session expiry from loss of authority. The documents cover consent withdrawal, prescription revocation, account restrictions, invalid schedules, notification preferences and reminder cancellation. They require duplicate prevention and minimal audit events. |
| Consistency and references | PASS | An independent read-only review found no remaining conflict in the corrected requirements. Local Python checks resolved all 105 relative links in 16 Markdown files and preserved all 17 PRD IDs and 11 decision IDs. Heading, table, code fence and whitespace checks passed. |
| Scope and evidence preservation | PASS | Compared the files with the pre-edit Git tree and reviewed the differences. Eight existing documents changed, two lifecycle records were added, seven original files were unchanged and none were deleted. The original lifecycle entries were byte-identical. Git showed 17 untracked files on main, no staged files, commits or remotes. |

## Verification boundary

The existing Git tree matched all 15 original working files byte for byte before editing. This allowed a comparison even though the repository had no commits. The Docker and Docker Compose commands were still unavailable on PATH. No installation or configuration was attempted.

No UI, worker or delivery provider was implemented. Screenshot reviews, visual regression tests, logout and revocation scenarios, concurrent retries and audit-event inspection remain unverified at runtime.
