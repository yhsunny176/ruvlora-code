# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):** Permissions **P2** — `backend/api/src/modules/permissions/` (`PermissionsService.forAdmin({id, role})`, `invalidate()`, `PermissionsModule`; not yet imported by `AppModule`, P3 does that). Reads `site_settings.admin_role_permissions`, drops unknown/owner-only keys before `RolePermissionsSchema`, corrupt row → defaults, owner → all keys without a DB read, 30 s in-process cache. Tests: `test/permissions.service.spec.ts`.
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max **15 clients total**). `SERVER_POOL_MAX` is 20, so one running API can fill it and a second API/script gets `EMAXCONNSESSION` → random 500s on `/auth/me` etc. (the filter hides the cause). For a second process use port **6543** (transaction mode) and `DB_POOL_MAX=4`. Owner decision: set `DB_POOL_MAX=10` in `backend/api/.env`, or move dev to 6543.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start` (with `DATABASE_URL` on :6543 if :4000 runs). Browser: route `/api/v1/*` to :4100 and stub Turnstile (see `e2e/order-admin-journey.spec.ts`). Checkout `?buyNow=<slug>`; 3 orders/15 min/IP. Customer cancel restores stock; delete orders before the profile (FK no-action).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] Roles & Permissions — P3** (`tasks/todo-permissions.md` Phase 1): `@Can(key)` + `PermissionsGuard` (inject `PermissionsService`, import `PermissionsModule` where the guard is used), `/admin/auth/me` adds `permissions`, `GET /admin/orders` → `@Can('orders.view')`, admin `auth-client` Zod accepts it. Then Checkpoint A.
2. **[ ] Checkpoint R4** (My Orders cancel flow now verified in browser via the step above; R4 sign-off remains).
3. **[ ] Owner adds `MIGRATION_DATABASE_URL`** (GitHub → Environments → production) before the next merge to `main` (0017–0019 pending on prod).
4. **[ ] R5 SEO** (R5.1 metadata helper + JSON-LD), `tasks/todo.md` Phase R. Open for owner: guest Track Order page; `products.costPrice` default for Staff; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; P3: `/agent-skills:incremental-implementation`, `/agent-skills:api-and-interface-design`, `/agent-skills:test-driven-development`, `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom). `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api` (pg resolves there). Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
