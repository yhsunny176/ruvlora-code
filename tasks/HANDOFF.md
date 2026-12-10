# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):** Permissions **P3** — `@Can(key)` (`modules/auth/can.decorator.ts`) + `PermissionsGuard` (`modules/permissions/permissions.guard.ts`; owner always passes, customers/no user 403, else `PermissionsService.forAdmin` must include the key). `AuthModule` (global) imports + re-exports `PermissionsModule`, so any controller can `@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)`. `GET /admin/orders` now has `@Can('orders.view')` (class `@Roles` kept). `/admin/auth/me` returns `admin.permissions` (role read from the DB row). Admin `AdminSessionUser.permissions?: string[]` (plain TS type; there is no Zod parser in `auth-client.ts`). Tests: `test/permissions.guard.spec.ts`; auth test modules mock `PermissionsService`.
- **Checkpoint A (2026-12-10):** live on :4100 with the seeded E2E manager (`db:seed:test-admin`, now created on dev DB): manager 35 keys → 200, same account as staff 18 keys → 200, staff with a per-person `deny: ['orders.view']` → 11 keys → 403. DB restored (no settings row, role manager). Owner not checked live (no owner creds; owner path is unit + HTTP tested). HTTP test: `test/orders-admin-permissions.spec.ts`. Remaining: owner review before Phase 2.
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). `SERVER_POOL_MAX` 20 → a second process gets `EMAXCONNSESSION`. Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending: `DB_POOL_MAX=10` or move dev to 6543.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] Owner review of Phase 1** before Phase 2.
2. **[ ] Permissions P4** `GET/PUT /admin/permissions` (`tasks/todo-permissions.md` Phase 2): owner-only, CSRF check, `withRequires`, upsert `site_settings`, `invalidate()`, audit log.
3. **[ ] Checkpoint R4** sign-off. **[ ] Owner adds `MIGRATION_DATABASE_URL`** (GitHub → Environments → production) before next merge to `main` (0017–0019 pending on prod).
4. **[ ] R5 SEO** (`tasks/todo.md` Phase R). Open for owner: guest Track Order page; `products.costPrice` default for Staff; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; P4: `/agent-skills:incremental-implementation`, `/agent-skills:api-and-interface-design`, `/agent-skills:test-driven-development`, `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom). `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
