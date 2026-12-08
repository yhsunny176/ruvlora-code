# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-08):**
  - **Sales Report SR-6:** page order is now cards -> orders table -> Breakdown -> chart. Breakdown is its own section (`components/reports/sales-breakdown-section.tsx`) with the tabs and the Breakdown CSV button (moved out of the header). Single-day periods (`showsDailyTrend` false) hide the "Day" tab and the chart and skip the day query; `?groupBy=day` on a single day falls back to Product (`breakdownGroups` / `breakdownGroupBy` in `lib/admin-reports-client.ts`). A chart error no longer hides the whole page.
  - **Sales Report revenue + monthly default** (owner request): Revenue = order total - delivery charge (= subtotal - order discount; markdowns already out of the subtotal). Summary card "Net Sales" is now "Revenue"; the day/zone breakdown and chart use the same rule (`reports.service.ts` orderMetrics). Page opens on the current month (bare `/sales/reports`); Daily needs `?period=day`. "Still to collect" now includes Processing. Dashboard "Revenue" card unchanged (still order totals).
  - **Order status: any to any + Processing + bulk** (owner decision, changes the state machine). New `processing` status (Confirmed -> Processing -> Shipped). `nextOrderStatuses` = every other status. Stock follows the status (`orderStatusHoldsStock`): into Cancelled/Returned restocks, out of them re-reserves with `FOR UPDATE` (409 "Not enough stock" if short; log type `order_reopened_reserve`); Cancelled<->Returned no stock change. Note optional (default "Marked as X") except cancel/return reason. API `POST /admin/orders/status` {ids,status,note?} per-order transactions, skipped reasons. Admin: status chip in table/cards is a menu (routine = instant, cancel/return = reason dialog), bulk bar "Mark as" menu, detail dialog offers all statuses (`order-status-actions.tsx`, `order-status-dialog.tsx`). Processing is "booked" in reports and "awaiting shipment" on the dashboard; items still editable while Processing.
  - **A4 invoice focus layout** (owner request): under the header a key-figures band (Quantity "3 pieces · 2 products", Order amount = total - delivery, Delivery, and a dark "Amount to pay" block). Item rows show a 12mm 1:1 product thumbnail (empty tile when none), bold qty/amount. Watermark (`ruvlora-watermark.webp`) is large (140mm, max 80%) and centred on the sheet at 2.5% opacity, `multiply` above the content (owner choice after trying the footer). API: `AdminOrderDetail.items[].image` = product's current primary image (`loadPrimaryImageUrls`). Not checked: R2 CORS for "Save as JPG" thumbnails. Thermal receipt unchanged.
  - **CI fix:** shared `tests/schemas.test.ts` still expected the old 2-zone charges (80/150) and failed CI + PR #26. Now 70/100/120. Before pushing, run the full CI gate locally: `pnpm turbo run lint typecheck test build`.
  - **Manual Order area field:** Area / thana uses the panel's own dropdown (`components/orders/manual/area-combobox-field.tsx`, filter in `lib/area-filter.ts`) instead of the browser's native datalist popup. Free text still allowed.
  - **Delivery zones: Sub Dhaka + new COD charges** (owner request). Inside Dhaka ৳70, Sub Dhaka ৳100 (1-2 days), Outside Dhaka ৳120. Sub Dhaka = Dhaka upazilas Savar/Keraniganj/Dhamrai/Dohar/Nawabganj + all of Gazipur and Narayanganj (`zoneKindForDistrict(district, area)` in shared `schemas/delivery.ts`). API checks zone vs district+area on create; edits re-zone on district or area change. Data migration `0014_delivery_zone_sub_dhaka.sql` (applied to dev DB; prod gets it on next migrate). Checkout shows 3 zone cards; cart estimator stacks 3 options.
  - **Manual Order: past-customer search** (owner request). Phone field suggests past customers from any 4+ digits (e.g. last 4, `+880` ok); Name field from 2+ letters. Picking fills phone, name, email, district, area, address from their latest order; the full-number lookup (blocklist, counts) then runs as before. New orders only, not edit. API `GET /admin/orders/lookup/customers?q=` (`modules/orders/customer-search.query.ts`, one statement, 8 max, customers with an order outside Trash). Admin `components/orders/manual/customer-search-field.tsx`, helpers `customerSearchText` / `customerSuggestionPatch` in `lib/manual-order.ts`. Unknown districts are not copied.
  - **Sales Report SR-5** (`spec/SPEC-sales-report-mobile-export.md`): mobile cards, CSV/PDF/Excel export of the filtered orders (cap 5,000), Breakdown CSV kept until SR-6.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports should export the selected tab's orders; Cancelled card got a period dropdown (design had none).
- **Owner rule:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components.
- **Note:** many `[ ]` boxes in `tasks/todo.md` are stale; check code/git before assuming a task is open.

## Next Task

1. **[ ] Owner:** Checkpoint C on Sales Report (real day/week/month, Daily vs Monthly layout).
2. **[ ] Next:** Phase 5.5 Customers & Fraud (5.5a API customers directory + blocklist CRUD).
3. Later: 5.6 Banners/Settings UI, 5.7.3c Carts, 5.7.3d Wishlist, 4.7a/b SEO before Phase 6.
4. Still open for the owner: 5.3f notice check; real CSV upload + publish switch on dev DB; converter Checkpoint C; O-13 owner check.

- **Skills to Use:** `ruvlora-workflow`, `test-driven-development`, `frontend-ui-engineering`

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after. A long-running admin `next dev` can serve stale SSR modules ("x is not a function"); restart it.
- Tailwind v4 sorts `min-[…]:` before `sm:`; use container queries (`@container`, `@3xl:`) for layout inside a column.
- Git Bash rewrites `/path` args for node; prefix with `MSYS_NO_PATHCONV=1`.
- Python `open(..., 'w')` on Windows writes CRLF; run prettier `--write` after scripted edits.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects a sentence-case subject.
