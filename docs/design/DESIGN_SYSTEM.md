# CareNexus AI design system

**Approved** identifies the product direction and visual constraints. **Proposed** guidance translates them into design and review criteria. CN-004 implements the [shared tokens](../../frontend/src/styles/globals.css), reusable primitives and a [development preview](../../frontend/src/app/status/page.tsx). The clinical interfaces described here remain future work.

## Approved direction

**Premium UI/UX is non-negotiable.** Visual quality and usability have at least the same priority as backend and AI functionality. CareNexus AI must look like a visually exceptional, distinctive, professionally designed healthcare startup. **Modern Wellness × Intelligent Clinical** combines calm, spacious discovery with precise, easy-to-scan clinical information.

- Give the landing page and every dashboard an original, recognizable CareNexus AI identity. Use intentional composition and visual hierarchy to make the primary task immediately apparent. Let the task determine the layout, from finding a clinic to reviewing a prescription.
- Use premium typography, consistent spacing, shared tokens and customized reusable components. Reject generic hackathon dashboards, default component-library aesthetics, repetitive layouts, excessive gradients and visually inconsistent screens.
- Make all four interfaces responsive and accessible. Use meaningful micro-interactions to acknowledge input, clarify progress and show what changed. Design complete loading, empty, success and error states, including a clear next step when recovery is possible.

**No human imagery.** Exclude human photographs, stock images of people, AI-generated humans, human illustrations, all profile portraits including doctor and patient portraits, and 3D human characters. This applies to every surface, including placeholders, onboarding, empty states, previews and demos. Use abstract non-human graphics, custom non-human SVGs, initials-based avatars, professional icons and actual product interface previews. Use synthetic data in development, previews and competition demonstrations.

## Color

The roles and values are **Approved**. Token names and applications are **Proposed**. Keep a single semantic mapping for Tailwind CSS and customized shadcn/ui components.

| Role | Value | Token | Suggested use |
| --- | --- | --- | --- |
| Primary | `#0F766E` | `primary` | Main action with white label, underlined links on light surfaces |
| Deep forest | `#123C36` | `forest` | Headings, navigation, primary button hover with white label |
| Accent | `#14B8A6` | `accent` | Decorative paths or highlights with primary text |
| Background | `#F5F8F6` | `background` | Page canvas |
| Surface | `#FFFFFF` | `surface` | Forms, reading panes and dialogs |
| Primary text | `#0F172A` | `foreground` | Body, dates, instructions and decision-critical values |
| Secondary text | `#64748B` | `muted-foreground` | Supporting text on white |
| Success | `#16A34A` | `success` | Checkmark alongside a dark text label |
| Error | `#DC2626` | `error` | Field error on white, paired with a correction |

**Proposed contrast checks.** Target at least 4.5∶1 for ordinary text and 3∶1 for large text and meaningful control boundaries. Calculations for the solid colors above give white on primary 5.47∶1 and white on accent 2.49∶1. Use primary text on accent (7.17∶1). Secondary text measures 4.76∶1 on white and 4.45∶1 on the page background, so switch to primary text on the canvas. Success green measures 3.30∶1 on white. Keep the written status dark. Verify actual rendered combinations, including focus, hover and overlays.

## Typography and layout

| Approved typeface | Approved role | Proposed starting sizes |
| --- | --- | --- |
| Manrope | Headings | Page title 28–36 px, section title 20–24 px, weight 600–700 |
| Inter | Body | 16 px with 24 px line height, 14 px for supporting labels |
| Noto Sans Devanagari | Hindi | Start at 16 px with at least 1.6 line height, allow for marks above and below the line |
| JetBrains Mono | Technical information | 14 px for authorized technical references |

**Proposed layout rules**

- Use scalable type in rem units. Set the correct language for Hindi text, allow wrapping and check mixed-script labels. Keep names, dates and prescription instructions readable in full.
- Start with a 4 px spacing unit, 16 px mobile gutters and 24–32 px desktop gutters. Group related fields with tighter spacing and separate tasks with whitespace. Reserve elevation for floating controls and dialogs.
- Use one clear primary action per task. Choose neutral Lucide icons with visible action labels. Give icon-only controls accessible names and hide decorative shapes from assistive technology.
- With Motion, use short 120–200 ms transitions for hover, selection and expanding details. Show focus immediately. Honor reduced motion and avoid delaying actionable content.

## Proposed patterns by interface

| Interface | First priority | Narrow screen adaptation |
| --- | --- | --- |
| Public discovery | Search by provider or clinic, then compare verified results and availability | Stack results with a clear way to edit filters |
| Patient | Show the next appointment, its date, time and time zone, then relevant follow-up tasks | Keep actions near their appointment or medication entry |
| Doctor | Keep patient context and draft status visible during consultation and review | Present a single reading order with a dedicated review step before issuance |
| Administrator | Show the verification queue and the evidence needed for a decision | Open one review at a time and repeat the selected doctor's identity before confirmation |

For public QR verification, show only the permitted verification result. Omit medical details, initials, record links and document previews. Follow the [security requirements](../security/SECURITY_REQUIREMENTS.md) for every protected action.

## Proposed interaction contract

| State | What the user sees and can do |
| --- | --- |
| Loading | Reserve space, announce progress once and prevent duplicate submissions while a request is pending. |
| Empty | Distinguish an empty history from no matching results. Offer an appropriate action such as clearing filters. |
| Error or conflict | Identify the affected action in plain language. If a slot was taken, refresh availability and preserve search choices. If a write outcome is unknown, check its status before retrying. |
| Success | Display the server-confirmed result with text and an icon. A reschedule review shows both old and new times. |
| Restricted | Remove protected content when access ends. Provide a safe next step without revealing whether another person's record exists. |
| AI unavailable | Keep direct search, booking, documentation and access to issued instructions usable. Label the unavailable assistance separately. |

Keep AI suggestions visually separate from source records. Show the source of a medication explanation and preserve the original issued text. Mark copilot content as a draft for review. Only an authenticated doctor can approve issuance. AI must never diagnose independently, prescribe, change dosage or issue a prescription.

## Approved visual review requirements

Before accepting a UI change, review **desktop, tablet and mobile screenshots** of each affected screen and its relevant states. Use synthetic data. For the landing page and each dashboard, check that the brand is recognizable, the main action is easy to find and the composition suits that audience. Compare typography, spacing, component styling and feedback across screens. Reject clipped content, weak hierarchy, prohibited imagery and unintentional visual inconsistencies.

Require **visual regression tests for critical user journeys** across those three sizes. Include discovery and booking, doctor verification, consultation and prescription approval, record retrieval and medication follow-up as each journey becomes available. Compare against reviewed baselines, inspect differences and record why any intentional change is accepted. Keep only sanitized evidence. A matching screenshot cannot establish keyboard access or correct behavior.

## Proposed review techniques

- Exercise keyboard-only navigation, visible focus on light and dark surfaces, dialog focus return, labeled fields, error associations and screen reader announcements. Pair every status color with text.
- Check reflow at 320 CSS px, tablet and desktop widths, 200% zoom, reduced motion and long Hindi and English labels. Aim for 44 × 44 CSS px touch targets.
- Cover component states in Vitest and critical flows in Playwright. Check the [product requirements](../product/PRD.md) with synthetic fixtures, including a slot conflict and a failed assistant request. Manually inspect legibility, hierarchy and accessibility before recording results.

**Open** decisions include font delivery, the initial Hindi translation scope and the formal accessibility conformance target. **Future** extensions such as additional themes require a fresh contrast and usability review.

## CN-006 public site

The [landing page](../../frontend/src/app/page.tsx) and [account screens](../../frontend/src/features/auth/identity.tsx) share the existing mark, type and color tokens. The glass cross and records artwork are decorative. Smaller screens move the landscape below the main actions and omit it on forms. See the [reviewed baselines](../../frontend/e2e/identity.spec.ts-snapshots/).

## CN-007 role layouts

The patient overview pairs the lake illustration with profile editing and expandable care sections. The doctor workspace emphasizes profile completeness, internal review and availability. The administrator workspace pairs a filtered queue with the current submission, reason selection and confirmation. See [reviewed screenshots](../../frontend/e2e/portals.spec.ts-snapshots/) for the three widths.

## CN-008 discovery and visits

Use specialty icons, an original contour illustration, clear IST labels and explicit selection, review and confirmation steps. Show fee and location before booking. Confirm consequential appointment actions. Label synthetic practices and internal approval. Preserve the no-human imagery rule. See the [responsive captures](../../codex-evidence/screenshots/CN-008/).

## CN-009 consultation and records

Use a private forest header, appointment timeline, compact responsive filters and a printable sheet with patient, synthetic provider and date grouped together. Keep status textual in every version. Separate draft review from the editor. Collapse the action rail below the full sheet on narrow screens. Keep the verification page identity-free. Mask QR codes and dynamic references in all evidence.

## CN-010 assistance and follow-up

Use an abstract orbital mark, visible execution mode, short activity trail and a source selector. Keep prompts ephemeral. Display status, scope and a clear confirmation before adherence or consent changes. Separate the notification inbox from patient reports. Keep progress based on actual taken reports against all active doses today. Use compact paired navigation on mobile.

## CN-011 navigation checks

Balance narrow role navigation in two columns and let an unmatched final action span the row. Explain locked clinical actions while a practice awaits approval. Check client-side navigation from the patient portal to the assistant as well as direct page loads. Keep administrator grid styles scoped to the review desk.
