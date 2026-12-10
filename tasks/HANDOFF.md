# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):** Permissions **P10 revenue + Sales Report**. `DashboardController.seesRevenue()` passes `includeRevenue` from the `dashboard.revenue` key (owner always) instead of the owner/manager role set. `ReportsController` now uses `PermissionsGuard` + class-level `@Can('reports.view')`, covering `sales`, `sales/orders` and `sales/export`. Test: `backend/api/test/reports-dashboard-permissions.spec.ts`; the old role-based revenue test in `dashboard-inventory.spec.ts` was removed. Full api suite 699/699.
- **Admin UI:** no change needed. Sidebar "Sales Report" was already gated on `reports.view` (`nav-config.ts`); the dashboard Revenue card already renders empty when the API omits `revenue`; a direct visit to `/sales/reports` shows the API's 403 message.
- **Not done / decisions:** no separate `reports.export` key; the registry's `reports.view` says "Includes CSV export", so one key gates all three routes (adding a key = owner decision). No browser check. P9 leftovers: staff without `products.costPrice` can publish with no stored cost; legacy `POST /catalog/products` returns `basePurchasePrice: null`. P8 leftovers: `/products/:id/*` and `/sales/reports` have no page gate; dashboard "/orders/new" link shows without `orders.create`.
- **Earlier:** P9 cost price; P8 catalog/inventory; P7 orders; P6 `useCan` + sidebar; P5 `/permissions` page; P4 owner `GET/PUT /admin/permissions`.
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] P11 Customers, blocklist, fraud check, coupons** (`tasks/todo-permissions.md` Task P11), then P12, P13, Checkpoint C. Owner question still open: `products.costPrice` default for Staff (currently on).
2. **[ ] Checkpoint R4** sign-off. Dev and prod share ONE Supabase project (`rghgbhoaawqyuzszagzy`): local dev writes hit live data.
3. **[ ] R5 SEO** (`tasks/todo.md` Phase R). Open for owner: guest Track Order page; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`; Checkpoint D + P15 checks.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; P11: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
