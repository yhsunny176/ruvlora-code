# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):** Permissions **P11 customers, blocklist, fraud check, coupons**. API: `CustomersController` class `@Can('customers.view')`, every write (incl. merge, delete, block/unblock) `@Can('customers.edit')`; `BlocklistController` `@Can('blocklist.manage')`; fraud `lookup` → `fraudCheck.lookup` (default ON for Staff, owner decision), `GET settings` → `fraudCheck.settingsView`, `PUT settings` stays `@Roles('owner')`; `CouponsController` `coupons.view` / `coupons.edit` (public `checkout/coupon-preview` untouched). All four now `@Roles('owner','manager','staff')` + `PermissionsGuard`. Test: `backend/api/test/customers-coupons-permissions.spec.ts` (25 routes); `fraud-check.controller.spec.ts` role expectations updated. API 801/801, admin 514/514.
- **Admin UI:** Fraud Checker nav now `fraudCheck.lookup` (staff sidebar gains Customers → Fraud Checker); the page hides the Courier Check Settings card without `fraudCheck.settingsView`.
- **Not done / leftovers:** customers and coupons pages do not hide edit/merge/delete/block buttons for someone with only the view key (API 403s with a toast). No browser check. P9/P8 leftovers unchanged: staff without `products.costPrice` can publish with no stored cost; `/products/:id/*` and `/sales/reports` have no page gate; dashboard "/orders/new" link shows without `orders.create`.
- **Earlier:** P10 revenue/reports; P9 cost price; P8 catalog/inventory; P7 orders; P6 `useCan` + sidebar; P5 `/permissions` page; P4 owner API.
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] P12 Content, banners, reviews, media** (`tasks/todo-permissions.md` Task P12), then P13, Checkpoint C. Optional small slice first: `useCan` on customers/coupons edit buttons (leftover above). Owner question still open: `products.costPrice` default for Staff (currently on).
2. **[ ] Checkpoint R4** sign-off. Dev and prod share ONE Supabase project (`rghgbhoaawqyuzszagzy`): local dev writes hit live data.
3. **[ ] R5 SEO** (`tasks/todo.md` Phase R). Open for owner: guest Track Order page; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`; Checkpoint D + P15 checks.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; P12: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Jest stub for any service: a `Proxy` must return `undefined` for `then` and `on*/before*` hooks, or Nest init hangs (see P11 test).
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
