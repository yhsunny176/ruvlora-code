# Spec Delta: Product page shows Full Presentation, Tester Unit and Decant as different products

Status: implemented, owner signed off (2026-12-15, Checkpoint D). Owner accepted: no single-type pixel compare; pre-existing contrast exception below.

## Objective

A shopper on a product page must be able to tell at a glance whether they are buying the full retail bottle, a tester, or a travel decant. Today all three look identical apart from the size number. When the shopper switches variant type, the **images, texts, size options and labels** change to match that type. The owner sets this up from the admin product editor (operation desk).

Users: shoppers in Bangladesh on mobile first (decants are the entry-price purchase), and the owner/manager setting up variants.

## Current behavior

- **Data:** `product_variants.variant_type` already stores `full_presentation | tester_unit | decant` (`backend/api/src/database/schema/catalog.ts`). `product_images.variant_id` already links an image to one variant.
- **Admin:** the Variants tab (`frontend/admin/src/components/products/tab-variants.tsx`, `variants/*`) picks a type with preset sizes (decant 2/3/5/10/15/30 ml) and an optional `variantName`. The Media tab can already link an uploaded image to a variant. There is no per-variant text field and no per-type standard text.
- **API:** the public product detail returns `variantType` and `variantName` per variant, but `PublicImageSchema` (`packages/shared/src/schemas/catalog.ts`) is only `{ url, alt }`. **The image's variant link is dropped**, so the storefront cannot show variant images.
- **Storefront PDP** (`frontend/web/src/components/product/variant-picker.tsx`, `image-gallery.tsx`, `lib/product-detail-view.ts`): one row of "{ml} ml" chips mixing all types, one gallery for every variant, one description. Cart lines already show `formatLabel` ("Full Bottle", "Tester", "Travel Decant" from `FORMAT_LABELS` in `frontend/web/src/lib/catalog-mappers.ts`); order items snapshot "100 ml · Tester" / "10 ml · Travel Decant" via `buildOrderVariantLabel` (`packages/shared/src/schemas/order-admin.ts`, full bottle = volume only); the cart image is always the product's first image.

## New behavior

### Storefront product page

1. **Type tabs, then sizes.** Above the sizes, a segmented control lists only the types the product has, in order **Full Presentation · Tester Unit · Decant** (owner decision; the same names as the admin `VARIANT_TYPE_CONFIG` labels). Picking a type shows only that type's sizes ("2 ml", "5 ml", "10 ml" ...). If a product has a single type, the tabs are hidden and the page looks as it does today, plus the type label (item 4).
2. **Default selection:** the current `getInitialVariant` rule (default size if in stock, else first in stock), and its type becomes the selected tab. Switching tab selects that type's first in-stock size (else its first size).
3. **Gallery follows the variant.** The product's **main images** are the images with no variant link plus the images linked to the main Full Presentation variant. Variant images are optional (owner, 2026-12-15): a Tester Unit or Decant with its own linked images shows only those; one without shows the main images, the same as the Full Presentation bottle. The main variant always shows the main images. Switching resets to the first image without layout shift. The cart line image uses the selected variant's first image (fallback: product primary image).
4. **Labels change.** A type badge next to the price ("Tester Unit", "Decant"; none for Full Presentation). The size heading reads "Bottle size" for Full Presentation/Tester Unit and "Decant size" for Decant. The `aria-live` status announces the type ("Selected Decant 10 ml at ৳…").
5. **"What you get" text block** under the size chips, changing with the selection:
   - **Standard type text:** one short paragraph per type, the same for every product, edited once in admin (see Admin, item 2). Not shown for a type whose text is empty.
   - **Variant note:** an optional extra line specific to that variant (e.g. "Decanted from batch 2025, glass atomizer"). Shown under the standard text when set.
   - Both render as plain text (no HTML).
6. Price, compare-at price, discount badge, stock state, SKU line, Add to cart / Buy now keep working per selected variant exactly as today. Meta `ViewContent`/`AddToCart` still send the variant id (no tracking change).

### Admin (operation desk)

1. **Variant note:** the Variants tab builder form and the edit flow get an optional "Note shown to shoppers" textarea, plain text, max 280 characters, with a character counter. The variants table shows a small "Note" marker when a variant has one.
2. **Standard type texts:** a new admin **Content → Variant Types** page (same pattern as Hero Badges) with three textareas (Full Presentation, Tester Unit, Decant), max 400 characters each, stored as the site-content key `variant_types` (public via `GET /settings/public`). Defaults are the owner-confirmed texts. Saving revalidates the storefront settings cache (existing `site-settings` tag). Edit permission: owner + manager, like other content keys. _(Changed from "Settings section" during planning: this is where the codebase edits storefront texts.)_
3. **Images per variant:** the Media tab's existing variant link stays. Each image card shows which variant it belongs to ("Decant · 10 ml" / "All variants"), so the owner can see the setup at a glance.

### One set of type names everywhere (owner: option A)

- One shared map in `packages/shared` (e.g. `VARIANT_TYPE_LABELS`): `full_presentation` → "Full Presentation", `tester_unit` → "Tester Unit", `decant` → "Decant". The storefront tabs/badges, cart `formatLabel`, `buildOrderVariantLabel` and the admin `VARIANT_TYPE_CONFIG.label` all read from it, so the names cannot drift apart again.
- New cart lines and **new** orders/invoices use the new names ("10 ml · Decant", "100 ml · Tester Unit"). A full presentation order item stays volume-only ("100 ml"), as today.
- **Old orders keep their stored labels** (snapshots are never rewritten). Carts already saved in a shopper's browser keep the old label text until the item is re-added; accepted, cosmetic only.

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

- [x] A product with Full Presentation 100 ml, Tester Unit 100 ml and Decant 5/10 ml shows three tabs; each tab shows only its sizes; the badge, size heading, "What you get" text and gallery change on every switch.
- [x] A Decant variant with 2 linked images shows exactly those 2; a Tester Unit or Decant with none shows the main images (unlinked + main-variant images, so a product whose only image is linked to the main variant still shows it); a product with no images shows today's placeholder.
- [x] A single-type product shows no tabs and no visual regression versus today (screenshot compare at 1440 and 375). _No tabs: unit test. Pixel compare not run; owner accepted 2026-12-15._
- [x] Cart line from a Decant shows "Decant", its size and the decant image; a new order stores "10 ml · Decant"; an order placed before the change still shows "10 ml · Travel Decant" in admin and invoices.
- [x] Storefront, cart, checkout, admin variant editor and new order labels all use the shared names (one source; a test fails if a type has no label).
- [x] Admin: owner saves a variant note and the three standard texts; they appear on the storefront after save (cache revalidated); over-limit input is rejected with a visible message in both UI and API (400).
- [x] Notes and standard texts containing `<script>` render as literal text.
- [x] Keyboard-only: tabs and sizes reachable and selectable; screen reader announces the selection; axe has no serious/critical violations on the PDP. _Keyboard + live region done; the new variant UI has no axe violations. Open: color-contrast (serious) on the gold Buy Now button (2.55:1) and the struck-through compare-at price (4.25:1), both from 2026-11-27, not this feature. **Accepted exception (owner, 2026-12-15):** tokens stay as they are._
- [x] Lighthouse Perf on the PDP does not drop and CLS stays < 0.05 while switching variants.
- [x] **Must not change:** prices, stock checks, `SELECT … FOR UPDATE` stock flow, order state machine, Meta event payloads, the shop listing cards.

## Commands

- Shared: `pnpm --filter @ruvlora/shared exec vitest run && pnpm --filter @ruvlora/shared build`
- API: `cd backend/api && pnpm db:generate && pnpm db:migrate` (dev DB) then `pnpm test`
- Web/Admin: `pnpm --filter web exec vitest run`, `pnpm --filter admin exec vitest run`, `pnpm --filter <pkg> typecheck`, `pnpm --filter <pkg> lint`
- E2E: `pnpm --filter web exec playwright test` (test API recipe in `tasks/HANDOFF.md`)

## Testing strategy

- **Shared (Vitest):** Zod for `note`, `variant_types`, `PublicImage.variantId` (limits, trimming, empty → null).
- **API (Jest):** public detail returns image `variantId` and variant `note`; admin create/update persists and validates `note`; settings key round-trip and public exposure.
- **Web (Vitest):** a pure helper (e.g. `lib/variant-view.ts`) that, given product + selected variant, returns the types, sizes for the type, gallery images with fallback, badge, heading and texts. Every branch (single type, no linked images, empty copy, sold-out sizes) has a test.
- **Admin (Vitest):** note field validation and counter; settings section save.
- **Browser (`/agent-skills:browser-testing-with-devtools`) + Playwright:** switch types on a seeded product, confirm images/text swap, cart line, zero console errors, all breakpoints.

## Boundaries (deltas only; everything else inherits CLAUDE.md)

- **Always:** test-first for the helper and the API changes; plain-text rendering; owner visual review of the proposed design before the `-r` responsive task is closed.
- **Ask first:** any change beyond the one nullable `note` column; changing preset sizes; per-type prices or price-per-ml display.
- **Never:** HTML/rich text in notes; touching order totals, stock or Meta payloads; rewriting labels stored on existing orders; redesigning sections of the page that the selection does not affect.

## Out of scope (deferred)

- `?variant=` deep links for ads/sharing (useful for decant ads; separate small spec).
- Type labels or "Decant from ৳…" on shop/listing cards.
- Price per ml.
- Per-variant SEO/meta tags.

## Open questions

1. ~~Default standard texts~~ Confirmed by the owner (2026-12-15) as true for current stock; used as the seeded defaults and editable in admin:
   - Full Presentation: "Original sealed retail bottle in its box."
   - Tester Unit: "The same original fragrance as the retail bottle, in a plain tester box. May come without a cap."
   - Decant: "Original fragrance hand-decanted from an authentic bottle into a travel atomizer."
2. ~~Tab labels~~ Decided: "Full Presentation · Tester Unit · Decant", used in cart, checkout and new orders too (option A). Old orders keep their stored labels.
