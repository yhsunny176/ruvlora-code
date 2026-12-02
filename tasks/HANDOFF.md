# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-03):** **Order date on manual and edited orders.** `OrderDateField` (`components/orders/manual/order-date-field.tsx`) in Order details on `/orders/new` and `/orders/[id]/edit`: quick picks (Now (new only) / Today / Yesterday / 2 days ago), separate native date + time inputs (open on click; time in 5-min steps), and a live readable line ("Yesterday, 9:05 AM", red if in the future). Edit prefills the saved date and has "Undo date change". Helpers in `lib/order-date.ts`.
  - API: create sends `orderDate` (null = now) → `created_at` + the `RL-YYYYMMDD` part of the number; history note "Order date set to …". Edit: `PATCH /admin/orders/:id` takes `orderDate` → only `created_at` moves (**order number stays**), history "Edited: order date (old -> new)" in Asia/Dhaka (`orders/dhaka-time.ts`). Shared rule: not in the future (5-min skew), at most 366 days back. No schema change.
  - Verified in Edge (Playwright, test admin via :4100) at 1280 and 360 px; an edit was not saved.
- **Before that (2026-12-01):** 5.3f new-order notice (polling `GET /admin/orders/new-count`, owner check still open: place a storefront COD order with `/orders` open, expect the notice within ~20 s, cancel it after); checkout zone-loading fix; optional admin two-factor (ADR-005, DB `0013`), test admin `pnpm --filter @ruvlora/api db:seed:test-admin` (manager `e2e-manager@ruvlora.test`, password only in `backend/api/.env`); O-16 Playwright `e2e/order-admin-journey.spec.ts`; O-1…O-15 sales/orders (see `tasks/todo-orders.md`, `git log`).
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
