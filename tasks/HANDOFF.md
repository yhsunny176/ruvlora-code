# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):** Permissions **P9 purchase price** (`products.costPrice`). API: `withoutCost()` in `products.service.ts` deep-strips `purchasePrice`/`basePurchasePrice`; `ProductsAdminController.scoped()` applies it to list, detail, info create/update and workspace save responses unless the caller holds the key. Saves and CSV import from such callers pass `keepCost: true` (stored cost untouched on update, null on insert). Test: `test/catalog-cost-permissions.spec.ts` (walks the JSON).
- **Admin UI:** `useCan('products.costPrice')` hides the pricing-tab input, variant-form input, ledger P. Price column, list P. Price column and summary-dialog rows. Publish check skips cost when hidden (`validateWorkspaceForPublish(state, { seesCost })`). CSV export drops the column when the API omitted it.
- **Not done:** no browser check. Staff without the key can publish with no stored cost (client check skipped, workspace publish has no server readiness check; bulk publish still blocks). Legacy `POST /catalog/products` returns `basePurchasePrice: null` (never a real value). P8 leftovers: `/products/:id/*` has no page gate; dashboard "/orders/new" link shows without `orders.create`.
- **Earlier:** P8 catalog/inventory keys; P7 orders; P6 `useCan` + sidebar; P5 `/permissions` page; P4 owner `GET/PUT /admin/permissions`. Checkpoint A done live (manager/staff); owner path unit/HTTP-tested only.
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] P10 revenue + Sales Report** (`tasks/todo-permissions.md` Task P10): `dashboard.revenue` replaces the `includeRevenue` role check; `reports.view`/`reports.export` on report routes; hide Sales Report nav. Then P11–P13, Checkpoint C. Owner question still open: `products.costPrice` default for Staff (currently on).
2. **[ ] Checkpoint R4** sign-off. Dev and prod share ONE Supabase project (`rghgbhoaawqyuzszagzy`): local dev writes hit live data.
3. **[ ] R5 SEO** (`tasks/todo.md` Phase R). Open for owner: guest Track Order page; untracked `frontend/web/public/logo/Ruvlora-Logo-2.png`; Checkpoint D + P15 checks.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; P10: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
