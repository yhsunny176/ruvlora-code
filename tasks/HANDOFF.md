# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-15):** **Meta Pixel + CAPI Phase 4 (Purchase).** API `orders/meta-purchase.service.ts`: server CAPI Purchase after the order commits (`waitUntil`, never throws), DB totals, hashed PII, `purchase_${orderNumber}`. Web `trackPurchase()` on `/order-success`: Pixel-only, same eventID, sessionStorage guard. Owner: fires at placement, value = grand total incl. delivery. API 948/948, web 337/337; live run with 5 test orders (all purged, stock restored). Details: `docs/meta-handoffs/phase-4-handoff.md`.
- **Owner to do:** add `META_TRACKING_ENABLED`, `META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`, `META_GRAPH_API_VERSION` (+ empty `META_TEST_EVENT_CODE` in prod) to the **API** Vercel project. The API does not read the `NEXT_PUBLIC_*` names; local `backend/api/.env` still only has those.
- **Earlier (2026-12-15):** **Guest orders in `/account/orders`**: guest orders matching account phone / verified email, view-only. Risk accepted until SMS OTP (then require verified phone in `ownedBy`).
- **Earlier (2026-12-14):** Checkpoint R4 signed off; Meta Phases 2–3 (details in `docs/meta-handoffs/`).
- **P14 live run (2026-12-14):** staff green; **manager not run** (script only creates staff).
- **Leftovers:** media/customers/coupons edit buttons show for view-only keys (API 403s); staff without `products.costPrice` can publish with no stored cost; `/products/:id/*` and `/sales/reports` have no page gate; dashboard "/orders/new" link shows without `orders.create`; admin dashboard has no page gate on `dashboard.view` (widgets show error state).
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] Meta Pixel + CAPI Phase 5** (audit + QA): hashing tests, token/PII-log audit, `NEXT_PUBLIC_META_TRACKING_ENABLED=false` / `META_TRACKING_ENABLED=false` fully off, `/api/meta/capi` 403 on Purchase, value always a number > 0, then a Manual Events Manager QA checklist for the owner. Plan: `docs/meta-pixel-capi-plan.md` Phase 5. Ask before major edits.

- **SEO removed from the plan (owner 2026-12-15):** R5 (JSON-LD, sitemap/robots, storefront redirects) and old 4.7a/4.7b deleted from `tasks/todo.md`; owner will plan SEO later. Do not propose SEO work. Open for owner: Checkpoint D checks.
- **Skills to Use (invoke before coding):** `ruvlora-workflow`; every task: verify in a running app (`/agent-skills:browser-testing-with-devtools`); Meta Phase 5: `meta-pixel-capi`, `/agent-skills:security-and-hardening`, `/agent-skills:test-driven-development`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Jest stub for any service: a `Proxy` must return `undefined` for `then` and `on*/before*` hooks, or Nest init hangs (see P11 test).
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
- Vercel CLI: `vercel logs` returns 0 records for ruvlora-web (use the dashboard Logs); `env pull` gives 11-char placeholders for Secret vars. Test CAPI with a browser User-Agent: curl's default UA never shows in Test Events. Playwright never shows `/tr` beacons (check `fbq` calls); checkout throttle 3/15 min/IP (restart test API). CAPI token rotated 2026-12-14 and confirmed in Test Events.
