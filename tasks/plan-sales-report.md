# Implementation Plan: Sales Report redesign (order-level, table first)

Source: owner request 2026-12-05 ("the graph is not the priority, it can come below the table. The main
priority is the data table … like today's orders with customer details, product quantity, amount,
discounts … daily, weekly, monthly report filtering"). Tasks: `tasks/todo-sales-report.md`.

## What exists today (audit 2026-12-05)

- Page `frontend/admin/src/app/(dashboard)/sales/reports/page.tsx`: From/To dates + 7/30/90-day presets →
  4 KPI cards → revenue bar chart → a **grouped** table (by day / product / brand / zone) with aggregate
  columns only (delivered, revenue, units, AOV, discount, booked, returned, RTO).
- API `GET /admin/reports/sales` (+ `/export` CSV), `modules/reports`. Basis: orders **placed** in the
  Dhaka-day range, trash excluded; revenue = delivered only.
- **Missing:** no order-level rows (who bought what, how many, at what price and discount), no
  day/week/month period picker, no period-over-period comparison, chart sits above the data.
- Data we already store per order: customer name/phone/email, district, zone, items (name, size label,
  SKU, qty, unit price, original price → markdown), coupon, order discount, delivery, total, status,
  source (web/phone/WhatsApp…), created_at. Variants have a **current** purchase price (not
  snapshotted on the order).

## Page architecture (top → bottom)

Follows the owner rule: table pages match `ruvlora-design/admin-panel/all-products.jpg` and reuse the
All Products patterns (title + breadcrumb, 4 stat cards, toolbar, bordered table, CSV/PDF/Excel).

1. **Header**: "Sales Report" · "Sales / Sales Report"; right: CSV / Excel / PDF (current filters).
2. **Period bar**: segmented `Daily | Weekly | Monthly | Custom` + navigator `‹ Fri, 5 Dec 2026 ›`,
   `‹ 29 Nov – 5 Dec 2026 ›`, `‹ December 2026 ›`, or From/To for Custom; "Today / This week / This
   month" jump. All state in the URL (`?period=week&date=2026-12-05`, `?period=month&month=2026-12`,
   `?period=custom&from=…&to=…`), default = Daily, today (Asia/Dhaka).
3. **Summary cards** (4, All Products style), each with "vs previous period" change:
   - **Orders**: count · units sold.
   - **Net Sales**: sum of order totals, cancelled excluded · avg. order value.
   - **Discounts**: coupon/manual + product markdowns · % of gross.
   - **Collected**: delivered order totals (cash in) · booked (confirmed + shipped) still to collect.
   - One quiet line under the cards: delivery charges, cancelled (n, ৳), returned (n, RTO %).
4. **Toolbar**: search (order no., customer, phone) · Filter (source, delivery zone) · status tabs
   `Sales (all but cancelled) | All | Pending | Confirmed & Shipped | Delivered | Cancelled & Returned`.
5. **Orders table — the main element.** One row per order, newest first, 50 per page:
   `Date & time | Order ID | Customer (name + tap-to-call phone) | Area (district · zone) | Products
(every line: name · size × qty) | Qty | Subtotal | Discount (coupon code + markdown) | Delivery |
Total | Status | Source`. **Totals footer** for the whole filtered period (not just the page).
   Order ID opens the order. Below `md`: card list with the same data. Sticky header + first column
   on wide tables; numbers right-aligned, tabular.
6. **Breakdown** (secondary): tabs `By day` (week/month/custom only) · `By product` · `By brand` ·
   `By zone`, reusing the existing grouped table and endpoint.
7. **Chart** (last): existing revenue-by-day bars, shown only when the period spans 2+ days.

## Architecture decisions

- **New endpoint `GET /admin/reports/sales/orders`** (reports module), not the `/admin/orders` list:
  it needs period totals across all pages, split discounts (coupon vs markdown), all item lines and
  area. Query: `from, to, status[], source, zoneId, q, page, limit≤100`. Response: `items`, `totals`
  (orders, units, subtotal, orderDiscount, markdown, delivery, total, per-status counts and value),
  `meta`. Zod schemas in `packages/shared/src/schemas/report.ts`.
- **Connection budget:** at most 2 statements per request (rows; totals), items aggregated with
  `json_agg` in the rows statement. Supabase session pooler allows 15 clients (see 5.4d incident).
- **Summary + comparison** come from the existing `GET /admin/reports/sales?groupBy=day` called for the
  current and the previous equal-length period (cached by React Query). No new summary endpoint.
- **Period maths** (day/week/month → inclusive Dhaka dates, prev/next, previous period, labels) is a
  pure module in `packages/shared` so API and admin agree; unit-tested.
- **Same basis as today:** orders by **placed** date (Asia/Dhaka), trash excluded. Revenue/"Collected"
  stays delivered-only, so the redesign does not change any existing number.
- **Exports** reuse `exportRows` (`lib/product-export.ts`, exceljs/jspdf lazy-loaded): Excel gets an
  Orders sheet + a Summary sheet; CSV/PDF the orders table. Loads all pages (100 per request, cap
  5,000 rows with a warning).
- **No schema change, no new dependency** in this plan.

## Task list (details in `tasks/todo-sales-report.md`)

### Phase 1: Foundation

- [ ] SR-1 Shared period helpers + URL state (day/week/month/custom)
- [ ] SR-2 API `GET /admin/reports/sales/orders` (rows + period totals)

### Checkpoint A: foundation tested (shared Vitest, API Jest, real dev-DB smoke)

### Phase 2: The page

- [ ] SR-3 Period bar + summary cards with previous-period change (replaces header/filters/KPIs)
- [ ] SR-4 Orders table (desktop) + totals footer + status tabs, search, filter, pagination
- [ ] SR-5 Mobile card list + CSV / Excel / PDF export of the filtered orders

### Checkpoint B: table-first page works end to end (Edge 1440/1024/768/360, dev DB)

### Phase 3: Secondary

- [ ] SR-6 Breakdown tabs + chart moved below the table (chart only for 2+ day periods)

### Checkpoint C: owner review

## Risks and mitigations

| Risk                                                       | Impact | Mitigation                                                                                       |
| ---------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| Numbers disagree between table footer, cards and breakdown | High   | One basis everywhere (placed date, trash excluded); Jest test that footer totals = report totals |
| Slow/large month or custom ranges                          | Med    | Paginate rows (50); totals in one aggregate statement; existing `(status, created_at)` index     |
| Pool exhaustion (15 clients)                               | Med    | ≤2 statements per request; no per-row queries                                                    |
| Wide table unreadable on small screens                     | Med    | Card list below `md`; sticky first column; products cell wraps lines                             |
| "Week" boundary ambiguity                                  | Low    | Owner decides week start (question 1); shown in the navigator label                              |

## Open questions (owner)

1. **Week start:** Saturday (Bangladesh business week, recommended), Sunday, or Monday?
2. **What counts as a sale by default:** all placed orders except cancelled (recommended; delivered
   shown separately as "Collected"), or delivered only?
3. **Profit column:** variants only store the _current_ purchase price. Show an "estimated profit"
   from it now, or snapshot cost on each order item first (DB change, needs approval), or skip?
4. **Delivered-date view:** report by the day an order was _delivered_ (cash collected) as well as
   placed? Possible from `order_status_history`; not in this plan unless asked.
