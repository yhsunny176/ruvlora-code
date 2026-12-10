# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):** Permissions **P8 Catalog + inventory**. API: `ProductsAdminController` class `@Can('products.view')`, writes `products.edit`, `POST bulk-import` → `products.import`. `POST /catalog/products` → `products.edit`. Brands: `GET /catalog/brands/admin` → `products.view`, create/update/delete → `brands.edit` (public brand routes untouched). `InventoryController` class `@Can('inventory.view')`, `POST adjust` → `inventory.adjust`. Handler `@Roles('owner','manager')` removed so keys decide. Test: `test/catalog-permissions.spec.ts` (18 routes; mocks `src/database` so BrandsController never hits the real DB).
- **Admin UI:** products list + editor (`product-workspace-provider.tsx`), `/products/new` CSV import, brands page, inventory page now set `isReadOnly = !useCan(<key>)` instead of the role flag. Test mocks of `use-admin-session` gained `useCan: () => true`.
- **Not done:** no browser check of hidden buttons; no render test for the 4 pages (one-line key mapping). `/products/:id/*` editor has no page gate (opens read-only without `products.edit`). Dashboard "/orders/new" link still shows without `orders.create`.
- **Earlier:** P7 orders; P6 `useCan` + sidebar; P5 `/permissions` page; P4 owner `GET/PUT /admin/permissions`. Checkpoint A done live (manager/staff); owner path unit/HTTP-tested only.
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] P9 Field — purchase price** (`tasks/todo-permissions.md` Phase 3, Task P9): one `withoutCost()` mapper in `products.service.ts` applied on every admin read when `products.costPrice` is missing; ignore cost on writes/CSV import; hide cost column/inputs via `useCan`. Owner question still open: `products.costPrice` default for Staff (currently S = on).
2. **[ ] P10** revenue + Sales Report keys, then P11–P13, Checkpoint C.
3. **[ ] Checkpoint R4** sign-off. Dev and prod share ONE Supabase project (`rghgbhoaawqyuzszagzy`): local dev writes hit live data.
4. **[ ] R5 SEO** (`tasks/todo.md` Phase R). Open for owner: guest Track Order page; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`; Checkpoint D + P15 checks.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; P9: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
