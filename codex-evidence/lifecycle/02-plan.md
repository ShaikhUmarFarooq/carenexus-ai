# 02 · Plan the foundation

**2026-12-19 · Documentation milestone** — the [initial inspection](01-understand.md) found an empty Git working tree. The owner supplied the product direction and reserved application scaffolding for a later review.

## Work performed

| Work | Result |
| --- | --- |
| Establish scope | Separated approved behavior, proposed implementation, open questions and future work. Linked the [PRD](../../docs/product/PRD.md) to a [proposed synthetic demonstration](../../docs/product/MVP_SCOPE.md). |
| Plan the system | Documented approved architecture decisions ADR-001 through ADR-008 and proposed choices ADR-009 through ADR-011. Traced authorization, booking conflicts, issuance, public verification, jobs and agent failure paths in the [architecture](../../docs/architecture/SYSTEM_ARCHITECTURE.md). |
| Set review criteria | Recorded [design rules](../../docs/design/DESIGN_SYSTEM.md), [security requirements](../../docs/security/SECURITY_REQUIREMENTS.md) and the [roadmap](../../docs/DEVELOPMENT_ROADMAP.md). Marked future checks as planned. |
| Prepare subsequent sessions | Added [repository instructions](../../AGENTS.md), a [reading guide](../../README.md), [ignore rules](../../.gitignore), [evidence guidance](../README.md) and a [model log](../MODEL_USAGE_LOG.md). |

## Findings during review

- **Ignore rules.** A `git check-ignore` probe showed that the initial pattern for Playwright authentication state missed a nested web directory. Changed the rule to `**/playwright/.auth/`. Repeating the probe matched both root and nested authentication paths. No authentication files were created.
- **Visual legibility.** Local calculations for the approved solid colors gave 2.49∶1 for white on accent and 4.45∶1 for secondary text on the page background. The design proposal uses dark primary text for those combinations. These are palette calculations only. No browser or accessibility audit ran.
- **Decision status.** Administrator control of doctor verification is approved. Exactly which privileges require verification remains open. The proposed demonstration uses verification before public booking. This distinction is reflected in the repository instructions.

## Verification performed

| Method | Observed result |
| --- | --- |
| Compared the owner's file list with the filesystem and Git's untracked file list | All 15 requested files were present. No extra project files, staged changes, commits or remotes were found. |
| Used a local Python standard-library check on the 14 Markdown documents | All 88 relative link occurrences resolved. Each document had one top-level heading. Basic table column counts and code fences were consistent. |
| Compared PRD and decision references with their definitions | Found 17 unique requirements and 11 unique architecture decisions. All explicit ID references resolved. |
| Checked the palette, typefaces and contrast arithmetic | All nine approved colors and four typefaces were present. Six computed solid-color contrast ratios matched the design document. |
| Ran `git check-ignore --no-index` against example paths | All 19 intended exclusions matched. The nine intended visible paths, including example configuration, lockfiles and a migration, remained visible. |
| Ran `git diff --no-index --check` per file against an empty input and inspected text for selected sensitive patterns | No whitespace diagnostics or matches for the checked local paths, private key headers and common credential patterns. This limited check cannot establish that arbitrary sensitive content is absent. |

## Review gate

The next proposed increment is a reproducible local web, API and PostgreSQL baseline after owner review and toolchain selection. Its planned smoke checks are described in the [roadmap](../../docs/DEVELOPMENT_ROADMAP.md). No application, database migration, service, CI workflow, agent integration or deployment was created or run. Owner review remains pending.
