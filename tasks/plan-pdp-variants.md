# Implementation Plan: PDP variant differentiation (Full Presentation / Tester Unit / Decant)

Source spec: `spec/SPEC-pdp-variant-differentiation.md` (approved 2026-12-15). Tasks: `tasks/todo-pdp-variants.md`.

## Overview

Make the product page clearly different for each variant type: type tabs, then sizes, then a badge, a heading, a "What you get" text block and a gallery that follow the selected variant. In admin, add a per-variant shopper note, a per-type standard text and variant labels on media cards. Use one shared set of type names in the storefront, cart, new orders and admin.

## Architecture decisions

- **One label source:** `VARIANT_TYPE_LABELS` (+ short labels) in `packages/shared`, used by `buildOrderVariantLabel`, the web `FORMAT_LABELS` and the admin `VARIANT_TYPE_CONFIG`. Stored order labels are never rewritten.
- **Standard type texts = a new site-content key `variant_types`** in `SITE_CONTENT_SCHEMAS` (`packages/shared/src/schemas/site-content.ts`), edited from a new admin **Content → Variant Types** page (same pattern as `content/hero-badges` + `components/content/hero-badges-form.tsx`). This reuses the existing storage, public endpoint, owner + manager permissions and `site-settings` revalidation. It is a deviation from the spec's "Settings section", and the spec is updated to match. Defaults = the owner-confirmed texts, used when nothing is saved.
- **Per-variant note = one nullable `note text` column** on `product_variants` (approved in the spec). This is the only DB change.
- **Public API is additive:** `PublicImage.variantId`, `PublicVariant.note`. Old clients are unaffected.
- **Storefront state:** a small client wrapper owns the selected variant id and feeds both `ImageGallery` and `VariantPicker`. All selection logic lives in a pure, unit-tested helper `frontend/web/src/lib/variant-view.ts`, and the components only render its output.
- **No new dependencies.** Motion uses the existing GSAP setup and honors `prefers-reduced-motion`.

## Universal rules (every task)

| When              | Skill                                                                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session start     | `ruvlora-workflow`, `/agent-skills:using-agent-skills`, `/agent-skills:context-engineering` (load the spec section for the task, not the whole spec)                         |
| Any logic         | `/agent-skills:test-driven-development`: the failing test comes first                                                                                                        |
| Multi-file task   | `/agent-skills:incremental-implementation`: at most 5 files, one commit per task                                                                                             |
| Any UI            | `/agent-skills:frontend-ui-engineering`, `/agent-skills:browser-testing-with-devtools` (run it, zero console errors), Tailwind v4 `@theme` utilities only, no `[var(--...)]` |
| Storefront motion | `.agents/skills/gsap-react`, `gsap-performance` per `DESIGN.md` §5                                                                                                           |
| Failure           | `/agent-skills:debugging-and-error-recovery`                                                                                                                                 |
| Before commit     | `/agent-skills:code-review-and-quality`, then `/agent-skills:git-workflow-and-versioning`; `pnpm --filter @ruvlora/shared build` after shared edits                          |

## Task list

### Phase 1: Contract and data

- [x] T1 Shared type names + new order labels
- [ ] T2 Shared schemas: note, image variantId, `variant_types` content key
- [ ] T3 DB: `product_variants.note` migration
- [ ] T4 API: persist note; public detail exposes note + image variantId

### Checkpoint A: shared + api green, dev DB migrated, public JSON shows the new fields

### Phase 2: Admin (operation desk)

- [ ] T5 Variant note field + table marker
- [x] T6 Media cards show their variant
- [x] T7 Content → Variant Types editor

### Checkpoint B: owner edits a note and the type texts in admin; values in the API

### Phase 3: Storefront

- [ ] T8 `variant-view` helper + mappers (TDD)
- [ ] T9 Type tabs, sizes, badge, heading, "What you get" (desktop)
- [ ] T10 Gallery + cart image follow the variant
- [ ] T10-r Responsive pass (320 → 1440)

### Checkpoint C: owner visual review in the browser (design is a proposal, no screenshot)

### Phase 4: Verify and close

- [ ] T11 E2E, accessibility, performance gate; spec marked implemented

### Checkpoint D: all spec success criteria ticked, owner sign-off

## Parallelization

After Checkpoint A, Phase 2 (admin) and T8 (storefront helper) are independent and can run in parallel. T9 → T10 → T10-r are sequential (same components).

## Risks and mitigations

| Risk                                                                 | Impact | Mitigation                                                                                                                               |
| -------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Label change breaks existing API/web tests asserting "Travel Decant" | Med    | T1 updates those assertions in the same commit; old stored labels still covered by a test                                                |
| Gallery swap causes layout shift                                     | Med    | Fixed aspect-ratio container; CLS < 0.05 measured while switching (T11)                                                                  |
| Variant images not linked yet in prod data                           | Low    | Fallback to the main images (unlinked + main-variant images) by design; variant images are optional; owner links images in the Media tab |
| CSV import / other variant writers drop `note`                       | Low    | `note` is optional; untouched writers leave it null (test in T4)                                                                         |
| Saved carts show old labels                                          | Low    | Accepted in the spec (cosmetic)                                                                                                          |

## Open questions

None. All are resolved in the spec.
