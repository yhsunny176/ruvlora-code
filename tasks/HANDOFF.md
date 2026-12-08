# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-08):**
  - **FC-5 schedule fraud check**: `CheckoutService.processCodCheckout` and `OrdersService.createManualOrder` call `fraudCheckService.scheduleForOrder(orderId)` after the order commits (try/catch, log only; not awaited). `OrdersModule` imports `FraudCheckModule`. Tests in `checkout.service.spec.ts` + `manual-order.spec.ts`; API boots on :4100 (DI ok).
  - **FC-4 `FraudCheckService`**: `modules/fraud-check/fraud-check.{service,repository,module}.ts`. `runCheck(orderId, { manual })` skips Trash/blocked (automatic only), claims the row with one upsert (`pending`; a second run gets null; stale after 2 min), reuses a `done` check of any phone spelling from the last 24 h (keeps its `checkedAt`; manual runs skip reuse), else calls the provider; stores `done`/`failed` (reason, `attempts + 1`; non-retryable failures jump to 3) or `disabled` (no key). `scheduleForOrder` = `waitUntil` (`@vercel/functions` 3.12.2), never throws. `requeueStale(ids)`: stale `pending` or `failed` with attempts < 3, max 5; `Quota used up` waits for the 23:59 Dhaka reset (`lastQuotaReset`). Claim SQL checked live on dev DB (row removed).
  - **FC-3 SmartPOS provider + Checkpoint A**: `modules/fraud-check/fraud-check.provider.ts` (interface, `ProviderOutcome`, `fetchWithTimeout`) and `smartpos.provider.ts` (`POST /api/v1/fraud-check`, `GET /api/v1/quota`, 8 s timeout, fixed user-safe failure reasons, never throws, key never echoed). Env documented in `.env.example` (`FRAUD_CHECK_SMARTPOS_API_KEY`, optional `_DOMAIN`). Owner key set locally; live quota: **Free plan = 20 checks/day**, resets 23:59 Dhaka.
  - **FC-2 `order_fraud_checks` table**: migration `0016_order_fraud_checks` (applied to dev; prod on next migrate). One row per order (PK `order_id`, cascade), `phone` + `checked_at` index for the 24 h reuse, counts, `success_rate`, `couriers` jsonb, `attempts`, `last_error`. Table only, no backfill.
  - **FC-1 fraud-check shared contracts**: `packages/shared/src/schemas/fraud-check.ts` (status/risk/provider enums, `CourierCheckResultSchema`, `FraudCheckSettingsSchema` + `DEFAULT_FRAUD_CHECK_SETTINGS` 80/50/3, `AdminFraudCheckSchema`, `courierSuccessRate`, `riskLevel`). Tests `packages/shared/tests/fraud-check.test.ts`.
  - **5.5c Fraud Blocklist page** (`/customers/blocklist`, owner/manager). Customers-page layout: header + "Add to Blocklist", 2 count cards (Blocked Phones / Blocked IPs, via `limit=1` totals), Phone numbers / IP addresses tabs (`?type=ip`), debounced search in URL (a `+880…` phone search is sent as `01…`), table from `md`, cards below, paging. Add dialog: type switch, value + reason validated with shared `AdminBlocklistCreateSchema` (phone saved `01…`, IPv6 lowercased; both field errors shown at once), duplicate -> API 409 toast. Remove asks to confirm. Changes also refresh the customers cache (Blocked status). Nav: "Customers" is no longer highlighted on the blocklist page (`isNavHrefActive`). Code: `lib/admin-blocklist-client.ts`, `components/customers/blocklist-{table,dialogs}.tsx`, test `admin-blocklist.spec.tsx`. Checked in the browser (1440 + 375, no overflow) with a throwaway number: add via `+880…`, duplicate 409, checkout `/checkout/cod` with it -> 403, search, remove (cleaned up).
  - **Customer edit UI + numbers/addresses** (`0015_customer_phones_addresses`, applied to dev; prod on next migrate): profile edit, several numbers (one main), saved addresses, merge duplicates; manual order offers saved addresses. Helpers in `modules/customers/customer-contacts.ts`.
  - **Add/delete customers + manual-order customer picker**, **5.5b Customers pages**, **5.5a Customers & blocklist API**: see git log `efa3573..de6832a`.
  - **Sales Report SR-6**, **A4 invoice focus layout**, **Delivery zones: Sub Dhaka** (`0014_…`, applied to dev): see git log.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** checkout's 403 shows the admin's block reason to the shopper ("Order cannot be placed: <reason>") — keep or replace with a generic message? Coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports exports the selected tab's orders.
- **Owner rule:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components.
- **Note:** many `[ ]` boxes in `tasks/todo.md` are stale; check code/git before assuming a task is open. `frontend/web/public/logo/Ruvlora-Logo-2.png` is an untracked owner file, left alone.

## Next Task

1. **[ ] Owner:** Checkpoint C on Sales Report (real day/week/month, Daily vs Monthly layout).
2. **[ ] Next: Courier fraud check Checkpoint B** (:4100 recipe + real key: one storefront + one manual order with test numbers get a `done` row in `order_fraud_checks` within 60 s; delete the test orders after; uses 2 of 20 daily checks), then FC-6. Spec `spec/SPEC-courier-fraud-check.md`, plan `tasks/plan-fraud-check.md`, tasks `tasks/todo-fraud-check.md` (FC-1..FC-11, checkpoints A-C). SmartPOS free API only (no Steadfast account); `@vercel/functions` and migration 0016 approved; domain lock off (no domain yet). Owner has a SmartPOS account: needs `FRAUD_CHECK_SMARTPOS_API_KEY` in `backend/api/.env` by Checkpoint A.
3. **[ ] Then:** 5.6 Banners/Settings (`tasks/todo.md` 2762-2850: 5.6a banners API, 5.6b banners page, 5.6c settings, 5.6d redirects). `@dnd-kit` is not installed in admin: ask before adding.
4. Later: 5.7.3c Carts, 5.7.3d Wishlist, 4.7a/b SEO before Phase 6.
5. Still open for the owner: 5.3f notice check; real CSV upload + publish switch on dev DB; converter Checkpoint C; O-13 owner check.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; Checkpoint B: `/agent-skills:browser-testing-with-devtools`; FC-6/FC-7: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:api-and-interface-design`, `/agent-skills:security-and-hardening`; 5.6 admin pages: add `/agent-skills:frontend-ui-engineering`, `/agent-skills:api-and-interface-design`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after. A long-running admin `next dev` can serve stale SSR modules ("x is not a function"); restart it.
- Tailwind v4 sorts `min-[…]:` before `sm:`; use container queries (`@container`, `@3xl:`) for layout inside a column.
- Git Bash rewrites `/path` args for node; prefix with `MSYS_NO_PATHCONV=1`.
- Python `open(..., 'w')` on Windows writes CRLF; run prettier `--write` after scripted edits.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects a sentence-case subject.
