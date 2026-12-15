# Spec Delta: Product page shows Full Presentation, Tester Unit and Decant as different products

Status: proposed

## Objective

A shopper on a product page must be able to tell at a glance whether they are buying the full retail bottle, a tester, or a travel decant. Today all three look identical apart from the size number. When the shopper switches variant type, the **images, texts, size options and labels** change to match that type. The owner sets this up from the admin product editor (operation desk).

Users: shoppers in Bangladesh on mobile first (decants are the entry-price purchase), and the owner/manager setting up variants.

## Current behavior

- **Data:** `product_variants.variant_type` already stores `full_presentation | tester_unit | decant` (`backend/api/src/database/schema/catalog.ts`). `product_images.variant_id` already links an image to one variant.
- **Admin:** the Variants tab (`frontend/admin/src/components/products/tab-variants.tsx`, `variants/*`) picks a type with preset sizes (decant 2/3/5/10/15/30 ml) and an optional `variantName`. The Media tab can already link an uploaded image to a variant. There is no per-variant text field and no per-type standard text.
- **API:** the public product detail returns `variantType` and `variantName` per variant, but `PublicImageSchema` (`packages/shared/src/schemas/catalog.ts`) is only `{ url, alt }`. **The image's variant link is dropped**, so the storefront cannot show variant images.
- **Storefront PDP** (`frontend/web/src/components/product/variant-picker.tsx`, `image-gallery.tsx`, `lib/product-detail-view.ts`): one row of "{ml} ml" chips mixing all types, one gallery for every variant, one description. Cart lines already show `formatLabel` ("Tester", "Travel Decant"); the cart image is always the product's first image.

## New behavior

### Storefront product page

1. **Type tabs, then sizes.** Above the sizes, a segmented control lists only the types the product has, in order **Full Presentation · Tester Unit · Decant** (owner decision; the same names as the admin `VARIANT_TYPE_CONFIG` labels). Picking a type shows only that type's sizes ("2 ml", "5 ml", "10 ml" ...). If a product has a single type, the tabs are hidden and the page looks as it does today, plus the type label (item 4).
2. **Default selection:** the current `getInitialVariant` rule (default size if in stock, else first in stock), and its type becomes the selected tab. Switching tab selects that type's first in-stock size (else its first size).
3. **Gallery follows the variant.** The gallery shows only the images linked to the selected variant. If none are linked, it shows the product's general images (those with no variant link). Switching resets to the first image without layout shift. The cart line image uses the selected variant's first image (fallback: product primary image).
4. **Labels change.** A type badge next to the price ("Tester Unit", "Decant"; none for Full Presentation). The size heading reads "Bottle size" for Full Presentation/Tester Unit and "Decant size" for Decant. The `aria-live` status announces the type ("Selected Decant 10 ml at ৳…").
5. **"What you get" text block** under the size chips, changing with the selection:
   - **Standard type text:** one short paragraph per type, the same for every product, edited once in admin (see Admin, item 2). Not shown for a type whose text is empty.
   - **Variant note:** an optional extra line specific to that variant (e.g. "Decanted from batch 2025, glass atomizer"). Shown under the standard text when set.
   - Both render as plain text (no HTML).
6. Price, compare-at price, discount badge, stock state, SKU line, Add to cart / Buy now keep working per selected variant exactly as today. Meta `ViewContent`/`AddToCart` still send the variant id (no tracking change).

### Admin (operation desk)

1. **Variant note:** the Variants tab builder form and the edit flow get an optional "Note shown to shoppers" textarea, plain text, max 280 characters, with a character counter. The variants table shows a small "Note" marker when a variant has one.
2. **Standard type texts:** Settings gets a "Variant types" section with three textareas (Full Presentation, Tester Unit, Decant), max 400 characters each, stored in `site_settings` under a new public key `variant_type_copy`. Saving revalidates the storefront settings cache (existing `site-settings` tag). Edit permission: same as other storefront settings.
3. **Images per variant:** the Media tab's existing variant link stays. Each image card shows which variant it belongs to ("Decant · 10 ml" / "All variants"), so the owner can see the setup at a glance.

### API and shared contract

- `PublicImageSchema` gains `variantId: string | null` (additive; old clients ignore it).
- `PublicVariant` gains `note: string | null`.
- `product_variants` gains a nullable `note text` column (migration, approved via this spec). Admin variant create/update Zod: `note` optional, trimmed, ≤ 280 chars, empty string → null.
- `GET /settings/public` may return `variant_type_copy: { full_presentation, tester_unit, decant }` (strings, each ≤ 400). Missing key → no standard text shown.

## Proposed design (no screenshot exists; owner reviews in the browser before sign-off)

Extends `ruvlora-design/product-details.jpg`. **No new colors or fonts**; uses existing `@theme` tokens only (no `[var(--...)]`).

- Type tabs: full-width segmented control with 4 px radius, `border-input-border`; selected segment `bg-brand text-white` (the same language as today's selected size chip), 46 px min height (touch target), keyboard: arrow keys move within the group (`role="radiogroup"`).
- Size chips: unchanged style.
- Type badge: small 4 px pill in `bg-surface-subtle text-primary` with `accent-gold` icon, the same pattern as the "100% Authentic" chip.
- "What you get" block: `bg-surface-subtle` panel, 13–14 px sans text, max 3 short lines on mobile.
- Motion: a short crossfade on gallery/text swap per `DESIGN.md` §5, disabled under `prefers-reduced-motion`.
- Responsive at 320/640/768/1024/1280/1440: tabs never wrap into 2 lines (under 360 px they use the admin short labels "Full Box · Tester · Decant").

## Success criteria

- [ ] A product with Full Presentation 100 ml, Tester Unit 100 ml and Decant 5/10 ml shows three tabs; each tab shows only its sizes; the badge, size heading, "What you get" text and gallery change on every switch.
- [ ] A Decant variant with 2 linked images shows exactly those 2; a variant with none shows the general images; a product with no images shows today's placeholder.
- [ ] A single-type product shows no tabs and no visual regression versus today (screenshot compare at 1440 and 375).
- [ ] Cart line from a Decant shows "Travel Decant", its size and the decant image; checkout and order snapshot label unchanged ("10 ml · Travel Decant").
- [ ] Admin: owner saves a variant note and the three standard texts; they appear on the storefront after save (cache revalidated); over-limit input is rejected with a visible message in both UI and API (400).
- [ ] Notes and standard texts containing `<script>` render as literal text.
- [ ] Keyboard-only: tabs and sizes reachable and selectable; screen reader announces the selection; axe has no serious/critical violations on the PDP.
- [ ] Lighthouse Perf on the PDP does not drop and CLS stays < 0.05 while switching variants.
- [ ] **Must not change:** prices, stock checks, `SELECT … FOR UPDATE` stock flow, order state machine, Meta event payloads, the shop listing cards.

## Commands

- Shared: `pnpm --filter @ruvlora/shared exec vitest run && pnpm --filter @ruvlora/shared build`
- API: `cd backend/api && pnpm db:generate && pnpm db:migrate` (dev DB) then `pnpm test`
- Web/Admin: `pnpm --filter web exec vitest run`, `pnpm --filter admin exec vitest run`, `pnpm --filter <pkg> typecheck`, `pnpm --filter <pkg> lint`
- E2E: `pnpm --filter web exec playwright test` (test API recipe in `tasks/HANDOFF.md`)

## Testing strategy

- **Shared (Vitest):** Zod for `note`, `variant_type_copy`, `PublicImage.variantId` (limits, trimming, empty → null).
- **API (Jest):** public detail returns image `variantId` and variant `note`; admin create/update persists and validates `note`; settings key round-trip and public exposure.
- **Web (Vitest):** a pure helper (e.g. `lib/variant-view.ts`) that, given product + selected variant, returns the types, sizes for the type, gallery images with fallback, badge, heading and texts. Every branch (single type, no linked images, empty copy, sold-out sizes) has a test.
- **Admin (Vitest):** note field validation and counter; settings section save.
- **Browser (`/agent-skills:browser-testing-with-devtools`) + Playwright:** switch types on a seeded product, confirm images/text swap, cart line, zero console errors, all breakpoints.

## Boundaries (deltas only; everything else inherits CLAUDE.md)

- **Always:** test-first for the helper and the API changes; plain-text rendering; owner visual review of the proposed design before the `-r` responsive task is closed.
- **Ask first:** any change beyond the one nullable `note` column; changing preset sizes; per-type prices or price-per-ml display.
- **Never:** HTML/rich text in notes; touching order totals, stock or Meta payloads; redesigning sections of the page that the selection does not affect.

## Out of scope (deferred)

- `?variant=` deep links for ads/sharing (useful for decant ads; separate small spec).
- Type labels or "Decant from ৳…" on shop/listing cards.
- Price per ml.
- Per-variant SEO/meta tags.

## Open questions

1. Default standard texts for you to confirm, or rewrite in admin later. Facts must be true for your stock:
   - Full Presentation: "Original sealed retail bottle in its box."
   - Tester Unit: "The same original fragrance as the retail bottle, in a plain tester box. May come without a cap."
   - Decant: "Original fragrance hand-decanted from an authentic bottle into a travel atomizer."
2. ~~Tab labels~~ Decided: "Full Presentation · Tester Unit · Decant". Cart, checkout and order labels stay "Full Bottle / Tester / Travel Decant" (stored order snapshots and invoices must not change). Should **new** cart lines use the new names too? Old orders keep their stored labels either way.
