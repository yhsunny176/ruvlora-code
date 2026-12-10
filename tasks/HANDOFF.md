# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):** Permissions **P13 settings, delivery zones, redirects**. `SettingsController` admin routes `@Roles('owner','manager','staff')` + `PermissionsGuard` + `@Can` (`deliveryZones.view|edit`, `settings.view|edit`, `redirects.view|edit`); public routes untouched. Test `backend/api/test/settings-permissions.spec.ts`. Admin: Settings nav/page gated on `settings.view` (**managers now see Settings by default**, was owner-only); Delivery/Redirects tabs need their view key; General/SEO fieldset disabled without `settings.edit`; zone/redirect edit controls hidden without edit key. API 928/928, admin 514/514. Checkpoint C box 1 ticked (no `@Roles('owner','manager')` left).
- **Not done / leftovers:** Checkpoint C box 2 (live dev API run as staff + manager) not run: dev DB = prod DB. No browser check of Settings as manager. Media/customers/coupons edit buttons still show for view-only keys (API 403s). P9/P8 leftovers: staff without `products.costPrice` can publish with no stored cost; `/products/:id/*` and `/sales/reports` have no page gate; dashboard "/orders/new" link shows without `orders.create`.
- **Earlier:** P12 pages/banners/reviews/media; P11 customers/coupons/fraud; P10 revenue/reports; P9 cost price; P8 catalog/inventory; P7 orders; P6 `useCan` + sidebar; P5 `/permissions` page; P4 owner API.
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] P14 Coverage test, cleanup, docs, live check** (`tasks/todo-permissions.md` Task P14): Nest-metadata walk failing on non-public admin routes without `@Can`/`@Roles('owner')`; drop unused role hierarchy in `RolesGuard`; ADR-006; spec updates. Live script must not touch prod data (shared DB) without owner OK. Then P15 per-person exceptions. Owner question still open: `products.costPrice` default for Staff (currently on).
2. **[ ] Checkpoint R4** sign-off. Dev and prod share ONE Supabase project (`rghgbhoaawqyuzszagzy`): local dev writes hit live data.
3. **[ ] R5 SEO** (`tasks/todo.md` Phase R). Open for owner: guest Track Order page; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`; Checkpoint D + P15 checks.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; P14: `/agent-skills:test-driven-development`, `/agent-skills:documentation-and-adrs`, `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Jest stub for any service: a `Proxy` must return `undefined` for `then` and `on*/before*` hooks, or Nest init hangs (see P11 test).
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
