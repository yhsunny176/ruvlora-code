# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Admin **All Products** page redesign (stats, filters, export, bulk actions; API `stockState`, `/admin/products/stats`, `/bulk-status`). Details in git log `b4079dd`, `49e650b`, `6b2f33f`.
- **This session (planning only, no code):** Added **Phase 5.7** to `tasks/todo.md` and made it the priority. Updated `tasks/plan.md` and `spec/SPEC-admin-pages.md`.
  - **5.7.1 Live catalog:** storefront reads products from the backend; all dummy data (`SHOP_CATALOG_PRODUCTS`, `EXTRA_HOMEPAGE_PRODUCTS`) removed.
  - **5.7.2 Order flow:** audit, hardened `POST /checkout/cod` transaction, cart/checkout wiring, success + tracking, My Orders, admin stock restore, E2E.
  - **5.7.3 Sales submenus:** All Orders, Add Manual Order, Carts, Wishlist (Call Queue removed). Extras decided: Pending Confirmation + Returns & Cancellations filters added to the menu.
  - **Decision:** call tracking is minimal. Only `orders.call_status` (`not_called`/`called`) + `call_note` (≤200 chars). No attempts, history or queue page. Old 5.3d/5.3e replaced (D3 superseded).
- **Known issue (pre-existing):** hydration warning on `/products`: `useAdminSession` role differs server vs client. Fix belongs in the session hook.
- **Active Workstreams:**
  - **Storefront go-live (`5.7`):** ACTIVE. After it, resume Phase 5.3 (`5.3a`–`5.3d`), then `5.7.3`.
  - **Storefront SEO (`4.7a`–`4.7b`)** and **Auth Phase 6 (SMS OTP)** deferred.

## Next Task

1. **[ ] Next:** **Task 5.7.1a** — public catalog read endpoints, `tasks/todo.md` Phase 5.7 (search "Task 5.7.1a").
2. Schema changes for `5.3d`, `5.7.3b/c/d` are APPROVED by owner (2026-11-28); wishlist and cart tables do not exist yet.

- **Skills to Use:** `ruvlora-workflow`, `spec-driven-development`, `test-driven-development`, `frontend-ui-engineering`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- `pnpm add` rewrites `pnpm-lock.yaml`; run `pnpm exec prettier --write pnpm-lock.yaml` afterwards.
- Tailwind v4: never `[var(--...)]`; use `@theme` utilities. Tiptap needs `immediatelyRender: false`.
- R2 (`ruvlora-media-dev`) live; `CLOUDFLARE_R2_PUBLIC_DOMAIN` hostname-only in api `.env`, `NEXT_PUBLIC_MEDIA_URL` with `https://` in frontends.
- Playwright is not in the repo. For admin screenshots use `playwright-core` from a scratch dir with `channel: 'msedge'`, a fake `ruvlora_admin_at` cookie and `page.route('**/api/v1/**')` mocks.
