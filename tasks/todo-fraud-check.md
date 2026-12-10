# Task List: Courier Fraud Check

Plan: [tasks/plan-fraud-check.md](plan-fraud-check.md). Spec: [spec/SPEC-courier-fraud-check.md](../spec/SPEC-courier-fraud-check.md). Slices are 5 files or fewer (generated migration metadata not counted). Logic is test-first. Every task ends with typecheck + tests + lint for the touched packages, then HANDOFF, commit and push to `dev` (`ruvlora-workflow`).

Skills: `ruvlora-workflow`, `incremental-implementation`, `test-driven-development`, `api-and-interface-design` (FC-1, FC-6, FC-7), `security-and-hardening` (FC-3, FC-7), `frontend-ui-engineering` (FC-8 to FC-11).

---

## Phase 1: Foundation

### Task FC-1: Shared fraud-check contracts and `riskLevel` ✅ (2026-12-08)

**Description:** Add `packages/shared/src/schemas/fraud-check.ts`: `FraudCheckStatusEnum` (`pending | done | failed | disabled`), `FraudRiskEnum` (`safe | medium | high | new`), `CourierCheckResultSchema` (provider, totalParcels, delivered, returned, successRate nullable, reports, couriers[]), `FraudCheckSettingsSchema` + `DEFAULT_FRAUD_CHECK_SETTINGS` (`safeFrom 80, highBelow 50, minParcels 3`; `0 < highBelow < safeFrom ≤ 100`, `minParcels` 0–20), `AdminFraudCheckSchema` (what list/detail return; `couriers` optional), and the pure `riskLevel(summary, settings)`.

**Acceptance criteria:**

- [x] `riskLevel` follows the spec table: reports ≥ 1 -> high; fewer than `minParcels` or null rate -> new; then < highBelow high, < safeFrom medium, else safe. Boundaries 49.99/50/79.99/80 tested.
- [x] The settings schema rejects `highBelow >= safeFrom`, values outside 0–100 and `minParcels` > 20.
- [x] Exported from the package index; `pnpm --filter @ruvlora/shared build` passes.

**Verification:** `pnpm --filter @ruvlora/shared test`, typecheck.
**Dependencies:** None
**Files:** `packages/shared/src/schemas/fraud-check.ts`, `packages/shared/src/index.ts`, `packages/shared/tests/fraud-check.test.ts`
**Scope:** S

### Task FC-2: `order_fraud_checks` table + migration 0016 ✅ (2026-12-08)

**Description:** Add the `orderFraudChecks` Drizzle table to `schema/orders.ts` exactly as in the spec (PK `order_id` FK cascade, `phone` indexed, `status`, `provider` varchar, counts, `success_rate` numeric(5,2), `couriers` jsonb, `attempts`, `last_error` varchar(200), `checked_at`, timestamps). Generate `0016_order_fraud_checks` and apply it to the dev DB. No backfill.

**Acceptance criteria:**

- [x] The migration creates only this table and its index (review the SQL); existing tables are untouched.
- [x] Applied on the dev DB (`pnpm db:migrate`); `\d order_fraud_checks` matches the spec.
- [x] Deleting an order removes its check row (cascade).

**Verification:** `cd backend/api && pnpm db:generate && pnpm db:migrate`, `pnpm typecheck`, `pnpm test`.
**Dependencies:** FC-1 (status/provider values)
**Files:** `backend/api/src/database/schema/orders.ts`, `backend/api/src/database/migrations/0016_order_fraud_checks.sql` (+ generated `meta/`)
**Scope:** S

### Task FC-3: SmartPOS provider ✅ (2026-12-08)

**Description:** In `backend/api/src/modules/fraud-check/`: `fraud-check.provider.ts` (the `FraudCheckProvider` interface, a typed `ProviderOutcome = { ok: true, result } | { ok: false, reason, retryable }`, `fetchWithTimeout`) and `smartpos.provider.ts` (`POST https://fraudchecker.smartposbd.com/api/v1/fraud-check` with `X-API-KEY`, `Accept`, `Content-Type`, and `X-Domain` only when `FRAUD_CHECK_SMARTPOS_DOMAIN` is set; `getQuota()` via `GET /api/v1/quota`; 8 s timeout). Map the response with `safeParse` into `CourierCheckResult` (per-courier rows from `response.*.data`, totals from `total_parcel`/`success_parcel`/`cancel_parcel`, `reports` = `unresolved_reports`, successRate null when total is 0). Document the env vars in `.env.example` with dummy values.

**Acceptance criteria:**

- [x] The documented sample maps to the exact expected result, including couriers with 0 parcels and missing `rating`.
- [x] 401/403 -> `failed` ("API key rejected", not retryable); 429 -> retryable "Rate limited"; 5xx / timeout / bad JSON / unknown shape -> retryable; quota 0 -> "Quota used up". Never throws.
- [x] No outcome reason, error or log line contains the API key (asserted); no key configured -> `isConfigured()` false.

**Verification:** `cd backend/api && pnpm test -- fraud-check-smartpos`, typecheck, lint.
**Dependencies:** FC-1
**Files:** `backend/api/src/modules/fraud-check/fraud-check.provider.ts`, `backend/api/src/modules/fraud-check/smartpos.provider.ts`, `backend/api/test/fraud-check-smartpos.spec.ts`, `backend/api/.env.example`
**Scope:** M

## Checkpoint A: Foundation

- [x] Shared + API tests green, migration 0016 on dev.
- [x] Owner's key in `backend/api/.env` (owner adds it); one live `GET /api/v1/quota` call: key works, free plan = **20 checks/day** (`merchant_daily`, resets 23:59 Dhaka).

---

## Phase 2: Automatic check

### Task FC-4: `FraudCheckService`

**Description:** `fraud-check.service.ts` + `fraud-check.module.ts`. `runCheck(orderId)`: load the order (skip Trash and blocked numbers), insert/claim the row as `pending`, reuse a `done` row for any spelling of the phone (`bdPhoneSpellings`) checked in the last 24 h, otherwise call the provider; write `done` with counts or `failed` with reason, `attempts + 1`; `disabled` when no key. `scheduleForOrder(orderId)`: `waitUntil(runCheck(...).catch(log))` from `@vercel/functions` (add the dependency), with a plain unawaited promise when not on Vercel. `requeueStale(orderIds)`: re-run `pending` older than 2 min or `failed` with attempts < 3, max 5; a `Quota used up` failure is only retried after the next daily reset (23:59 Asia/Dhaka).

**Acceptance criteria:**

- [x] Reuse: a second order from `+8801…` within 24 h of a `01…` check makes no provider call (mock asserted).
- [x] Failures are stored with a reason and never thrown; `attempts` capped at 3 for automatic retries.
- [x] A `Quota used up` row is not re-queued before the next reset (20 checks/day on the free plan).
- [x] Two concurrent `runCheck` calls for one order make one provider call (row claim).

**Verification:** `cd backend/api && pnpm test -- fraud-check.service`, typecheck, lint.
**Dependencies:** FC-2, FC-3
**Files:** `backend/api/src/modules/fraud-check/fraud-check.service.ts`, `backend/api/src/modules/fraud-check/fraud-check.module.ts`, `backend/api/package.json` (+ lockfile), `backend/api/test/fraud-check.service.spec.ts`
**Scope:** M

### Task FC-5: Schedule after storefront checkout and manual order

**Description:** Inject `FraudCheckService` into `CheckoutService` and `OrdersService`; call `scheduleForOrder(order.id)` after the order commits, inside a try/catch that only logs. Import `FraudCheckModule` in `OrdersModule` (no circular import).

**Acceptance criteria:**

- [x] Both paths schedule exactly one check with the new order id.
- [x] ~~When scheduling throws synchronously…~~ Dropped 2026-12-08: `scheduleForOrder` catches everything itself, so a caller-side guard could never run.
- [x] The checkout response does not wait for the check (the schedule mock returns a never-resolving promise; the test still completes).

**Verification:** `cd backend/api && pnpm test -- checkout.service manual-order`, typecheck, lint.
**Dependencies:** FC-4
**Files:** `backend/api/src/modules/orders/checkout.service.ts`, `backend/api/src/modules/orders/orders.service.ts`, `backend/api/src/modules/orders/orders.module.ts`, `backend/api/test/checkout.service.spec.ts`, `backend/api/test/manual-order.spec.ts`
**Scope:** M

## Checkpoint B: Automatic check

- [x] Test API (:4100 recipe) + real key: one storefront order and one manual order with a test number each get a `done` row within 60 s; checkout timing unchanged. Clean up the test orders. (2026-12-08: both `done` ~6.6 s after creation, responses ~3.9 s; orders + test customers deleted, stock restored.)

---

## Phase 3: Show it to staff

### Task FC-6: Order list/detail API returns `fraudCheck` ✅ (2026-12-08)

**Description:** Add `fraudCheck: AdminFraudCheck | null` to `AdminOrderListItemSchema` and `AdminOrderDetailSchema` (couriers on detail only) and `risk: safe|medium|high|new|unchecked` to `AdminOrderListQuerySchema`. In the repository, left-join `order_fraud_checks`, compute `risk` with `riskLevel` and the current settings (read once per request, defaults when unset), and build the `risk` filter in SQL from the same thresholds. In the service, call `requeueStale` for the page's ids without awaiting it.

**Acceptance criteria:**

- [x] List and detail include the check (or null); risk labels follow the current settings.
- [x] `?risk=high` returns only high-risk orders and its `total` is correct (SQL filter matches `riskLevel`, tested on boundary rows). (`fraudRiskSql` vs `riskLevel`: 224 boundary rows checked once on the dev DB; no committed DB test.)
- [x] A slow or failing re-queue never slows or fails the list request.

**Verification:** shared build; `cd backend/api && pnpm test -- orders-admin`, typecheck, lint.
**Dependencies:** FC-1, FC-4
**Files:** `packages/shared/src/schemas/order-admin.ts`, `backend/api/src/modules/orders/orders.repository.ts`, `backend/api/src/modules/orders/orders-admin.mappers.ts`, `backend/api/src/modules/orders/orders.service.ts`, `backend/api/test/orders-admin.spec.ts`
**Scope:** M

### Task FC-7: Re-check and settings endpoints ✅ (2026-12-08)

**Description:** `fraud-check.controller.ts`: `POST /admin/orders/:id/fraud-check` (owner, manager, staff; 60 s per-order limit -> 429; returns the new `AdminFraudCheck`), `GET /admin/fraud-check/settings` (owner, manager; returns settings + `configured.smartpos` + quota when available) and `PUT` (owner only, Zod-validated, audit-logged). `SettingsService.upsertSetting` refuses the reserved key `fraud_check`.

**Acceptance criteria:**

- [x] Roles are enforced (staff can re-check but not read settings; manager cannot PUT).
- [x] A bad body returns 400; the generic `PUT /settings/admin/fraud_check` returns 400/403.
- [x] The re-check works on old orders that have no row yet.

**Verification:** `cd backend/api && pnpm test -- fraud-check.controller settings.service`, typecheck, lint.
**Dependencies:** FC-4, FC-6
**Files:** `backend/api/src/modules/fraud-check/fraud-check.controller.ts`, `backend/api/src/modules/fraud-check/fraud-check.service.ts`, `backend/api/src/modules/fraud-check/fraud-check.module.ts`, `backend/api/src/modules/settings/settings.service.ts`, `backend/api/test/fraud-check.controller.spec.ts`
**Scope:** M

### Task FC-8: Risk badge in the orders table and cards ✅ (2026-12-08)

**Description:** `lib/admin-fraud-check-client.ts` (badge label/tone per status+risk: `Safe 96%`, `Medium 64%`, `High 30%`, `New`, `Checking…`, `Check failed`, `Not checked`; re-check and settings calls) and `components/orders/fraud-check-badge.tsx`; show it under the customer in `orders-table.tsx` and `order-card-list.tsx`.

**Acceptance criteria:**

- [x] Every state has colour + text; `null` / `disabled` shows nothing in the list.
- [x] Table and cards show the badge; no overflow at 375 px.
- Note: the re-check and settings client calls were left for FC-9 / FC-11, which first use them.

**Verification:** `cd frontend/admin && pnpm exec vitest run`, typecheck, lint; browser check at 1440 + 375.
**Dependencies:** FC-6
**Files:** `frontend/admin/src/lib/admin-fraud-check-client.ts`, `frontend/admin/src/components/orders/fraud-check-badge.tsx`, `frontend/admin/src/components/orders/orders-table.tsx`, `frontend/admin/src/components/orders/order-card-list.tsx`, `frontend/admin/test/fraud-check.spec.tsx`
**Scope:** M

### Task FC-9: "Courier history" card on the order detail

**Description:** `components/orders/fraud-check-card.tsx` in the existing fraud panel of `order-detail.tsx`: big success rate + risk, delivered / returned / total, reports, per-courier table, "Checked 5 min ago via SmartPOS", the failure reason when failed, "Check again" (disabled while running; 429 message), and "Courier check is off" when disabled.

**Acceptance criteria:**

- [x] All states render (done, pending, failed, disabled, not checked).
- [x] "Check again" updates the card and the list cache.

**Verification:** admin Vitest, typecheck, lint; browser check at 1440 + 375 on a real dev order.
**Dependencies:** FC-7, FC-8
**Files:** `frontend/admin/src/components/orders/fraud-check-card.tsx`, `frontend/admin/src/components/orders/order-detail.tsx`, `frontend/admin/test/fraud-check.spec.tsx`
**Scope:** S

### Task FC-10: Risk filter in the order filters

**Description:** Add "Risk" (All / High / Medium / Safe / New / Not checked) to `order-filter-panel.tsx`, synced to `?risk=` through the existing URL helpers in `admin-orders-client.ts`.

**Acceptance criteria:**

- [x] The URL round-trips `risk`; a bad value is ignored; clearing filters clears it.
- [ ] Selecting High shows only high-risk orders (dev check).

**Verification:** admin Vitest, typecheck, lint; browser check.
**Dependencies:** FC-6, FC-8
**Files:** `frontend/admin/src/components/orders/order-filter-panel.tsx`, `frontend/admin/src/lib/admin-orders-client.ts`, `frontend/admin/test/admin-orders-client.spec.ts`
**Scope:** S

### Task FC-11: "Courier check" settings card ✅ (2026-12-09)

**Description:** `components/customers/courier-check-settings.tsx` on the Fraud Checker page `/fraud-checker` (owner decision 2026-12-09; was `/customers/blocklist`): thresholds + minimum parcels form (owner edits, manager read-only), "SmartPOS key: configured / missing", quota left. Validate with `FraudCheckSettingsSchema`. Moves to Settings in 5.6c.

**Acceptance criteria:**

- [x] The owner saves valid values; invalid values show field errors; the manager sees values without a Save button.
- [x] After saving, list badges re-label on the next load (no new API calls).

**Verification:** admin Vitest, typecheck, lint; browser check at 1440 + 375 as owner and manager.
**Dependencies:** FC-7
**Files:** `frontend/admin/src/components/customers/courier-check-settings.tsx`, `frontend/admin/src/app/(dashboard)/fraud-checker/page.tsx`, `frontend/admin/src/lib/admin-fraud-check-client.ts`, `frontend/admin/test/fraud-check.spec.tsx`
**Scope:** M

## Checkpoint C: Complete

- [ ] Every Success Criterion in the spec checked on the dev stack; `pnpm ci:check` green.
- [x] Key added to the Vercel `ruvlora-api` env (owner, 2026-12-10).
- [ ] Spec `Status: implemented`; HANDOFF updated.

### Task FC-12 (added 2026-12-09): standalone Fraud Checker page

- [x] `POST /admin/fraud-check/lookup` (owner, manager; `FraudCheckLookupSchema` in shared `blocklist.ts` to avoid an import cycle): reuses an order check of the same phone from the last 24 h, else asks SmartPOS; nothing stored.
- [x] `/fraud-checker` page + "Fraud Checker" sidebar item (owner, manager), reusing `FraudCheckResult` from `fraud-check-card.tsx`.
