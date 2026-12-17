# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Latest (2026-12-17): PR-17 S3 done** (rest of Q-03). Admin `lib/error-message.ts` (`errorMessage(error, fallback)`) replaces 29 local copies; `lib/use-debounced.ts` (`useDebounced(value, ms=250)`, trims) replaces 4 search debounces. Admin typecheck/lint clean, 605 tests green. Not checked live (admin login needed); pure refactor.
- **PR-17 S2 (2026-12-17) done:** admin `components/ui/table-pagination.tsx` (`TablePagination`, `useClampPage`) on 10 table pages.
- **PR-17 S1 (2026-12-17) done:** api `common/revalidate.ts`, `common/search-filters.ts`, `common/pg-errors` reuse.
- **Checkpoint 2 (2026-12-17):** suites green after B1-B8; only the **owner spot-check** is left.
- **B8 (2026-12-17): done (F-30, F-31) — all bug slices B1-B8 closed.** F-30: `saveAdminProductWorkspace` maps the `product_variants_sku_unique` clash (Drizzle `cause.constraint`/`detail`) to 409 `SKU already exists: <sku>` via `skuClashToConflict()` in `products.service.ts`; the admin editor already toasts `ApiError.message`. Error shape checked against the dev DB (rolled-back insert). Bulk import keeps its case-insensitive pre-check. F-31: legacy `POST /catalog/products`, `createProduct()`, shared `ProductSchema`/`ProductVariantSchema`/`Product`/`ProductVariant` deleted; spec asserts 404. api 1258 tests green. Not covered: swapping SKUs between two variants of one product in a single save still trips the index (now a 409, not a 500).
- **B7 (2026-12-17):** checkout validation in `frontend/web/src/lib/checkout-client.ts`; see git log.
- **B6 (2026-12-17):** product editor keeps edits on refetch error, `<fieldset disabled>` while saving, leave guard; see git log.
- **Earlier bug slices B1-B5 (2026-12-16):** see git log and `docs/production-readiness/findings.md` (status column).
- **Gotcha:** the storefront's **server-side** fetches use `NEXT_PUBLIC_API_URL` (:4000), not the browser override. Without an API on :4000, CMS/404 routes render the error page (500) and lose their title. Run a second test API on :4000 for prod-build E2E/audits. Also noticed: `/product/<missing>` answers HTTP 200 with the not-found UI (soft 404); not fixed (SEO deferred).
- **Leftovers:** staff without `products.costPrice` can publish with no stored cost (PR-08 covers publish).
- **Dev DB (owner 2026-12-15):** API `DATABASE_URL` is now Supabase's **transaction** pooler (:6543) with `DB_POOL_MAX=10`; the session pooler (:5432, max 15 clients) had filled up → every query timed out → 500s. `drizzle.config.ts` uses `MIGRATION_DATABASE_URL` (local `.env`: the :5432 session URL) when set, else `DATABASE_URL` (CI unchanged). Checked: site 200s, `db:migrate` no-op (23/23), live gift order + 409 + purge on a second API. Local `.env` backup in the session scratchpad.
- **E2E on prod builds:** API must run `NODE_ENV=production` (admin reads only `__Host-` cookies); full recipe in `docs/production-readiness/baseline.md`.
- **E2E/test API recipe:** in `backend/api`: `DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Browser: route `/api/v1/*` to :4100, stub Turnstile (see `e2e/order-admin-journey.spec.ts`).
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] Production readiness (VPS + domain): PR-01, PR-04, PR-25 done, PR-26 done except the ADR. PR-02 approved, PR-03 done (owner review pending). F-13/F-14 fixed. PR-05..PR-10 done, F-07 fixed. **Checkpoint 1 signed off by the owner 2026-12-16. PR-11..PR-15 done (PR-14 waits only on owner GlitchTip DSNs). B1-B8 bug slices done. Checkpoint 2 suites re-verified green 2026-12-17; waiting on the owner spot-check. PR-17 S1-S3 done. Next: PR-17 S4 (F-39 + Q-10 `manual-order-form.tsx` split), then S5-S11 (`docs/production-readiness/findings.md` Q-01..Q-14).** VPS-only steps wait for the owner's go (memory: VPS steps deferred). Plan + verdict + open owner questions: `tasks/plan-production-readiness.md`; tasks: `tasks/todo-production-readiness.md` (PR-01..PR-33; Meta Phase 6 is PR-31). Blockers found: no Dockerfiles for the compose file, `clientIp()` trusts the first XFF hop (spoofable off Vercel), 3 audit vulns, admin page-gate leftovers. Owner decisions recorded (plan "Owner decisions"): fresh VPS (Vercel test-only), Cloudflare proxy on, Sentry + autocannon approved, `products.publish` for owner+manager only (PR-08), direct DB connection, new prod Supabase + R2 (PR-34). Still open: VPS provider/size.

- **SEO removed from the plan (owner 2026-12-15):** R5 (JSON-LD, sitemap/robots, storefront redirects) and old 4.7a/4.7b deleted from `tasks/todo.md`; owner will plan SEO later. Do not propose SEO work. Open for owner: Checkpoint D checks.
- **Skills to Use (invoke before coding):** Checkpoint 2: `/agent-skills:shipping-and-launch`, `/agent-skills:browser-testing-with-devtools`, `/agent-skills:debugging-and-error-recovery`. PR-17 smell slices: `/agent-skills:code-simplification`, `/simplify`, `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`. Always: `ruvlora-workflow`, `/agent-skills:using-agent-skills`; before push: `/agent-skills:code-review-and-quality`. UI tasks: `/agent-skills:frontend-ui-engineering`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom); components using `useCan` need `vi.mock('@/lib/use-admin-session', ...)` with `useCan`. `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Jest stub for any service: a `Proxy` must return `undefined` for `then` and `on*/before*` hooks, or Nest init hangs (see P11 test).
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api`. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
- Vercel CLI: `vercel logs` returns 0 records for ruvlora-web (use the dashboard Logs); `env pull` gives 11-char placeholders for Secret vars. Test CAPI with a browser User-Agent: curl's default UA never shows in Test Events. Playwright never shows `/tr` beacons (check `fbq` calls); checkout throttle 3/15 min/IP (restart test API). CAPI token rotated 2026-12-14 and confirmed in Test Events.
