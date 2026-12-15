# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-15):** **PDP variant spec approved + plan written** (docs only); production readiness plan written. **Before that:** **Meta Pixel + CAPI Phase 5 (audit + QA).** Token/PII-log/kill-switch/Purchase-403 audit clean. Fixed: API name/city hashing dropped Bangla vowel signs (`\p{M}` now kept). `value` must be a finite number > 0 everywhere (shared schema, `trackMetaEvent`, `trackPurchase`, API `buildPurchaseEvent` -> null); bad-value events are dropped. API 952/952, web 339/339, shared 198/198. Owner QA checklist + details: `docs/meta-handoffs/phase-5-handoff.md` §7. **Not released to main yet.**
- **Earlier (2026-12-15):** **Meta Phase 4 (Purchase).** API `orders/meta-purchase.service.ts`: server CAPI Purchase after the order commits (`waitUntil`, never throws), DB totals, hashed PII, `purchase_${orderNumber}`. Web `trackPurchase()` on `/order-success`: Pixel-only, same eventID, sessionStorage guard. Owner: fires at placement, value = grand total incl. delivery. API 948/948, web 337/337; live run with 5 test orders (all purged, stock restored). Details: `docs/meta-handoffs/phase-4-handoff.md`.
- **Live (2026-12-15):** released via PR #31 (dev -> main, Actions run 49363015551 green). API `META_*` vars set in Vercel; owner confirmed a live order shows Purchase from both Browser and Server in Events Manager.
- **Earlier (2026-12-15):** **Guest orders in `/account/orders`**: guest orders matching account phone / verified email, view-only. Risk accepted until SMS OTP (then require verified phone in `ownedBy`).
- **Earlier (2026-12-14):** Checkpoint R4 signed off; Meta Phases 2–3 (details in `docs/meta-handoffs/`).
- **P14 live run (2026-12-14):** staff green; **manager not run** (script only creates staff).
- **Leftovers:** media/customers/coupons edit buttons show for view-only keys (API 403s); staff without `products.costPrice` can publish with no stored cost; `/products/:id/*` and `/sales/reports` have no page gate; dashboard "/orders/new" link shows without `orders.create`; admin dashboard has no page gate on `dashboard.view` (widgets show error state).
- **Dev DB gotcha (not fixed):** `DATABASE_URL` uses Supabase **session** pooler (:5432, max 15 clients). Second process: port **6543** + `DB_POOL_MAX=4`. Owner decision pending.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] PDP variant differentiation, start at T1.** Spec (approved): `spec/SPEC-pdp-variant-differentiation.md`; plan: `tasks/plan-pdp-variants.md`; tasks: `tasks/todo-pdp-variants.md` (T1..T11). Owner decisions: tabs "Full Presentation · Tester Unit · Decant" used in cart + new orders (old orders keep stored labels), per-type texts (confirmed) + per-variant note (`note` column approved), gallery shows only variant images (fallback general), design = proposal for browser review.
2. **[ ] Production readiness (VPS + domain), start at PR-01.** Plan + verdict + open owner questions: `tasks/plan-production-readiness.md`; tasks: `tasks/todo-production-readiness.md` (PR-01..PR-33; Meta Phase 6 is PR-31). Blockers found: no Dockerfiles for the compose file, `clientIp()` trusts the first XFF hop (spoofable off Vercel), 3 audit vulns, admin page-gate leftovers. Owner decisions recorded (plan "Owner decisions"): fresh VPS (Vercel test-only), Cloudflare proxy on, Sentry + autocannon approved, `products.publish` for owner+manager only (PR-08), direct DB connection, new prod Supabase + R2 (PR-34). Still open: VPS provider/size.

- **SEO removed from the plan (owner 2026-12-15):** R5 (JSON-LD, sitemap/robots, storefront redirects) and old 4.7a/4.7b deleted from `tasks/todo.md`; owner will plan SEO later. Do not propose SEO work. Open for owner: Checkpoint D checks.
- **Skills to Use (invoke before coding):** `ruvlora-workflow`, `/agent-skills:using-agent-skills`, `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`; T1: `/agent-skills:api-and-interface-design` + `/agent-skills:doubt-driven-development`; UI tasks: `/agent-skills:frontend-ui-engineering` + `/agent-skills:browser-testing-with-devtools`; before push: `/agent-skills:code-review-and-quality`. Per-task skills are in `tasks/todo-pdp-variants.md`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Jest stub for any service: a `Proxy` must return `undefined` for `then` and `on*/before*` hooks, or Nest init hangs (see P11 test).
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
- Vercel CLI: `vercel logs` returns 0 records for ruvlora-web (use the dashboard Logs); `env pull` gives 11-char placeholders for Secret vars. Test CAPI with a browser User-Agent: curl's default UA never shows in Test Events. Playwright never shows `/tr` beacons (check `fbq` calls); checkout throttle 3/15 min/IP (restart test API). CAPI token rotated 2026-12-14 and confirmed in Test Events.
