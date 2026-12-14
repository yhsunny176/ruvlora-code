# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-14):** Permissions **P15 per-person exceptions**. Page has "Set permissions for" (roles or a manager/staff person). Person view: read-only role column + their own ticks, "Differs from <Role> role" marker, Reset to role. Ticks are stored as allow/deny against the role (`togglePersonPermission` in `frontend/admin/src/lib/permissions-client.ts`), so they survive role changes. API `adminView` hides exceptions of deleted / promoted-to-owner people, so the next save drops them (admin-users `remove` untouched). API 936/936, admin 521/521.
- **P15 verified (2026-12-14):** browser check of the page with stubbed API (21 checks); live script (owner OK, extended to allow `products.costPrice` per person) all green, cleanup verified. `products.costPrice` now off for Staff by default (owner, 2026-12-14).
- **P14 live run (2026-12-14):** staff green; **manager not run** (script only creates staff).
- **Leftovers:** media/customers/coupons edit buttons show for view-only keys (API 403s); staff without `products.costPrice` can publish with no stored cost; `/products/:id/*` and `/sales/reports` have no page gate; dashboard "/orders/new" link shows without `orders.create`; admin dashboard has no page gate on `dashboard.view` (widgets show error state).
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] Checkpoint R4** sign-off. Dev and prod share ONE Supabase project (`rghgbhoaawqyuzszagzy`): local dev writes hit live data.
2. **[ ] R5 SEO** (`tasks/todo.md` Phase R). Open for owner: guest Track Order page; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`; Checkpoint D checks.
3. **[ ] Meta Pixel + CAPI Phase 2** (Phase 1 audit done 2026-12-14, see `docs/meta-handoffs/phase-1-handoff.md`). Decided: content_ids = variant UUID, Purchase at order placement with `purchase_${orderNumber}`, no consent banner, Pixel ID from env `NEXT_PUBLIC_META_PIXEL_ID`. Pending: owner Phase 0 in Meta, owner OK to install `server-only` and edit `proxy.ts`. Invoke the `meta-pixel-capi` skill.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; every task: verify in a running app (`/agent-skills:browser-testing-with-devtools`); R5: `/agent-skills:incremental-implementation`, `/agent-skills:frontend-ui-engineering`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Jest stub for any service: a `Proxy` must return `undefined` for `then` and `on*/before*` hooks, or Nest init hangs (see P11 test).
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
