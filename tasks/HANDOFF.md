# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-15):** **Guest orders in `/account/orders`** (owner: no guest Track Order page). `customer-orders.service.ts` `ownedBy`: own orders + guest orders (no account) matching the account phone (any spelling) or **verified** email; guest orders view-only (no cancel). Phone added later on profile works too (matched at read time). Risk accepted by owner until SMS OTP: unverified phone exposes that number's guest orders; then require verified phone in `ownedBy`. API 940/940; live-DB query ran (no matching data yet).
- **Earlier (2026-12-14):** **Checkpoint R4 signed off.** Live review loop verified; test data purged.
- **Earlier (2026-12-14):** **Meta Pixel + CAPI Phase 3** (funnel): ViewContent, Search, AddToCart (user clicks only), InitiateCheckout via `lib/meta/funnel-events.ts`. Browser-verified with the real Dev dataset; web 335/335. Details: `docs/meta-handoffs/phase-3-handoff.md`. Meta autoConfig off (no SubscribedButtonClick). Amber Oud Gold ৳6,000 was a stale PDP cache, not a bug.
- **Previous (2026-12-14):** **Meta Phase 2** (core engine). Shared `MetaBrowserEventSchema`; web `/api/meta/capi` (server-only sender, Purchase 403, same-origin), `trackMetaEvent()` dual dispatch with one `event_id`, PageView provider in root layout, `_fbc` cookie from `?fbclid=` in `proxy.ts`, CSP hosts. Browser-verified (one deduped PageView + CAPI per route). Web 333/333, shared 198/198. Details: `docs/meta-handoffs/phase-2-handoff.md`.
- **P14 live run (2026-12-14):** staff green; **manager not run** (script only creates staff).
- **Leftovers:** media/customers/coupons edit buttons show for view-only keys (API 403s); staff without `products.costPrice` can publish with no stored cost; `/products/:id/*` and `/sales/reports` have no page gate; dashboard "/orders/new" link shows without `orders.create`; admin dashboard has no page gate on `dashboard.view` (widgets show error state).
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] Meta Pixel + CAPI Phase 4** (dev and prod share ONE Supabase project `rghgbhoaawqyuzszagzy`: test orders hit live data, purge them after; server Purchase in NestJS checkout with DB totals + Thank You page Pixel Purchase, `purchase_${orderNumber}`, sessionStorage guard). Ask before touching the order handler. Invoke the `meta-pixel-capi` skill.

- **SEO removed from the plan (owner 2026-12-15):** R5 (JSON-LD, sitemap/robots, storefront redirects) and old 4.7a/4.7b deleted from `tasks/todo.md`; owner will plan SEO later. Do not propose SEO work. Open for owner: Checkpoint D checks.
- **Skills to Use (invoke before coding):** `ruvlora-workflow`; every task: verify in a running app (`/agent-skills:browser-testing-with-devtools`); Meta Phase 4: `meta-pixel-capi`, `/agent-skills:test-driven-development`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Jest stub for any service: a `Proxy` must return `undefined` for `then` and `on*/before*` hooks, or Nest init hangs (see P11 test).
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
- Vercel CLI: `vercel logs` returns 0 records for ruvlora-web (use the dashboard Logs); `env pull` gives 11-char placeholders for Secret vars. Test CAPI with a browser User-Agent: curl's default UA never shows in Test Events. CAPI token rotated 2026-12-14 and confirmed in Test Events.
