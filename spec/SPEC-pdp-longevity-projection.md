# Spec: PDP Longevity & Projection section — V1

Status: approved (owner 2026-12-15: hours 4–6/6–10/12+, 4 segments, full-width placement)

## Objective

Every product page shows a "Longevity & projection" section built from the product's
existing `longevity` and `sillage` fields, so a shopper sees at a glance how long the
scent lasts and how far it carries. UI idea from the owner's reference screenshot
(two cards: an area graph of scent strength over time, and a segmented projection
meter); rebuilt in Ruvlora's own palette, fonts and spacing — not a copy.

## Data (no backend / DB change)

Already in the public product API and mapped in `frontend/web/src/lib/catalog-mappers.ts`:

| `longevity`    | Headline (proposed) | Graph x-axis |
| -------------- | ------------------- | ------------ |
| `moderate`     | 4–6 hrs             | 0–6 h        |
| `long_lasting` | 6–10 hrs            | 0–10 h       |
| `eternal`      | 12+ hrs             | 0–12 h       |

| `sillage`  | Meter (4 segments filled) | Copy (proposed)                                     |
| ---------- | ------------------------- | --------------------------------------------------- |
| `intimate` | 1 · Close to skin         | A skin scent — noticed only when someone leans in.  |
| `moderate` | 2 · Arm's length          | Noticed by people near you, never overpowering.     |
| `strong`   | 3 · Fills a room          | Leaves a clear trail; others notice you arrive.     |
| `enormous` | 4 · Whole room            | Bold and far-reaching. One or two sprays is plenty. |

Segment labels: Close to skin · Arm's length · Fills a room · Whole room.

## UI

- Full-width section between the purchase area and the Features/Reviews split, same
  container/padding as its neighbours, `border-hairline` top rule.
- Eyebrow "Performance" (gold, small) + serif heading "Longevity & projection".
- Two cards, `lg:grid-cols-2`, stacked below `lg`:
  - **Longevity card** — dark `footer-surface` background, white serif headline, SVG area
    graph in `accent-gold` (line + soft gold fill) peaking early then tapering; axis ticks
    in hours and phase labels Opening · Heart · Dry-down.
  - **Projection card** — `surface-warm` background, `brand` serif headline (the sillage
    label), 4-segment meter (filled = `brand`, empty = `hairline`), labels under each
    segment, one sentence of copy.
- Only one value present → that card alone (half width on desktop, so the graph never stretches). Neither present → section hidden.
- Graph is decorative (`aria-hidden`); the headline text + an sr-only sentence carry the
  meaning. Meter is `role="meter"` with `aria-valuenow/min/max` + `aria-valuetext`.

## Motion (GSAP, existing `ProductDetailAnimator` pattern, once on scroll-in)

- Graph: line draws left→right (stroke-dashoffset), fill fades/rises in behind it.
- Meter: filled segments grow left→right with a short stagger.
- `prefers-reduced-motion: reduce` → final state, no animation. No layout shift (SVG has
  fixed viewBox, meter fills use `scaleX`).

## Commands

`pnpm --filter web exec vitest run`, `pnpm --filter web typecheck`, `pnpm --filter web lint`.

## Files

- new `frontend/web/src/components/product/performance-section.tsx` (+ `.test.tsx`)
- `frontend/web/src/lib/catalog-mappers.ts` / `product-details.ts` / `product-detail-view.ts`:
  carry the raw `longevity` / `sillage` keys through
- `frontend/web/src/components/product/product-detail-animator.tsx`: the two animations
- `frontend/web/src/app/product/[slug]/page.tsx`: render the section

## Success criteria

- Section renders for each enum value with the right headline, axis, segment count, copy.
- Hidden when both null; single card when one is null.
- Projection card also shows a scent-radius ring illustration (rings ripple out to the level).
- Animations play once on scroll-in; none with reduced motion; CLS unchanged (0).
- Responsive at 320/640/768/1024/1280/1440; no horizontal overflow.
- Web unit tests, typecheck, lint green; checked in a real browser.

## Boundaries

- Always: tokens via `@theme` utilities, no `[var(--…)]`.
- Ask first: exact hours / copy (open questions below).
- Never: DB change, new dependencies.
- Added in build (owner request covers it): admin "Projection" select; workspace save accepts `sillage` (shared schema + API). Real products all had `sillage = null` and the admin could not set it.

## Out of scope (deferred)

- Per-product custom hours or admin-editable copy (needs a schema change).
- Season / time-of-day widgets.

## Open questions

1. Hour ranges per longevity value (table above).
2. Projection copy and 4th segment name "Whole room".
