# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-05):** **Phase 5.4 Inventory & Dashboard (5.4a–5.4d) done.**
  - **5.4d Dashboard `/`** matches `ruvlora-design/admin-panel/Dashboard.svg`: 6 coloured KPI cards (Orders, Revenue, Customers, Delivered, Pending, Cancelled), each with its own period dropdown; Order Overview tabs + table (6 rows, "See all" link); Download Reports (Excel/CSV/PDF of the selected tab's orders via `exportRows` in `lib/product-export.ts`); right column Order Overview (status counts), Sales Overview (top 5 products + brands by units), Product Stock (low stock). Added an action strip (pending to call + oldest age, confirmed to ship, low/out stock) and a first-run explainer (`actions.hasOrders`). Design colours are `@theme` tokens `kpi-*` / `dash-*` in `globals.css`. **No charts**: the design has none (todo note updated).
  - **Summary API is ONE SQL statement** (`modules/dashboard/dashboard.service.ts`): Supabase's session pooler caps clients at 15 (`EMAXCONNSESSION`); parallel queries per range ran out of connections. Keep new dashboard data inside that statement.
  - 5.4c `/inventory/logs` Stock History (order link / admin name per row, totals, filters). 5.4b `/inventory` + Adjust dialog. 5.4a `GET /admin/inventory`, `GET /admin/dashboard/summary` (revenue omitted for staff).
  - `.gitignore` had `logs/`, which hid `/inventory/logs`; now exempts `**/src/app/**/logs/`.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports should export the selected tab's orders; Cancelled card got a period dropdown (design had none).
- **Owner rule:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components.
- **Note:** many `[ ]` boxes in `tasks/todo.md` are stale; check code/git before assuming a task is open.

## Next Task

1. **[ ] Next (owner priority):** Sales Report redesign, plan `tasks/plan-sales-report.md`, tasks SR-1…SR-6 in `tasks/todo-sales-report.md`. Owner decided 2026-12-05: weeks start Saturday, default "sale" = all but cancelled, no profit column. **SR-1 done** (`packages/shared/src/sales-period.ts`: Sat–Fri weeks, months, custom, prev/next, labels; admin `parseSalesPeriodUrl` / `salesPeriodHref` in `lib/admin-reports-client.ts`, page not switched yet). **SR-2 done**: `GET /admin/reports/sales/orders?from&to&status&source&zoneId&q&page&limit` (rows with item lines, coupon/markdown split, period totals, status counts; default statuses = all but cancelled; 2 statements, `modules/reports/sales-orders.query.ts`). **SR-3 done**: `/sales/reports` now has the Daily/Weekly/Monthly/Custom bar (`components/reports/sales-period-bar.tsx`, URL state) and 4 cards Orders / Net Sales / Discounts / Collected with change vs previous period (`lib/sales-summary.ts`); API adds `statusAmounts`. **SR-4 done**: orders table under the cards (`components/reports/sales-orders-section.tsx` toolbar/tabs/search/filter/paging 50, `sales-orders-table.tsx` columns + whole-period totals footer; URL `view,q,source,zone,page` via `parseSalesTableUrl`). Chart + breakdown still below it until SR-6. Next: SR-5 mobile cards + CSV/Excel/PDF export.
2. Then: Phase 5.5 Customers & Fraud (5.5a API customers directory + blocklist CRUD).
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
