# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-08):** **Sales Report SR-5 done** (delta spec `spec/SPEC-sales-report-mobile-export.md`, implemented).
  - Below `md` the orders table becomes cards (`components/reports/sales-orders-cards.tsx`) + a whole-period totals card; toolbar/tabs/pager are 44 px on phones. Phone stays plain text (owner: no `tel:`).
  - Header has CSV · PDF · Excel buttons exporting **every order matching the current filters** (period + tab + search + source + zone), 100/request, cap 5,000 with a warning toast (`lib/sales-report-export.ts`). Excel adds a Summary sheet via new `exportRows` option `extraSheets`. File `ruvlora-sales-<period>`. Old grouped CSV kept as **Breakdown CSV** button until SR-6 (owner decision).
  - Checked with Playwright on the dev DB at 320–1440: no page overflow; CSV/Excel/PDF totals = cards = footer (Dec 2026: 4 orders, ৳23,560). Checkpoint B ticked.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports should export the selected tab's orders; Cancelled card got a period dropdown (design had none).
- **Owner rule:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components.
- **Note:** many `[ ]` boxes in `tasks/todo.md` are stale; check code/git before assuming a task is open.

## Next Task

1. **[ ] Next (owner priority):** Sales Report **SR-6** (`tasks/todo-sales-report.md`): move breakdown tabs + chart under the orders table, chart only for 2+ day periods; move the Breakdown CSV button into that section. Then Checkpoint C (owner checks a real day/week/month). SR-1…SR-5 done; plan `tasks/plan-sales-report.md`.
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
