# Todo: Sales Report redesign

Plan: `tasks/plan-sales-report.md`. Slices ≤5 files, test-first for logic. Owner decisions
(2026-12-05): weeks start Saturday; default "sale" = all orders except cancelled; no profit column.

---

## Task SR-1: Shared period helpers + URL state

**Description:** Pure helpers for Daily / Weekly / Monthly / Custom periods in Asia/Dhaka: resolve to
inclusive `from`/`to`, step to previous/next period, compute the previous equal-length period for
comparison, readable labels ("Fri, 5 Dec 2026", "29 Nov – 5 Dec 2026", "December 2026"), and parse /
build the page URL (`period`, `date`, `month`, `from`, `to`) with safe defaults.

**Acceptance criteria:**

- [x] Weeks run Saturday–Friday; month handles 28–31 days; custom capped at 366 days.
- [x] Invalid or missing URL values fall back to Daily, today (Dhaka), never throw.
- [x] Late-night UTC times resolve to the correct Dhaka day.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/shared exec vitest run`, admin `test/admin-reports-client.spec.ts`.

**Dependencies:** None
**Files likely touched:** `packages/shared/src/sales-period.ts`, `packages/shared/src/index.ts`,
`packages/shared/tests/sales-period.test.ts`, `frontend/admin/src/lib/admin-reports-client.ts`,
`frontend/admin/test/admin-reports-client.spec.ts`
**Estimated scope:** Medium (5 files)

---

## Task SR-2: API `GET /admin/reports/sales/orders`

**Description:** Order-level sales rows for a period with filters (status list, source, zone, search)
and pagination, plus totals for the whole filtered period. Each row: date/time, order no., customer
name/phone, district, zone, item lines (name, size, SKU, qty, unit price, line total), units,
subtotal, coupon code, order discount, markdown discount, delivery, total, status, source.

**Acceptance criteria:**

- [x] Zod-validated query/response in `packages/shared/src/schemas/report.ts`; all admin roles.
- [x] At most 2 SQL statements per request; items via `json_agg`; trash excluded; placed-date basis.
- [x] Footer totals equal the sum of all matching rows (tested) and match `GET /admin/reports/sales`
      totals for the same range and statuses.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/api exec jest test/sales-orders-report.spec.ts`.
- [x] Smoke on the dev DB: today / this month return valid payloads.

**Dependencies:** SR-1 (dates only)
**Files likely touched:** `packages/shared/src/schemas/report.ts`,
`backend/api/src/modules/reports/sales-orders.query.ts`,
`backend/api/src/modules/reports/reports.service.ts`,
`backend/api/src/modules/reports/reports.controller.ts`,
`backend/api/test/sales-orders-report.spec.ts`
**Estimated scope:** Medium (5 files)

---

## Checkpoint A: Foundation

- [x] Shared + API tests pass, typecheck and lint clean, shared rebuilt.
- [x] Endpoint verified against the dev DB.

---

## Task SR-3: Period bar + summary cards

**Description:** Replace the From/To + presets header with the Daily / Weekly / Monthly / Custom bar
and ‹ › navigator (URL state), and the KPI cards with four All Products-style cards (Orders, Net
Sales, Discounts, Collected), each with change vs the previous period, plus one line for delivery,
cancelled and returned.

**Acceptance criteria:**

- [x] Switching period or stepping ‹ › updates the URL and every section; Back button restores it.
- [x] Comparison shows ▲/▼ with % and the previous period's value; "—" when there is no base.
- [x] Keyboard: period tabs follow the APG tabs pattern; navigator buttons have labels.

**Verification:**

- [x] Tests pass: `test/sales-report-period.spec.tsx` (render), client spec.
- [x] Manual: Edge, today → previous day → this week → this month.

**Dependencies:** SR-1
**Files likely touched:** `frontend/admin/src/components/reports/sales-period-bar.tsx`,
`frontend/admin/src/components/reports/sales-report-kpis.tsx`,
`frontend/admin/src/app/(dashboard)/sales/reports/page.tsx`,
`frontend/admin/test/sales-report-period.spec.tsx`
**Estimated scope:** Medium (4 files)

---

## Task SR-4: Orders table + totals footer

**Description:** The main table under the cards: one row per order with every product line, quantities
and money columns, status and source; totals footer for the whole period; status tabs, search,
source/zone filter and pagination (50/page), all in the URL.

**Acceptance criteria:**

- [x] Columns as in the plan; numbers right-aligned in Tk.; discount shows coupon code + markdown.
- [x] Footer totals come from the API and stay the same across pages.
- [x] Loading skeleton, empty ("No orders on Fri, 5 Dec"), and error-with-retry states.

**Verification:**

- [x] Tests pass: `test/sales-orders-table.spec.tsx` (columns, footer, discount cell, states).
- [x] Manual: Edge 1440/1024 on the dev DB; totals match the cards.

**Dependencies:** SR-2, SR-3
**Files likely touched:** `frontend/admin/src/components/reports/sales-orders-table.tsx`,
`frontend/admin/src/lib/admin-reports-client.ts`,
`frontend/admin/src/app/(dashboard)/sales/reports/page.tsx`,
`frontend/admin/test/sales-orders-table.spec.tsx`
**Estimated scope:** Medium (4 files)

---

## Task SR-5: Mobile cards + export

**Description:** Card list below `md` with the same data, and CSV / Excel / PDF export of all orders
matching the current filters (Excel adds a Summary sheet), reusing `exportRows`.

**Acceptance criteria:**

- [x] No horizontal page scroll at 320–767 px; touch targets ≥ 44 px.
- [x] Export loads every page (cap 5,000 rows with a notice) and names the file after the period.

**Verification:**

- [x] Tests pass: export-row mapping spec.
- [x] Manual: Edge 360/768; open the Excel and CSV files.

**Dependencies:** SR-4
**Files likely touched:** `frontend/admin/src/components/reports/sales-orders-cards.tsx`,
`frontend/admin/src/lib/sales-report-export.ts`, `frontend/admin/src/lib/product-export.ts`,
`frontend/admin/test/sales-report-export.spec.ts`
**Estimated scope:** Medium (4 files)

---

## Checkpoint B: Table-first page

- [x] All admin tests, typecheck, lint, `pnpm --filter @ruvlora/admin build` pass.
- [x] Edge at 1440 / 1024 / 768 / 360 on the dev DB; card totals = table footer.

---

## Task SR-6: Breakdown tabs + chart below

**Description:** Move the grouped table (by day / product / brand / zone) and the revenue chart under
the orders table. "By day" and the chart appear only when the period spans 2+ days.

**Acceptance criteria:**

- [x] Page order: cards → orders table → breakdown → chart.
- [x] Breakdown follows the selected period; chart hidden on Daily.

**Verification:**

- [x] Tests pass: `test/sales-report-table.spec.tsx` updated.
- [x] Build succeeds; Daily vs Monthly checked in Edge 2026-12-09 (Daily: no "Day" tab, no chart; Monthly: 4 tabs + chart; 1440/768/375, no overflow).

**Dependencies:** SR-4
**Files likely touched:** `frontend/admin/src/app/(dashboard)/sales/reports/page.tsx`,
`frontend/admin/src/components/reports/revenue-chart.tsx`,
`frontend/admin/test/sales-report-table.spec.tsx`
**Estimated scope:** Small (3 files)

---

## Checkpoint C: Owner review

- [x] Owner checks a real day, week and month against known orders.
- [ ] Decide on follow-ups: profit column (question 3), delivered-date view (question 4).
