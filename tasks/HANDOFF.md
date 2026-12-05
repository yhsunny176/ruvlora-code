# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-05):** **5.4c `/inventory/logs` Stock History**: totals cards (entries, units in/out, manual), search (product/SKU/order no.), change type, Dhaka date range, per-variant view (`?variantId=`), table + mobile cards, reference = order link or admin name. API `GET /admin/inventory/logs` now Zod-validated with `totals` and resolved `reference`.
- **Also 2026-12-05:** **5.4b `/inventory` page + Adjust dialog** (`components/inventory/`, `lib/admin-inventory-client.ts`): All Products-style stat cards (stock filters), Needs restock / All variants tabs, search, table (desktop) + card list (<md), Adjust (owner/manager; Restock / Correction / Damaged, required note, live new-stock preview), history link per variant to `/inventory/logs?variantId=`. Verified in Edge at 1280/360 (no change saved).
- **Also 2026-12-05:** **5.4a API: inventory stock list + dashboard summary.**
  - `GET /admin/inventory?stock=attention|low|out|in|all&search=&page=&limit=` (all admin roles): variant rows with `level` (in/low/out, `stockLevel()` in shared), counts `{all, low, out}` (respect search, ignore tab), lowest stock first. Default tab `attention` = low + out.
  - `GET /admin/dashboard/summary?range=today|yesterday|7d|10d|30d|90d` (all admin roles; `modules/dashboard`): orders placed in the Dhaka-day range by status, distinct customers, cancel/return rate, top 5 products/brands by units (cancelled/returned excluded), action counts (pending + oldest, confirmed awaiting shipment, low/out stock), top 5 low-stock variants. `revenue` (delivered totals) only for owner/manager; **key absent for staff**.
  - Shared Zod: `packages/shared/src/schemas/dashboard.ts`. Verified against the dev DB (both schemas parse).
- **Before that:** order date on manual/edited orders (2026-12-03); 5.3f new-order notice, admin two-factor (ADR-005), O-1…O-16 orders work (see `tasks/todo-orders.md`, `git log`).
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). E2E orders stay **confirmed**: cancel them after. Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page.
- **Owner rule:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components. Dashboard design: `ruvlora-design/admin-panel/Dashboard.svg` (render with sharp to view).
- **Note:** many `[ ]` boxes in `tasks/todo.md` are stale; check code/git before assuming a task is open.

## Next Task

1. **[ ] Next:** 5.4d dashboard at `/` (`tasks/todo.md` ~2667–2690); match `Dashboard.svg`, data from `GET /admin/dashboard/summary`.
2. Later: 5.5 Customers & blocklist, 5.6 Banners/Settings UI, 5.7.3c Carts, 5.7.3d Wishlist, 4.7a/b SEO before Phase 6.
3. Still open for the owner: 5.3f notice check; real CSV upload + publish switch on dev DB; converter Checkpoint C; O-13 owner check.

- **Skills to Use:** `ruvlora-workflow`, `test-driven-development`, `frontend-ui-engineering`

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- Python `open(..., 'w')` on Windows writes CRLF; run prettier `--write` on touched files after scripted edits.
- Only one `next dev` per app folder. Web has no direct `zod` dependency. Next 16 `revalidateTag(tag, profile)` needs a profile.
- `pnpm add` rewrites `pnpm-lock.yaml`; run prettier on it. Prettier on a folder can flip CRLF; fix with `git add --renormalize`.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. R2 domain env quirks as in CLAUDE.md. commitlint rejects a sentence-case subject.
