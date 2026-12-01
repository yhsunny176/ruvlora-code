# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-01):** **Task 5.3f New-order notice.** Admin polls `GET /admin/orders/new-count?since=<ISO>` every 20 s (only while the tab is visible) and shows "N new orders from the storefront — Show them" on `/orders`, plus a count badge on Sales → All Orders (and on the collapsed Sales header) and the mobile Orders tab.
  - **Decision: polling, not Supabase Realtime.** Admin auth is our own JWT; Realtime would need anon read access to `orders` (PII). No new dependency, no schema change.
  - Counts `source = 'web'` orders not in trash. Seen time is in localStorage `ruvlora_admin_orders_seen_at` (forward-only, synced across tabs); baseline = server clock on first poll; marking seen uses the newest counted order's time. A fresh load of page 1 of All/Pending marks seen; the notice button reloads the list (or opens All Orders if the filter would hide them).
  - API compares at millisecond precision (`date_trunc`), else an order would stay "new" forever. Verified live on dev DB via test API on :4100.
  - **Owner check still open:** place a storefront COD order with the admin open on `/orders`; the notice should appear within ~20 s. Cancel the test order after.
- **Before that (2026-12-01):** checkout zone-loading fix; optional admin two-factor (ADR-005, DB `0013`), test admin `pnpm --filter @ruvlora/api db:seed:test-admin` (manager `e2e-manager@ruvlora.test`, password only in `backend/api/.env`); O-16 Playwright `e2e/order-admin-journey.spec.ts`; O-1…O-15 sales/orders (see `tasks/todo-orders.md`, `git log`).
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). E2E orders stay **confirmed**: cancel them after. Checkout throttle 3 orders / 15 min per IP.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** should cancelling/returning an order give the coupon use back? Per-customer coupon limits need a schema change. Owner-side reset of another admin's two-factor needs an admin-users page.
- **Owner rule:** every admin page with a table must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components.
- **Known data issue:** product-editor notes all get category `Aromatic`; `rayhaan-lion` heart notes duplicate base notes.
- **Note:** many `[ ]` boxes in `tasks/todo.md` are stale (work was done under `todo-orders.md` etc.); check code/git before assuming a task is open.

## Next Task

1. **[ ] Next:** Phase 5.4 Inventory & Dashboard (`tasks/todo.md` 5.4a–5.4d). API has `modules/inventory`; admin has no `/inventory` pages and no dashboard summary yet. Audit what 5.4a already covers first.
2. Later: 5.5 Customers & blocklist, 5.6 Banners/Settings UI, 5.7.3c Carts, 5.7.3d Wishlist, 4.7a/b SEO before Phase 6.
3. Still open for the owner: 5.3f notice check; real CSV upload + publish switch on dev DB; converter Checkpoint C (~20 real photos); O-13 owner check.

- **Skills to Use:** `ruvlora-workflow`, `test-driven-development`, `frontend-ui-engineering`

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- Don't put backticks inside `node -e "..."` in Bash (shell runs them); use the Edit tool.
- Only one `next dev` per app folder. Web has no direct `zod` dependency. Next 16 `revalidateTag(tag, profile)` needs a profile.
- `pnpm add` rewrites `pnpm-lock.yaml`; run prettier on it. Prettier on a folder can flip CRLF; fix with `git add --renormalize`.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. R2 domain env quirks as in CLAUDE.md.
- commitlint rejects a sentence-case subject.
