# Todo: Gift items in admin manual orders

Plan: `tasks/plan-gift-items.md`. Owner approved the schema change 2026-12-15.
Skills: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`;
UI tasks also `/agent-skills:frontend-ui-engineering` + `/agent-skills:browser-testing-with-devtools`.

## T1: DB column + shared schema

**Description:** Add `is_gift` to `order_items`; add `isGift` (default false) to admin manual/edit item schemas only.
**Acceptance criteria:**

- [x] Migration adds `is_gift boolean not null default false`; applied to dev DB
- [x] `AdminManualOrderSchema.items` accepts `isGift`; duplicate key is `(variantId, isGift)`; at least 1 line (paid or gift)
- [x] Checkout (storefront) schema unchanged
      **Verification:** shared vitest (new cases: same variant paid+gift ok, two gift lines same variant rejected, gift-only ok); `pnpm --filter @ruvlora/shared build`; api typecheck
      **Dependencies:** owner approval
      **Files:** `backend/api/src/database/schema/orders.ts`, new migration, `packages/shared/src/schemas/order-admin.ts`, its spec
      **Scope:** S

## T2: API creates gift lines

**Description:** `createManualOrder` prices gift lines at 0 with `original_unit_price` = catalog price, checks stock on summed qty per variant under one lock, adds gifts to the history note; detail mapper returns `isGift`.
**Acceptance criteria:**

- [x] Gift line stored at ৳0, totals exclude it, stock goes down
- [x] Paid 1 + gift 1 of a variant with stock 1 → 409, nothing written
- [x] `AdminOrderDetail.items[].isGift` present
      **Verification:** Jest repository/service tests (red first); live POST on test API :4100, order purged after
      **Dependencies:** T1
      **Files:** `orders/orders.repository.ts`, `orders/orders.service.ts`, `orders/orders-admin.mappers.ts`, shared detail schema, spec
      **Scope:** M

## T3: Admin form gift section

**Description:** Draft lines carry `isGift`; new `manual/gift-lines.tsx` (collapsed "Add a free gift" button → `VariantPicker` gift mode → gift rows with badge); summary panel "Free gifts" row; payload sends `isGift`.
**Acceptance criteria:**

- [x] Gift added, priced Free, worth shown, total unchanged; shared-stock cap works
- [x] Gift-only order submits
- [x] Keyboard: open picker, add, close with Esc, remove — all by keyboard
      **Verification:** vitest for `lib/manual-order.ts` (summary + payload); admin tsc/lint; browser create on :3001 → order detail shows gift
      **Dependencies:** T2
      **Files:** `lib/manual-order.ts`, `components/orders/manual/gift-lines.tsx`, `manual-order-form.tsx`, `order-summary-panel.tsx`, `variant-picker.tsx` (placeholder/addedIds prop only)
      **Scope:** M

## Checkpoint A

- [x] api/admin/shared tests + typecheck green
- [x] Owner creates one gift order in the browser and approves the look (owner 2026-12-16)

## T4: Edit order keeps gifts

**Acceptance criteria:**

- [x] Edit page loads gifts into the gift section; saving keeps them at ৳0
- [x] Repo edit keys old lines by `(variantId, isGift)`; stock diff correct when a gift is added/removed
      **Verification:** Jest for edit path; vitest for `lib/order-edit.ts`; browser edit
      **Dependencies:** T3
      **Files:** `orders/orders.repository.ts`, spec, `frontend/admin/src/lib/order-edit.ts`
      **Scope:** S

## T5: Admin detail + invoices

**Acceptance criteria:**

- [x] Order detail, A4 invoice, thermal receipt show gifts after paid lines with "Gift" and "Free"
      **Verification:** admin vitest (render text); print preview in browser
      **Dependencies:** T2
      **Files:** `components/orders/order-detail.tsx`, `invoice/*`, `invoice/thermal-receipt.tsx`
      **Scope:** S

## T6: Storefront order view

**Acceptance criteria:**

- [x] `/account/orders/:id` shows "Gift" pill + "Free"; list item count unaffected otherwise
      **Verification:** api test for `customer-orders.service` field; web vitest; browser check
      **Dependencies:** T2
      **Files:** `orders/customer-orders.service.ts`, shared customer order schema, `web/src/components/account/my-order-detail.tsx`
      **Scope:** S

## T7: Numbers skip gifts

**Acceptance criteria:**

- [x] Sales report + sales-orders discount sums exclude gift lines
- [x] `soldQuantitySql` and dashboard top sellers exclude gift lines
- [x] Meta Purchase `contents` exclude gift lines (value unchanged)
      **Verification:** Jest with a fixture order (paid + gift); report totals checked live on test API
      **Dependencies:** T2
      **Files:** `reports/reports.service.ts`, `reports/sales-orders.query.ts`, `catalog/public-catalog.ts`, `dashboard/dashboard.service.ts`, `orders/meta-purchase.service.ts`
      **Scope:** M

## Checkpoint B

- [x] Report for a day with one gift order: revenue and discount match by hand (owner 2026-12-16)

## T3-r: Responsive + e2e

**Acceptance criteria:**

- [x] Gift rows and summary fit 320/640/768/1024/1280/1440 without overflow; 44px targets on mobile
- [x] Playwright: create gift order → detail shows gift → cancel → stock restored
      **Verification:** Chrome DevTools at each width; `pnpm --filter web exec playwright test` (or admin e2e spec)
      **Dependencies:** T3–T6
      **Scope:** S

## Checkpoint C

- [x] `pnpm ci:check` green; HANDOFF updated; pushed to `dev`
