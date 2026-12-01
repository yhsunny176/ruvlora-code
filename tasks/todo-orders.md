# Task List: Sales — Order Management, Invoice, Manual Order & Sales Pages

Plan: [tasks/plan-orders.md](plan-orders.md). Slices are 5 files or fewer. Logic is test-first. Every task ends with typecheck + tests + lint for the touched packages, then HANDOFF, commit and push to `dev` (`ruvlora-workflow`).

Skills: `ruvlora-workflow`, `incremental-implementation`, `test-driven-development`, `api-and-interface-design` (Phase 1), `frontend-ui-engineering` (Phases 2–5).

---

## Phase 1: Backend foundation

### Task O-1: Shared admin order contracts ✅ (2026-11-30)

**Description:** Add `packages/shared/src/schemas/order-admin.ts` with these schemas:

- `AdminOrderListQuerySchema`: `q`, `status` (one or comma list), `from`, `to`, `zoneId`, `source`, `page`, `limit` ≤ 100, `sort`.
- `AdminOrderListItemSchema`: id, orderNumber, customer name/email/phone, `items[]` (productName, variantLabel, quantity), `totalQuantity`, `itemCount`, subtotal, `discountTotal`, deliveryCharge, total, `shippingMethod` (zone name), status, source, createdAt.
- `AdminOrderListResponseSchema`: items, meta and `statusCounts`.
- `AdminOrderDetailSchema`.
- `ORDER_TRANSITIONS` + `nextOrderStatuses(status)`, moved here from `orders.service.ts` so admin can use them.
- `OrderSourceEnum`: `web | phone | whatsapp | facebook | instagram | walk_in | other`.

**Acceptance criteria:**

- [x] Query schema coerces strings from the URL (page, limit, status list) and rejects bad dates/UUIDs.
- [x] `nextOrderStatuses` returns exactly the current map (state machine unchanged).
- [x] Exported from the package index; `pnpm --filter @ruvlora/shared build` passes.

**Verification:** `pnpm --filter @ruvlora/shared exec vitest run`, typecheck.
**Dependencies:** None
**Files:** `packages/shared/src/schemas/order-admin.ts`, `packages/shared/src/index.ts`, `packages/shared/test/order-admin.spec.ts`
**Scope:** S

### Task O-2: API — All Orders list (search, filters, counts, items summary) ✅ (2026-11-30)

**Description:** Replace `GET /admin/orders` with a Zod-parsed query (`ZodValidationPipe(AdminOrderListQuerySchema)`). Return list items in the O-1 shape from one SQL query: zone name via join, items aggregated with `json_agg` ordered by item id, `discountTotal` = order discount + Σ(original − unit) × qty where known. Add `statusCounts` for the current filters, ignoring the status filter itself. Search covers order number, phone (with or without +88), name and email.

**Acceptance criteria:**

- [x] Filters combine (status list + date range + zone + source + q) and paginate; counts match.
- [x] No N+1 (one list query + one count query + one counts query).
- [x] Response parses with `AdminOrderListResponseSchema` in the spec.

**Verification:** `pnpm --filter @ruvlora/api test -- orders-admin`.
**Dependencies:** O-1
**Files:** `orders-admin.controller.ts`, `orders.service.ts`, `orders.repository.ts`, `backend/api/test/orders-admin.spec.ts`
**Scope:** M

### Task O-3: API — order detail, notes and transition hardening ✅ (2026-11-30)

**Description:**

- `GET /admin/orders/:id` adds zone name and charge, history with the admin's display name, and the phone's history (delivered/returned/cancelled counts).
- New `PATCH /admin/orders/:id/notes` takes `adminNotes`/`courierNotes` (Zod, max 500).
- Transitions use the shared `nextOrderStatuses`. An invalid transition returns **409**. Restock on cancel/return happens once only: the row lock already makes a repeat a 409, and a test proves it.
- No new role limits (owner decision 4): any signed-in admin may transition.

**Acceptance criteria:**

- [x] Cancel then cancel again: second call 409, stock restored once, one `inventory_logs` row per item.
- [x] Every transition writes `order_status_history` with actor and note.
- [x] Notes endpoint works for all roles and writes no history.

**Verification:** `pnpm --filter @ruvlora/api test -- orders`.
**Dependencies:** O-1
**Files:** `orders-admin.controller.ts`, `orders.service.ts`, `orders.repository.ts`, `backend/api/test/order-transitions.spec.ts`
**Scope:** M

### Task O-4: DB — order source & item snapshots (**approved 2026-11-30**) ✅ (2026-11-30, migration `0010_hesitant_chronomancer` applied to dev)

**Description:** Drizzle migration `0010`:

- `orders.source varchar(20) not null default 'web'`
- `orders.created_by_admin_id uuid null`
- `order_items.variant_label varchar(60) null`
- `order_items.original_unit_price numeric(10,2) null`

`createAtomicOrder` writes the label (volume + format) and the pre-discount price. Apply to the dev DB.

**Acceptance criteria:**

- [x] `pnpm db:generate` + `pnpm db:migrate` clean on dev; `db:check` passes.
- [x] A new storefront order stores the label and original price; old rows stay valid (nulls).
- [ ] O-2 list shows `variantLabel` (falls back to `"{volume} ml"`) and the exact discount.

**Verification:** API tests + one real checkout on dev, then inspect the row.
**Dependencies:** O-2 (can land before it; O-2 then reads the new columns)
**Files:** `schema/orders.ts`, `migrations/0010_*.sql` (+ meta), `orders.repository.ts`, `backend/api/test/orders-repository.spec.ts`
**Scope:** M

## Checkpoint A: Backend foundation ✅ (2026-11-30)

- [x] `pnpm --filter @ruvlora/api test`, shared tests, typecheck green.
- [x] Real storefront order on dev returns correctly from list and detail (checked with curl + admin token).
- [x] Owner answered plan questions 1–5.

---

## Phase 2: All Orders and order detail (admin)

### Task O-5: Sidebar Sales menu + admin orders client ✅ (2026-11-30)

**Description:** Change the `nav-config.ts` Sales children to: All Orders, Manual Order, Pending Confirmation (`/orders?status=pending`), Returns & Cancellations, Coupons, Sales Report. Remove Call Queue. Items whose page doesn't exist yet stay hidden behind a `ready` flag, so no link 404s. Add `lib/admin-orders-client.ts` (list, detail, transition, notes) parsed with the shared schemas, plus TanStack Query keys.

**Acceptance criteria:**

- [x] Active state is right for the query-string item (Pending vs All Orders).
- [x] Role filtering unchanged; nav spec updated.
- [x] Client rejects malformed API data (schema parse) with a readable error.

**Verification:** `pnpm --filter @ruvlora/admin exec vitest run`, typecheck.
**Dependencies:** O-1
**Files:** `components/layout/nav-config.ts`, `components/layout/sidebar*.tsx` (active match), `lib/admin-orders-client.ts`, `test/nav-config.spec.ts`, `test/admin-orders-client.spec.ts`
**Scope:** M

### Task O-6: All Orders page (`/orders`) ✅ (2026-11-30)

**Description:** Table matching `all-products.jpg` and reusing the All Products components.

- Columns: Order ID, Customer, Email, Phone (`tel:`), Product, Variant, Qty, Total (৳), Discount, Shipping, Status badge, Actions.
- Actions: **eye → `/orders/[id]`**, **receipt → `/orders/[id]/invoice`** (new tab).
- Multi-item rows show the first item plus a "+N more" chip that expands.
- Stats cards per status (from `statusCounts`), filter panel (status, date, zone, source), search, pagination, all state in the URL (nuqs or the pattern All Products uses).
- States: skeleton, empty, no results, error.

**Acceptance criteria:**

- [x] All 12 columns present; money formatted as BDT; no horizontal overflow at 1440.
- [x] Filters/search/page survive reload and back/forward.
- [x] Clicking Pending Confirmation in the sidebar shows only pending orders.

**Verification:** Vitest for row formatting (`lib/order-list-format.ts`). Headless Edge check with mocked API (scratch `pw/`), then against real dev data. (Done with mocked API in headless Edge: 1440 fits with 0 overflow, 1280/1024 scroll inside the table only, left for O-8. Real-data check needs an admin login; do it at Checkpoint B.)
**Dependencies:** O-2, O-5
**Files:** `app/(dashboard)/orders/page.tsx`, `components/orders/orders-table.tsx`, `components/orders/order-status-badge.tsx`, `components/orders/order-filter-panel.tsx`, `lib/order-list-format.ts` (+ spec)
**Scope:** M

### Task O-7: Order detail page (`/orders/[id]`) + status dialog ✅ (2026-11-30, layout = existing admin cards, owner OK)

**Description:** Full page with these blocks:

- customer (tap-to-call, phone history counts)
- delivery (address, district, zone, charge)
- items table with label, unit, original price and discount
- BDT totals ("Collect ৳X on delivery")
- status timeline from history
- admin/courier notes (save via O-3)
- source badge + created-by

"Change status" opens `ui/modal` offering only `nextOrderStatuses`. A reason is required for cancel/return, and the dialog warns that stock will be restored. Header buttons: Print invoice, Back to orders.

**Acceptance criteria:**

- [x] pending → confirmed → shipped → delivered works and the timeline updates without a reload.
- [x] Cancel shows the restock warning; stock visibly restored in All Products.
- [x] 409 shows a toast and refetches.

**Verification:** Vitest for the dialog's option logic; manual run on a real dev order.
**Dependencies:** O-3, O-6
**Files:** `app/(dashboard)/orders/[id]/page.tsx`, `components/orders/order-detail.tsx`, `components/orders/order-status-dialog.tsx`, `components/orders/order-timeline.tsx`, `test/order-status-dialog.spec.tsx`
**Scope:** M

### Task O-8: Orders responsive pass (list + detail) ✅ (2026-11-30)

**Done:** table from 1360px (Email folds under the customer name below 1400px, table min width 960); `order-card-list.tsx` below 1360px (1 col phones, 2 cols from 640). Detail items table drops Unit price under the product name below 640px. **Original description:** 1024/1280/1440, plus a card list under 768 (stacked fields, actions as buttons), usable at 360. Same pattern as the All Products 1440 fit.

**Acceptance criteria:** ✅ No overflow at 320/375/768/1024/1280/1440; 24px+ hit targets; detail blocks stack.
**Verification:** Headless Edge sweep screenshots.
**Dependencies:** O-7
**Files:** `orders-table.tsx`, `components/orders/order-card-list.tsx`, `order-detail.tsx`
**Scope:** S

## Checkpoint B: Orders operable

- [ ] Real storefront order → visible in All Orders → confirmed → shipped → delivered; a second order cancelled with stock back and history rows correct.
- [ ] Admin build + tests green. Review with the owner.

---

## Phase 3: Invoice

### Task O-9: Invoice design proposal (approval gate) ✅ (2026-11-30, approved)

**Description:** Static HTML mock of a minimal A4 invoice using the `DESIGN.md` tokens.

- Header: logo top-left; "Invoice", number and date top-right.
- Store block, Bill to / Ship to.
- Items table: product, variant, qty, unit, discount, amount.
- Totals: subtotal, discount, delivery (zone), **Total due on delivery**.
- Payment: Cash on Delivery; status; thank-you line.
- Footer: hotline, website.
- One accent colour, plenty of white space, prints in black and white.

Store block shows only the company name **Ruvlora** and **ruvlora.official@gmail.com** (owner decision 6). Show the mock to the owner (screenshot).

**Owner changes applied:** no "Ruvlora" text under the logo (email only), no order status, no "check the parcel" line; instead: "Returning the parcel? The return delivery fee must be paid to the courier service or to Ruvlora." No signature line. Footer shows no page count (HTML can't number pages reliably).

**Acceptance criteria:** ✅ Owner approves or gives changes; the approved image is saved to `ruvlora-design/admin-panel/invoice.jpg`.
**Dependencies:** None (can run in parallel with Phase 2)
**Files:** `ruvlora-design/admin-panel/invoice.jpg` (mock HTML stays in scratch)
**Scope:** XS

### Task O-10: Invoice page (`/orders/[id]/invoice`, A4) ✅ (2026-11-30)

**Description:** Route in a `(print)` group (no sidebar) that renders `InvoiceDocument` from the order detail. "Print / Save as PDF" calls `window.print()`. `print-invoice.css` sets `@page A4`, mm-based widths and no breaks inside rows. Store block = `NEXT_PUBLIC_STORE_NAME` (Ruvlora) + `NEXT_PUBLIC_STORE_EMAIL` only (dummy values in `.env.example`) until Settings 5.6c. Invoice number = order number.

**Acceptance criteria:**

- [x] Matches the approved mock; 1 item and 15 items both print cleanly (15 can flow to page 2 with a repeated table header).
- [x] Logo is crisp (SVG) in print; amounts in ৳ with 2 decimals; no app chrome printed.

**Verification:** Vitest for `lib/invoice-format.ts` (totals, discount lines, labels). Edge print-to-PDF check.
**Dependencies:** O-7, O-9
**Files:** `app/(print)/orders/[id]/invoice/page.tsx`, `app/(print)/layout.tsx`, `components/orders/invoice/invoice-document.tsx`, `styles/print-invoice.css`, `lib/invoice-format.ts` (+ spec)
**Scope:** M

### Task O-10b: Bulk invoices + 80mm thermal layout ✅ (2026-12-01)

**Description:** Bulk select in All Orders → "Print invoices" → `/orders/invoices?ids=` (max 50, page break between orders). Layout toggle A4 / 80mm thermal, remembered in localStorage.

**Done:** tick boxes on table rows/cards (selection kept across pages, in pick order), `orders-bulk-bar.tsx` -> `/orders/invoices?ids=` (≤ 50, failed loads listed, not printed). A4 / 80mm switch on both invoice pages (`invoice-print-shell.tsx`, localStorage `ruvlora.admin.invoice-layout`). Receipt = named `@page thermal` 80×297mm (Chromium ignores `80mm auto`); print hides every top-level element except the invoice (`body:has(.invoice-screen)`), else the toaster forced an extra A4 page.

**Acceptance criteria:** ✅ 10 orders print as 10 pages; thermal fits 72mm printable width with no overflow.
**Dependencies:** O-10
**Files:** `app/(print)/orders/invoices/page.tsx`, `components/orders/invoice/invoice-layout-toggle.tsx`, `print-invoice.css`, `orders-table.tsx` (bulk action)
**Scope:** S–M

## Checkpoint C: Invoice

- [ ] Owner prints a real order invoice from the eye/receipt actions and from bulk.

---

## Phase 4: Manual Order

### Task O-11: API — manual order + lookups (test-first) ✅ (2026-12-01)

**Description:**

- First add specs that pin current checkout behaviour.
- Extract `placeOrderInTx` from `createAtomicOrder`; checkout keeps its behaviour.
- Add `POST /admin/orders/manual` (`AdminManualOrderSchema`): customer (name, BD phone, email?), address, district, city/thana, zoneId, items (variantId, qty), `source`, `note`, `initialStatus` (`confirmed` default, `pending` allowed), optional `discount` {type, value} and `deliveryChargeOverride` (any admin; recorded in history).
- No Turnstile. Blocklisted phone/IP is refused unless the **owner** sends `blocklistOverrideReason` (owner role only; reason logged in history). Sets `created_by_admin_id`. History: "Created manually by {admin}".
- Lookups: `GET /admin/orders/lookup/customer?phone=` (name/email/address/order counts) and `GET /admin/orders/lookup/variants?q=` (product, label, net price, stock, image).

**Acceptance criteria:**

- [x] Stock decremented under row lock; oversell returns 409 with "only N left"; prices are server-side.
- [x] Blocklisted phone: 403 for non-owners, accepted for the owner with a reason; the order appears in All Orders with source + creator.
- [x] Existing checkout specs still pass unchanged.

**Verification:** `pnpm --filter @ruvlora/api test` (212 pass). Live on dev: WhatsApp order `RL-20261130-2AG0` confirmed, stock 8 -> 7, then cancelled (restored to 8).

**Notes:** no role limit on discounts (owner decision 4); blocklist override owner-only. `toLocalBdPhone` (orders) vs auth `normalizeBdPhone` (+880). Pre-existing: order number date is UTC (`RL-20261130-…` created on 1 Dec in Dhaka); small follow-up.
**Dependencies:** O-3, O-4
**Files:** `orders.repository.ts`, `orders-admin.controller.ts`, `orders.service.ts`, `packages/shared/src/schemas/order-admin.ts`, `backend/api/test/manual-order.spec.ts`
**Scope:** M

### Task O-12: Manual Order page (`/orders/new`) ✅ (2026-12-01)

**Description:** Form in product-editor style cards:

1. **Customer:** phone first; on a valid BD number, look up and offer to autofill.
2. **Delivery:** district → zone auto-selected (shared `zoneSlugForDistrict`), city/thana, address.
3. **Items:** variant combobox like `related-products-multi-select` (image, stock, price), qty stepper capped at stock, remove.
4. **Source & status, note.**
5. **Sticky summary:** subtotal, discount, delivery, total.

Submit has a double-click guard; on success go to `/orders/[id]` with a toast. Field errors come from Zod and the server.

**Acceptance criteria:**

- [x] Summary total equals the server's stored total for the same input (shared `pricing.ts`).
- [x] Out-of-stock variants can't be added; a 409 marks the line.
- [x] Unsaved-changes guard on leave.

**Verification:** Vitest for `lib/manual-order.ts` (totals, payload build). Headless Edge with mocked API (scratch `pw/manual-check.mjs`): validation, blocked-owner override box, saved details, zone from district, out-of-stock disabled, total ৳8,450, exact POST body, redirect. The API itself was verified live on dev in O-11; a real placement from this page needs an admin login (owner).
**Dependencies:** O-11, O-5
**Files:** `app/(dashboard)/orders/new/page.tsx`, `components/orders/manual/manual-order-form.tsx`, `components/orders/manual/variant-picker.tsx`, `components/orders/manual/order-summary-panel.tsx`, `lib/manual-order.ts` (+ spec)
**Scope:** M

### Task O-12r: Manual Order responsive pass ✅ (2026-12-01, fixed total + Place order bar above the mobile nav; 375 no overflow)

**Acceptance criteria:** ✅ Usable at 360 (summary becomes a bottom bar), no overflow at 320–1440.
**Dependencies:** O-12
**Files:** the O-12 components
**Scope:** S

## Checkpoint D: Manual Order

- [ ] Staff takes a phone order end to end: create → appears in All Orders → invoice prints → confirm/ship.

---

## Phase 4b: Edit and delete orders (owner request 2026-12-01)

**Owner decisions (2026-12-01):** migration approved (`orders.deleted_at`, `orders.deleted_by_admin_id`); edit = details at any status, items/discount/delivery only while Pending or Confirmed; moving an order that still holds stock (Pending/Confirmed/Shipped) to trash **cancels it and restocks** first, restore brings it back as Cancelled; trash is never emptied automatically. No role limits (Roles & Permissions page comes later).

### Task O-E1: DB + shared — soft delete and edit contracts ✅ (2026-12-01, migration `0011_supreme_morph` applied to dev)

**Description:** Migration: `orders.deleted_at timestamptz null`, `orders.deleted_by_admin_id uuid null`, index on `deleted_at`. Shared: list query `view: 'active' | 'trash'` (default active), list item gains `deletedAt`, detail gains `deletedAt`/`deletedBy`; `AdminOrderTrashSchema` (`ids` 1–100, optional `reason`), `AdminOrderEditDetailsSchema`, `AdminOrderEditItemsSchema`.

**Acceptance criteria:**

- [x] Migration applies on dev; old rows have `deleted_at` null.
- [x] Schemas reject empty edits and bad ids; shared tests pass.

**Files:** `schema/orders.ts`, migration, `packages/shared/src/schemas/order-admin.ts`, shared tests
**Scope:** S

### Task O-E2: API — trash, restore, permanent delete ✅ (2026-12-01)

**Description:** `POST /admin/orders/trash` (`ids`): per order in a transaction, `FOR UPDATE`; if Pending/Confirmed/Shipped -> cancel via the existing transition (restock + inventory logs + history "Cancelled: moved to trash"); set `deleted_at`/`deleted_by`; history "Moved to trash". `POST /admin/orders/restore` (`ids`): clear `deleted_at`, history "Restored from trash". `POST /admin/orders/delete-permanently` (`ids`) and `POST /admin/orders/trash/empty`: only orders already in trash; deletes order (items + history cascade; inventory logs keep the audit). All list/count/lookup queries exclude trashed orders unless `view=trash`; detail of a trashed order still loads (read-only).

**Acceptance criteria:**

- [x] Trashing a confirmed order restocks exactly once; trashing twice is a no-op 409 per id.
- [x] Permanent delete of a non-trashed order is refused (409).
- [x] All Orders counts and phone history ignore trashed orders.

**Files:** `orders.repository.ts`, `orders.service.ts`, `orders-admin.controller.ts`, `orders-admin.mappers.ts`, `test/order-trash.spec.ts`
**Scope:** M

### Task O-E3: Admin — delete with confirmation, Trash page ✅ (2026-12-01)

**Done as:** View + Invoice stay visible; a ⋯ menu (`order-row-menu.tsx`, portal, keyboard) holds Move to trash (Edit joins in O-E5). `order-trash-dialog.tsx` covers trash / restore / delete / empty (typed DELETE for the last two). Headless Edge flow with a stateful mock (scratch `pw/trash-check.mjs`): all actions, 1440 table still fits, 375 no overflow.

**Original description:** Trash icon on table rows, cards and the order page opens a `ui/modal` confirmation ("Move RL-… to trash? It will be cancelled and its stock returned." when active). Bulk bar gains "Move to trash". New sidebar item **Trash** (`/orders/trash`): same table style, Restore and Delete permanently per row and in bulk, "Empty trash"; permanent delete needs a typed confirmation ("DELETE"). Trashed order page shows a banner with Restore.

**Acceptance criteria:**

- [x] Nothing is deleted without a confirmation dialog; permanent delete names the orders.
- [x] Restore puts the order back in All Orders as Cancelled (if it was cancelled by trashing).

**Files:** `components/orders/order-delete-dialog.tsx`, `app/(dashboard)/orders/trash/page.tsx`, `orders-table.tsx`, `orders-bulk-bar.tsx`, `nav-config.ts` (+ tests)
**Scope:** M

### Task O-E4: API — edit order details and items ✅ (2026-12-01)

**Description:** `PATCH /admin/orders/:id` (details: name, phone, email, address, district, area, zone (from district), order note, courier note) for any non-trashed order; history row "Edited: name, address…". `PUT /admin/orders/:id/items` only Pending/Confirmed: lock order + all involved variants, return removed/reduced quantities to stock and take added ones (409 with "only N left"), keep the original unit price for lines already in the order and use the current net price for new lines, recompute subtotal/extra discount/delivery/total, inventory logs `order_edit_adjust`, history row summarising the change.

**Acceptance criteria:**

- [x] Stock moves by the exact difference; concurrent oversell refused.
- [x] Shipped/Delivered orders refuse item edits (409); details still editable.

**Files:** `orders.repository.ts`, `orders.service.ts`, `orders-admin.controller.ts`, `test/order-edit.spec.ts`
**Scope:** M–L

### Task O-E5: Admin — Edit order page ✅ (2026-12-01)

**Description:** `/orders/[id]/edit` reuses the Manual Order form in edit mode (prefilled; product section and pricing disabled with an explanation when Shipped or later). "Edit" buttons on the table row, card and order page.

**Acceptance criteria:**

- [x] Saving shows the updated order; unchanged sections send nothing.
- [x] Usable at 375px.

**Files:** `app/(dashboard)/orders/[id]/edit/page.tsx`, `manual-order-form.tsx` (edit mode), `lib/manual-order.ts`, `orders-table.tsx`, `order-card-list.tsx`
**Scope:** M

## Checkpoint E: Edit and delete

- [ ] Owner edits a real order, trashes it, restores it, and permanently deletes a test order.

---

## Phase 5: More Sales pages

### Task O-13: Returns & Cancellations (`/orders/returns`) ✅ (2026-12-01)

**Description:** API `GET /admin/orders/returns-summary?from&to`: counts, rate vs delivered+returned, top reasons (from history notes / `cancel_reason`), units restocked. Page: summary cards + the O-6 table pre-filtered to `cancelled,returned` with a Reason column.

**Acceptance criteria:** Numbers match a hand count on dev; date range in URL. (Done: basis = orders placed in range, verified with rolled-back seeded orders.)
**Dependencies:** O-6
**Files:** `orders-admin.controller.ts`, `orders.repository.ts`, `app/(dashboard)/orders/returns/page.tsx`, `components/orders/returns-summary-cards.tsx`, `backend/api/test/returns-summary.spec.ts`
**Scope:** M

### Task O-14a: API — coupons CRUD ✅ (2026-12-01)

**Description:** `admin/coupons` list/create/update/toggle/delete (any admin), using the existing `CouponSchema`. A used coupon can't be deleted (deactivate instead). Code is uppercase and unique. Also check that checkout applies coupons server-side (min order, max discount, validity, usage limit, increment under lock); fix gaps.

**Acceptance criteria:** CRUD + checkout coupon specs pass; usage count can't exceed the limit under concurrency.
**Dependencies:** Checkpoint A
**Files:** `backend/api/src/modules/coupons/*` (module, controller, service), `backend/api/test/coupons.spec.ts`
**Scope:** M

### Task O-14b: Coupons page (`/sales/coupons`) ✅ (2026-12-01)

**Description:** All-Products-style table (code, type, value, min order, usage x/limit, validity, active switch) + create/edit modal.

**Acceptance criteria:** Created coupon works at storefront checkout; expired/inactive shown clearly.
**Dependencies:** O-14a
**Files:** `app/(dashboard)/sales/coupons/page.tsx`, `components/coupons/coupons-table.tsx`, `components/coupons/coupon-form-dialog.tsx`, `lib/admin-coupons-client.ts`
**Scope:** M

### Task O-15a: API — sales report ✅ (2026-12-01)

**Description:** `GET /admin/reports/sales?from&to&groupBy=day|product|brand|zone`: delivered revenue, orders, units, AOV, discount given, RTO rate; plus CSV export of the same rows. Counts only `delivered` as revenue and also shows a "booked" figure (confirmed+shipped).

**Acceptance criteria:** Totals reconcile with All Orders filters for the same range; Dhaka timezone day bucketing.
**Dependencies:** Checkpoint B
**Files:** `backend/api/src/modules/reports/*`, `packages/shared/src/schemas/report.ts`, `backend/api/test/sales-report.spec.ts`
**Scope:** M

### Task O-15b: Sales Report page (`/sales/reports`) ✅ (2026-12-01)

**Description:** KPI tiles, revenue-by-day chart (Recharts is in the approved stack; confirm it is installed, otherwise ask), grouped table, CSV download. Read `dataviz` skill first.

**Acceptance criteria:** Range picker in URL; numbers match O-15a.
**Dependencies:** O-15a
**Files:** `app/(dashboard)/sales/reports/page.tsx`, `components/reports/*` (≤ 3 files), `lib/admin-reports-client.ts`
**Scope:** M

## Checkpoint E: Sales menu complete

- [x] Every Sales item is visible, role-filtered, with no 404s; `nav-config` `ready` flags removed. (2026-12-01)

---

## Phase 6: Wrap-up

### Task O-16: E2E + docs ✅ (2026-12-01)

**Description:** Playwright: storefront COD order → admin list → detail confirm → invoice page renders → manual order → cancel restores stock. Update `SPEC-admin-pages.md` (Sales IA, sidebar table) and add an ADR for "one placement transaction for checkout and manual orders".

**Acceptance criteria:** Spec passes against seeded dev DB; docs match the shipped menu.
**Dependencies:** Checkpoints B–E
**Files:** `frontend/web/e2e/order-admin-journey.spec.ts`, `spec/SPEC-admin-pages.md`, `docs/decisions/ADR-004-shared-order-placement.md`
**Scope:** S

## Parallel work

- O-9 (invoice mock) runs any time.
- O-14a/b and O-15a/b are independent of each other after Checkpoint B.
- O-4 and O-11 touch `orders.repository.ts`: keep them sequential.
