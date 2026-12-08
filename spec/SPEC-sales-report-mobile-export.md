# Spec Delta: Sales Report — mobile cards + order export (SR-5)

Status: implemented (2026-12-08)

Parent: [`SPEC-admin-pages.md`](SPEC-admin-pages.md) §4.5a (Sales Report row) · Plan:
[`tasks/plan-sales-report.md`](../tasks/plan-sales-report.md) · Task: SR-5 in
[`tasks/todo-sales-report.md`](../tasks/todo-sales-report.md). Builds on SR-1…SR-4 (shipped on `dev`).

## Objective

Admins (owner and staff, often on a phone) need to read the period's orders on small screens and
download them for the accountant or WhatsApp. Today the orders table (SR-4) only works on wide screens
and the header **CSV** button exports the old grouped breakdown, not the orders.

## Current behavior

- `/sales/reports`: period bar → 4 cards → orders section (`sales-orders-section.tsx`, table in
  `sales-orders-table.tsx`, 50/page, totals footer from the API) → old chart + breakdown.
- Below `md` the orders table scrolls sideways inside its box.
- Header button: `CSV` → `downloadSalesReportCsv(tableReport)` (breakdown rows only).

## New behavior

### 1. Mobile card list (below `md`, 0–767 px)

- The table is hidden below `md`; a card list (`sales-orders-cards.tsx`) shows the same page of rows.
- Each card: order no. (link to the order, ≥44 px tap area) + status badge; date & time; customer
  name + phone (plain text, owner request: no `tel:` link, same as the table); area (district · zone); every product line
  (`name · size × qty — Tk. line total`); a money block: Subtotal, Discount (coupon code + markdown),
  Delivery, **Total**; source.
- A totals card for the whole filtered period (same numbers as the desktop footer) sits under the list.
- Same loading / empty / error-with-retry states, search, tabs, filter and paging as the table.

### 2. Export of the filtered orders

- The header CSV button becomes **CSV · PDF · Excel** buttons (same pattern as All Products).
- Exports **every order matching the current period + status tab + search + source + zone**, not just
  the visible page: fetches `GET /admin/reports/sales/orders` with `limit=100`, page by page, stops at
  **5,000 rows**; if more exist, toast "Exported the first 5,000 of N orders — narrow the period."
- Row mapping in `lib/sales-report-export.ts` (pure, tested): one row per order, columns
  `Date, Time, Order ID, Customer, Phone, District, Zone, Products, Units, Subtotal, Coupon,
Order discount, Markdown, Delivery, Total, Status, Source`. Products = lines joined with `; `
  (`name size × qty`). Money as plain numbers in CSV/Excel (summable), `Tk. 1,234` in PDF.
  Dates/times in Asia/Dhaka. A last **Totals** row from the API totals.
- Excel adds a **Summary** sheet: period label, statuses included, orders, units, subtotal,
  order discount, markdown, delivery, total. `exportRows` gains an optional `extraSheets` argument;
  existing callers are unchanged.
- File name: `ruvlora-sales-<period>` e.g. `ruvlora-sales-2026-12-05`,
  `ruvlora-sales-2026-11-29_2026-12-05`, `ruvlora-sales-2026-12`.
- Button shows a spinner and all export buttons are disabled while exporting; failure shows an
  error toast; zero orders → "No orders to export" toast (same as All Products).
- The breakdown CSV (`downloadSalesReportCsv`) moves into the breakdown section in SR-6; until then it
  stays reachable as a "Breakdown CSV" button next to them (owner decision 2026-12-08).

## Success criteria

- [x] At 320, 360, 640 px: no horizontal page scroll; every tap target ≥ 44 px; all data from the
      table is present on the card.
- [x] At ≥ 768 px the table is unchanged (SR-4 tests still pass).
- [x] Mapping spec (`test/sales-report-export.spec.ts`): column order, product-line joining, coupon +
      markdown split, Dhaka date/time near midnight UTC, totals row equals API totals, file-name for
      day/week/month/custom.
- [x] Pager spec: requests pages until `totalPages` or 5,000 rows, reports `truncated` + total.
- [x] Manual (Edge, dev DB): open the CSV in Excel (৳/Bangla names readable), Excel has Orders +
      Summary sheets, PDF readable landscape; export totals = card totals = table footer.
- [x] Admin typecheck, lint, Vitest pass; Products and Dashboard exports still work.

## Boundaries (deltas only; everything else inherits from CLAUDE.md / parent spec)

- Always: reuse `exportRows` and the All Products export buttons; exceljs/jspdf stay lazy-loaded.
- Ask first: any API change (none planned — the existing endpoint is enough); server-side export.
- Never: a new dependency; exporting more than 5,000 rows in one go.

## Out of scope (deferred)

- Moving breakdown + chart under the table — SR-6.
- Server-generated exports / emailed reports — not needed at ~50 orders/day.
- Profit column — owner decision 2026-12-05.

## Decisions (owner, 2026-12-08)

1. Export scope = **current filters** (tab + search + source + zone).
2. Keep the old breakdown CSV as a "Breakdown CSV" button until SR-6.
