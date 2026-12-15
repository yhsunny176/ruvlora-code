# Todo: PDP variant differentiation

Spec: `spec/SPEC-pdp-variant-differentiation.md`. Plan, decisions and the universal skill table: `tasks/plan-pdp-variants.md`. **Every task also follows that table.**
Gate per touched package: `pnpm --filter <pkg> typecheck`, `pnpm --filter <pkg> lint`, tests (api: `pnpm test` in `backend/api`; web/admin/shared: `pnpm exec vitest run`).

---

## Phase 1: Contract and data

### T1: Shared type names + new order labels

**Skills:** `/agent-skills:test-driven-development`, `/agent-skills:api-and-interface-design`, `/agent-skills:doubt-driven-development` (order labels are financial records)
**Description:** Add `VARIANT_TYPE_LABELS` ("Full Presentation", "Tester Unit", "Decant") and `VARIANT_TYPE_SHORT_LABELS` ("Full Box", "Tester", "Decant") to `packages/shared`. `buildOrderVariantLabel` uses them: "10 ml · Decant", "100 ml · Tester Unit", full presentation stays "100 ml".

- [x] A test fails if any `ProductVariantTypeEnum` value has no label
- [x] New labels in `buildOrderVariantLabel`; tests asserting the old names updated; a test proves a stored old label ("10 ml · Travel Decant") is returned unchanged by the order/invoice readers
      **Files:** `packages/shared/src/schemas/catalog.ts` (or `order-admin.ts`), its spec, api specs asserting old labels. **Deps:** none. **Scope:** S

### T2: Shared schemas: note, image variantId, `variant_types`

**Skills:** `/agent-skills:test-driven-development`, `/agent-skills:api-and-interface-design`, `/agent-skills:security-and-hardening` (plain-text limits)

- [x] `AdminVariantInputSchema.note`: optional, trimmed, ≤ 280, `''` → `null`; `PublicVariantSchema.note: string | null`; `PublicImageSchema.variantId: string | null`
- [x] `SITE_CONTENT_SCHEMAS.variant_types` = `{ full_presentation, tester_unit, decant }` strings ≤ 400 (empty allowed); `DEFAULT_VARIANT_TYPE_COPY` holds the 3 owner-confirmed texts; not owner-only (owner + manager edit)
- [x] Vitest covers limits, trimming, defaults; `pnpm --filter @ruvlora/shared build`
      **Files:** `catalog.ts`, `site-content.ts`, 2 specs. **Deps:** none. **Scope:** S

### T3: DB `product_variants.note` (approved in the spec)

**Skills:** `/agent-skills:deprecation-and-migration` (additive, nullable, zero-downtime), `/agent-skills:doubt-driven-development`

- [x] `note: text('note')` nullable in `backend/api/src/database/schema/catalog.ts`; `pnpm db:generate` produces only `ALTER TABLE ... ADD COLUMN "note" text`; `pnpm db:migrate` on the dev DB
      **Verify:** generated SQL reviewed; api build green. **Deps:** none. **Scope:** XS

### T4: API: persist note, expose note + image variantId

**Skills:** `/agent-skills:test-driven-development`, `/agent-skills:api-and-interface-design`, `/agent-skills:security-and-hardening`

- [x] Admin variant create/update stores `note` (Zod-validated; 400 over 280); admin product read returns it
- [x] `GET /catalog/products/:slug` returns `variants[].note` and `images[].variantId`; inactive variants' images are not exposed with a dangling id (falls back to `null`)
- [x] CSV import and other variant writers still work with `note` absent (null)
      **Files:** `products.service.ts`, `public-catalog.ts`, 2 specs. **Deps:** T2, T3. **Scope:** M

### Checkpoint A

- [x] shared + api suites green; dev DB migrated; `curl` of a public product shows `note` and `variantId`

---

## Phase 2: Admin (operation desk)

### T5: Variant note field + table marker

**Skills:** `/agent-skills:frontend-ui-engineering`, `/agent-skills:test-driven-development`, `/agent-skills:browser-testing-with-devtools`; admin table look per memory (match All Products components)

- [x] Builder form: "Note shown to shoppers" textarea, live counter `n/280`, error message over the limit, saved on create and edit
- [x] Ledger table: small "Note" marker when set; `VARIANT_TYPE_CONFIG` labels read from the shared `VARIANT_TYPE_LABELS`
- [x] Vitest (node env; mock `useCan` per HANDOFF) + live save/reload check _(live check skipped 2026-12-15: owner said Turnstile blocked login, no need; covered by Checkpoint B)_
      **Files:** `variants/variant-builder-form.tsx`, `variants/variants-ledger-table.tsx`, `variants/variant-types.ts`, `tab-variants.tsx`, test. **Deps:** T4. **Scope:** M

### T5b (done 2026-12-15, owner request): variant images in the Variants tab + Decant presets 15/20/25/30

- [x] Upload images inside the variant form (`variants/variant-images.ts`); storefront use is still T8/T10

### T6: Media cards show their variant

**Skills:** `/agent-skills:frontend-ui-engineering`, `/agent-skills:browser-testing-with-devtools`

- [x] Each gallery card shows "Decant · 10 ml" or "All variants", using the existing `variantLabelMap`
      **Files:** `components/products/tab-media.tsx`, test. **Deps:** T5 (labels). **Scope:** XS

### T7: Content → Variant Types editor

**Skills:** `/agent-skills:frontend-ui-engineering`, `/agent-skills:test-driven-development`, `/agent-skills:browser-testing-with-devtools`; copy the `hero-badges` page/form pattern

- [x] New page `content/variant-types` with 3 textareas (counters, ≤ 400), prefilled with saved values or the defaults; save shows success/error toasts; nav item under Content
- [x] Saving revalidates the storefront (`site-settings` tag) through the existing flow; staff without permission get the existing 403 behaviour
      **Files:** `app/(dashboard)/content/variant-types/page.tsx`, `components/content/variant-types-form.tsx`, `components/layout/nav-config.ts`, test. **Deps:** T2. **Scope:** M

### Checkpoint B

- [x] Owner edits a variant note and the type texts in admin; `GET /settings/public` and the product API return them

---

## Phase 3: Storefront

### T8: `variant-view` helper + mappers (TDD)

**Skills:** `/agent-skills:test-driven-development`, `/agent-skills:code-simplification`
**Description:** Pure function: (product, selectedVariantId, typeCopy) → `{ types[], selectedType, sizesForType[], galleryImages[], badge, sizeHeading, standardText, note, liveStatus }`.

- [x] Mappers carry `variantType`, `note`, image `variantId`; `FORMAT_LABELS` comes from the shared labels; type unions updated
- [x] Tests for every branch: single type, all three types, variant with/without linked images (without = main images: unlinked + main-variant images), product whose only image is linked to the main variant, product with no images, empty standard text, sold-out sizes, switching type picks the first in-stock size, default selection unchanged
      **Files:** `lib/variant-view.ts` (+ spec), `lib/catalog-mappers.ts`, `lib/product-detail-view.ts`, `lib/product-details.ts`. **Deps:** T4. **Scope:** M

### T9: Type tabs, sizes, badge, heading, "What you get" (desktop)

**Skills:** `/agent-skills:frontend-ui-engineering`, `/agent-skills:browser-testing-with-devtools`, `/agent-skills:accessibility-engineering`, `impeccable` (polish against `product-details.jpg`)

- [x] Segmented type control (`role="radiogroup"`, arrow keys, 46 px targets), hidden for single-type products; size chips filtered by type; badge next to the price; "Bottle size"/"Decant size"; plain-text panel; `aria-live` announces "Selected Decant 10 ml at ৳…"
- [x] PDP page loads `variant_types` copy (fallback: defaults); Meta `ViewContent`/`AddToCart` payloads unchanged (existing tests stay green)
      **Files:** `components/product/variant-picker.tsx`, new `components/product/variant-type-tabs.tsx`, new `components/product/variant-info-panel.tsx`, `app/product/[slug]/page.tsx`, `lib/site-content.ts`. **Deps:** T8. **Scope:** M

### T10: Gallery + cart image follow the variant

**Skills:** `/agent-skills:frontend-ui-engineering`, `/agent-skills:browser-testing-with-devtools`, `.agents/skills/gsap-react` + `gsap-performance`, `meta-pixel-capi` (confirm no tracking change)

- [x] Client wrapper holds the selected variant; gallery shows `galleryImages`, resets to the first image on switch, no layout shift, short crossfade (none under reduced motion)
- [x] Add to cart / Buy now use the variant's first image and the new `formatLabel`
      **Files:** new `components/product/product-purchase-area.tsx`, `image-gallery.tsx`, `variant-picker.tsx`, `app/product/[slug]/page.tsx`, test. **Deps:** T9. **Scope:** M

### T10-r: Responsive pass

**Skills:** `/agent-skills:frontend-ui-engineering`, `/agent-skills:browser-testing-with-devtools`

- [x] 320/640/768/1024/1280/1440: tabs on one line (short labels under 360 px), chips wrap cleanly, panel ≤ 3 lines on mobile, 1440 fidelity intact; screenshots saved for owner review
      **Deps:** T10. **Scope:** S

### Checkpoint C

- [x] Owner reviews the proposed design in the browser and approves or requests changes (approved 2026-12-15)

---

## Phase 4: Verify and close

### T11: E2E, accessibility, performance gate

**Skills:** `/agent-skills:browser-testing-with-devtools`, `/agent-skills:accessibility-engineering`, `/agent-skills:performance-optimization`, `/agent-skills:code-review-and-quality`, `/agent-skills:documentation-and-adrs`

- [x] Playwright: on a product with all three types, switch types and assert sizes, badge, texts and images; Decant → cart shows "Decant" + its image; place a COD order → admin shows "10 ml · Decant"; an old order still shows its stored label _(old label: API tests `order-transitions.spec.ts`; e2e uses the in-stock 5 ml decant)_
- [x] axe: no serious/critical violations on the PDP; keyboard-only selection works _(keyboard OK; new UI clean; 2 pre-existing color-contrast fails accepted by owner)_
- [x] Lighthouse Perf on the PDP not lower than before; CLS < 0.05 while switching; zero console errors _(LCP 171 vs 177 ms single-type, CLS 0; switch CLS asserted in e2e; only guest 401s)_
- [x] Every spec success criterion ticked (2 open, noted in spec); spec `Status: implemented`; test data purged and stock restored
      **Files:** `frontend/web/e2e/pdp-variants.spec.ts`, spec status. **Deps:** Checkpoint C. **Scope:** S

### Checkpoint D

- [x] Owner sign-off (2026-12-15); HANDOFF updated; next: production readiness (`tasks/todo-production-readiness.md` PR-01)
