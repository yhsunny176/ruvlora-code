# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):** Permissions **P7 Orders**. API: `OrdersAdminController` has class-level `@Can('orders.view')`; write routes override it: `orders.create` (manual), `orders.edit` (PATCH :id, PUT items, PATCH notes), `orders.status` (single + bulk), `orders.trash` (trash/restore), `orders.delete` (delete-permanently, trash/empty). `POST /admin/orders/:id/fraud-check` needs `fraudCheck.order` (`PermissionsGuard` added to `FraudCheckController`; lookup/settings still `@Roles` until P11). Blocklist override stays owner-only in `OrdersService` (key is `ownerOnly`). Test: `test/orders-admin-permissions.spec.ts` covers 18 routes (403 with every other key, passes with only that key).
- **Admin UI:** `useOrderRowPermissions()` in `orders-table.tsx` gates the row ⋯ menu (Edit/Trash items), status menu, fraud Check, trash Restore/Delete in table + cards; bulk bar, detail page header, trash banner, Empty trash, Save notes (fields read-only), courier Check again follow keys. `requiredPermission('/orders/:id/edit')` → `orders.edit`.
- **Not done:** no browser check of the hidden buttons (unit render tests only); dashboard "/orders/new" link still shows without `orders.create` (page shows No Access).
- **Earlier:** P6 `useCan` + sidebar; P5 `/permissions` page; P4 owner `GET/PUT /admin/permissions`. Checkpoint A done live (manager/staff); owner path unit/HTTP-tested only (no owner creds).
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[x] Owner checks done (2026-12-10):** Phase 1/P4 review, Checkpoint B, order invoice print + edit/trash/restore/delete, sales report vs real orders, fraud-check Vercel key, media upload + review, new-order notice. Still open for owner: Checkpoint D + P15 checks (features not built yet).
2. **[ ] P8 Catalog + inventory** (`tasks/todo-permissions.md` Phase 3, Task P8): `products-admin.controller.ts`, `products.controller.ts`, `brands.controller.ts`, `inventory.controller.ts`, test; hide Add Product / Drafts / bulk / Adjust stock without keys. Same pattern as P7 (class `@Can` + overrides, table test with a Proxy service mock — exclude `then`).
3. **[ ] Checkpoint R4** sign-off. **[x] `MIGRATION_DATABASE_URL`** added (2026-12-10) to GitHub env `production`. Dev and prod share ONE Supabase project (`rghgbhoaawqyuzszagzy`): local dev writes hit live data; migrate job on `main` is a no-op for already-applied migrations.
4. **[ ] R5 SEO** (`tasks/todo.md` Phase R). Open for owner: guest Track Order page; `products.costPrice` default for Staff; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; P8: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:api-and-interface-design`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
