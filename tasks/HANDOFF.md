# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-14):** Permissions **P14 coverage + cleanup + docs**. `backend/api/test/admin-route-coverage.spec.ts` walks all controllers via Nest metadata: fails on a non-public admin route without `@Can`/`@Roles('owner')`, a route missing the guard that reads its metadata, or `@Can` on `@Public` (exempt: `admin/auth/*`). Proved by removing a `@Can` once. It found `GET /admin/dashboard/summary` ungated: now `@Can('dashboard.view')` (default on for Manager + Staff, so no change today). `RolesGuard` role hierarchy removed. ADR-006 `docs/decisions/ADR-006-admin-permissions.md`; SPEC-architecture §5.2 now a defaults table from the catalog; SPEC-admin-pages updated. API 935/935.
- **Not done:** live script `backend/api/scripts/live-permissions-check.mts` written but **not run** (needs owner OK: writes a temp staff admin + per-person exception to the shared dev/prod DB, cleans up in `finally`). Run: start API on :4100 (recipe below), then `node scripts/live-permissions-check.mts --i-know-this-touches-the-shared-db`. Checkpoint C box 2 same reason.
- **Leftovers:** media/customers/coupons edit buttons show for view-only keys (API 403s); staff without `products.costPrice` can publish with no stored cost; `/products/:id/*` and `/sales/reports` have no page gate; dashboard "/orders/new" link shows without `orders.create`; admin dashboard has no page gate on `dashboard.view` (widgets show error state).
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] P14 live run** (owner OK) then **P15 per-person exceptions on the page** (`tasks/todo-permissions.md` Task P15). Owner question still open: `products.costPrice` default for Staff (currently on).
2. **[ ] Checkpoint R4** sign-off. Dev and prod share ONE Supabase project (`rghgbhoaawqyuzszagzy`): local dev writes hit live data.
3. **[ ] R5 SEO** (`tasks/todo.md` Phase R). Open for owner: guest Track Order page; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`; Checkpoint D checks.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; P15: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:frontend-ui-engineering`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Jest stub for any service: a `Proxy` must return `undefined` for `then` and `on*/before*` hooks, or Nest init hangs (see P11 test).
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
