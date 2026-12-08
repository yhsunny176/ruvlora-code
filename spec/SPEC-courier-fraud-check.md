# Spec: Courier Fraud Check — V1

Status: approved (2026-12-08). Module: `order-cod-pipeline` (see `spec/capability-map.md`). Extends `SPEC-architecture.md` §7.2 (anti-fraud controls).

## Objective

COD returns cost Ruvlora the courier fee on every refused parcel (৳70–120 each way). Before staff call a customer to confirm, they should see that customer's **delivery record across Bangladeshi couriers** (how many parcels they received vs. returned) and a clear risk level.

- **Users:** admin staff (owner, manager, staff) confirming pending orders.
- **What happens:** every new order, from the storefront or a manual order, gets an automatic courier check on the customer's phone. The result shows as a badge in the order list and a panel on the order detail.
- **Flag only:** the check never blocks, cancels or delays an order. Staff decide. The existing blocklist stays the only thing that rejects orders.
- **Success looks like:** a staff member opening Pending Confirmation sees "High risk · 3/10 delivered" on a risky order before calling, with no extra clicks.

### User stories

1. As staff, when a storefront order arrives, I see its risk badge in the order list within a minute without doing anything.
2. As staff, on the order detail I see the success rate, per-courier delivered/returned counts, fraud-report count, when it was checked and which service answered.
3. As staff, when a check failed or is too old, I press "Check again" on the order detail.
4. As staff creating a manual order, the order gets checked the same way once saved.
5. As the owner, I set the risk thresholds and the minimum parcel history (defaults 80% / 50% / 3 parcels).
6. As owner or manager, I can filter the order list to "High risk" orders.

## Research: which API (done 2026-12-08)

| Option                                                                                                                       | Cost / limits                                                                                                                                                | Coverage                                                                                                                                                                                                                                                                        | Terms fit                                                                                                                        | Verdict                             |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **SmartPOS "Free Fraud Checker"** `POST https://fraudchecker.smartposbd.com/api/v1/fraud-check`, header `X-API-KEY`          | Free. 60 req/min. Free plan: **20 checks/day**, resets 23:59 Asia/Dhaka (live `GET /api/v1/quota`, 2026-12-08: `merchant_daily`, total 20); paid plans exist | Steadfast, Pathao, RedX, CarryBee, Paperfly + community fraud reports                                                                                                                                                                                                           | T&C §3: one API key per merchant "for integrating … with their online checkout, ERP, or POS". Bans bulk scraping and resale only | **Primary**                         |
| **Steadfast official** `GET https://portal.packzy.com/api/v1/fraud_check/score/{phone}`, headers `Api-Key` + `Secret-Key`    | Free with a Steadfast merchant account; rate-limited per merchant                                                                                            | Steadfast's own network only: `delivery_ratio`, `cancellation_ratio`, `volume_band`, `total_reports`. `score` is always null (scoring disabled); null ratios mean "no finished parcels", not "clean". The old `/fraud_check/{phone}` returns 0s since 27 Sep 2026: don't use it | Official courier API                                                                                                             | Deferred (no Steadfast account yet) |
| BDCourier `POST https://api.bdcourier.com/courier-check`                                                                     | Free about 50/day; paid ৳199–4,999/month                                                                                                                     | 7 couriers                                                                                                                                                                                                                                                                      | ToS §4.5 bans "Automated Script ব্যবহার"; §7 bans storing results in a permanent database                                         | Rejected                            |
| FraudBD `POST https://fraudbd.com/api/check-courier-info`                                                                    | No free production tier stated ("No active plan found")                                                                                                      | 4 couriers                                                                                                                                                                                                                                                                      | —                                                                                                                                | Rejected (not free)                 |
| Logging into courier merchant panels (Pathao `merchant.pathao.com/api/v1/user/success`, RedX `customer-success-return-rate`) | Free                                                                                                                                                         | Per courier                                                                                                                                                                                                                                                                     | Undocumented private endpoints, needs panel passwords, breaks without notice                                                     | Rejected                            |

Risks we accept: SmartPOS is a small third party with no SLA. Mitigations: a provider interface (a second provider can be added later), the 24 h reuse, timeouts, "Check failed · retry" state, never blocking orders.

Sources: SmartPOS API docs and T&C (`fraudchecker.smartposbd.com/api-docs`, `/terms`), BDCourier `/api-docs`, `/pricing`, `/terms-of-service`, FraudBD `/api-documentation`, Steadfast SDK notes (github.com/Sifat07/steadfast-merchant-sdk, github.com/ashique19/Sun2/pull/320).

## Behaviour

### When a check runs

- **Storefront order:** after the order transaction commits, `CheckoutService` schedules the check with `waitUntil` from `@vercel/functions` (new dependency, approved by the owner on 2026-12-08). The checkout response is not delayed. On the Docker/VPS runtime, where `waitUntil` is a no-op, it runs as an unawaited promise in the long-lived process.
- **Manual order:** same, after `createManualOrder` commits.
- **Catch-up:** when an admin loads the order list or an order detail, any visible order whose check is `pending` for more than 2 minutes, or `failed` with fewer than 3 attempts, is re-queued (max 5 per request). This covers a killed function or a provider outage.
- **Manual:** "Check again" on the order detail (any admin role). Rate limit: once per order per 60 s.
- **Quota:** the free plan allows 20 checks a day. A check that failed with "Quota used up" is not retried automatically until after the next reset (23:59 Asia/Dhaka); "Check again" still works.
- **Reuse:** if the same phone (any spelling, via `bdPhoneSpellings`) has a `done` check from the last **24 h**, copy it instead of calling the API (saves quota; repeat orders are common).
- Orders in Trash and orders from blocked numbers are not checked automatically.

### Provider

V1 has one provider, SmartPOS, behind a `FraudCheckProvider` interface so another (e.g. Steadfast) can be added later without touching orders or the UI.

1. SmartPOS (if `FRAUD_CHECK_SMARTPOS_API_KEY` is set). Timeout 8 s.
2. On error, timeout, 429 or quota 0, the check is `failed` with a short reason ("SmartPOS timed out", "Quota used up") and is retried by the catch-up rule.
3. With no key configured, checks are `disabled`: no badge, and the detail panel says "Courier check is off: add an API key".

The provider maps its response to one normalized result:

```ts
interface CourierCheckResult {
  provider: 'smartpos'; // union grows when a provider is added
  totalParcels: number;
  delivered: number;
  returned: number;
  successRate: number | null; // null when totalParcels = 0
  reports: number; // fraud reports from other merchants
  couriers: Array<{ name: string; total: number; delivered: number; returned: number }>;
}
```

### Risk level (our rule, not the provider's)

Computed in shared code from the normalized result and the owner's settings:

| Level    | Rule (defaults)                                      |
| -------- | ---------------------------------------------------- |
| `new`    | `totalParcels < minParcels` (3) and no reports       |
| `high`   | `successRate < highBelow` (50%) **or** `reports ≥ 1` |
| `medium` | `successRate < safeFrom` (80%)                       |
| `safe`   | otherwise                                            |

Settings live in `site_settings` under key `fraud_check`: `{ safeFrom: 80, highBelow: 50, minParcels: 3 }`, validated with Zod (`0 < highBelow < safeFrom ≤ 100`, `minParcels` 0–20). Changing the settings re-labels stored results on read; there are no new API calls.

### Data (DB schema change, approved with this spec)

New table `order_fraud_checks` (one row per order):

| Column                                              | Notes                                                                   |
| --------------------------------------------------- | ----------------------------------------------------------------------- |
| `order_id`                                          | PK, FK `orders.id` on delete cascade                                    |
| `phone`                                             | `01…` form, indexed (used for the 24 h reuse)                           |
| `status`                                            | `pending` \| `done` \| `failed` \| `disabled`                           |
| `provider`                                          | `smartpos` \| null (varchar, so later providers need no migration)      |
| `total_parcels`, `delivered`, `returned`, `reports` | int                                                                     |
| `success_rate`                                      | numeric(5,2), nullable                                                  |
| `couriers`                                          | jsonb (normalized rows above; no raw provider payload)                  |
| `attempts`, `last_error`                            | retry bookkeeping; error text max 200 chars, never contains the API key |
| `checked_at`, `created_at`, `updated_at`            | timestamptz                                                             |

Migration `0016_order_fraud_checks`: the table only, with no backfill. Old orders show "Not checked" plus a "Check now" button; checking them is manual only, so there are no bulk scans.

### API

- Internal `FraudCheckService` (`backend/api/src/modules/fraud-check/`): `scheduleForOrder(orderId)`, `runCheck(orderId)`, provider `smartpos.provider.ts` (implements `FraudCheckProvider`), over a `fetch` wrapper with a timeout.
- `AdminOrderListItem` and `AdminOrderDetail` gain `fraudCheck: { status, risk, successRate, delivered, returned, totalParcels, reports, provider, checkedAt, couriers? } | null` (`couriers` only on detail).
- `GET /admin/orders?risk=high|medium|safe|new|unchecked`.
- `POST /admin/orders/:id/fraud-check` re-runs the check (all roles; returns the new result).
- `GET|PUT /admin/fraud-check/settings` reads/writes thresholds (GET: owner and manager; PUT: owner only; audit-logged). The generic `PUT /settings/admin/:key` (owner and manager) must refuse the `fraud_check` key so managers cannot bypass this. The response also includes `configured: { smartpos: boolean }` and the SmartPOS quota when available.
- Env (documented in `backend/api/.env.example` with dummy values): `FRAUD_CHECK_SMARTPOS_API_KEY`, optional `FRAUD_CHECK_SMARTPOS_DOMAIN`. Backend only, never sent to a frontend.

### Admin UI

- **Order list** (table + cards, All Products look): a risk badge next to the customer, using colour + text (`Safe 96%`, `Medium 64%`, `High 30%`, `New`, `Checking…`, `Check failed`). Add a "Risk" filter to the existing filter controls.
- **Order detail:** a "Courier history" card in the existing fraud panel: big success rate, delivered/returned/total, reports, a per-courier table, "Checked 5 min ago via SmartPOS", and "Check again".
- **Manual order form:** no change. The check runs after save, and the detail page shows it.
- **Settings:** until the Settings page (5.6c) exists, a "Courier check" card on `/customers/blocklist` (owner edits; manager views): thresholds, minimum parcels, whether the key is configured, quota left. It moves to Settings in 5.6c.
- **Dashboard:** no change in V1.

## Tech Stack

Existing: NestJS 12 + Fastify, Drizzle + Postgres (Supabase), Zod in `@ruvlora/shared`, Next 16 admin with TanStack Query. **New dependency:** `@vercel/functions` (for `waitUntil`) in `backend/api` only.

## Commands

```
pnpm --filter @ruvlora/shared build                        # after editing shared schemas
cd backend/api && pnpm db:generate && pnpm db:migrate        # migration 0016 on the dev DB
cd backend/api && pnpm test                                  # Jest (providers, service, risk)
cd frontend/admin && pnpm exec vitest run                    # admin client + badge/panel
pnpm typecheck && pnpm lint                                  # touched packages
pnpm ci:check                                                # full gate before the last slice
```

## Project Structure

```
packages/shared/src/schemas/fraud-check.ts        → result, risk levels, settings schema, riskLevel()
backend/api/src/database/schema/orders.ts         → orderFraudChecks table
backend/api/src/database/migrations/0016_*.sql
backend/api/src/modules/fraud-check/              → module, service, providers, settings controller
backend/api/src/modules/orders/                   → schedule after create; list/detail join; risk filter
backend/api/test/fraud-check*.spec.ts             → provider mapping, reuse, retry, never-throws
frontend/admin/src/lib/admin-fraud-check-client.ts
frontend/admin/src/components/orders/fraud-check-badge.tsx, fraud-check-card.tsx
frontend/admin/src/components/customers/courier-check-settings.tsx
frontend/admin/test/fraud-check.spec.tsx
```

## Code Style

Same as the codebase: Zod at every boundary, provider responses parsed with `safeParse` (unknown shape means `failed`, never a crash), and small pure functions in shared code with unit tests.

```ts
export function riskLevel(r: CourierCheckSummary, s: FraudCheckSettings): FraudRisk {
  if (r.reports > 0) return 'high';
  if (r.totalParcels < s.minParcels || r.successRate === null) return 'new';
  if (r.successRate < s.highBelow) return 'high';
  return r.successRate < s.safeFrom ? 'medium' : 'safe';
}
```

## Testing Strategy

- **Shared (Vitest):** `riskLevel` table tests (boundaries 49.99/50/79.99/80, reports override, new customer), settings schema.
- **API (Jest), `fetch` mocked:** SmartPOS mapping from the documented sample (incl. a courier with 0 parcels and missing fields); 500, 429, quota 0 and timeout → `failed` with a reason; 24 h reuse across `01…`/`+880…`; the order is created even when the check throws (checkout and manual); the API key never appears in `last_error` or logs; retry cap of 3; role checks on the endpoints.
- **Admin (Vitest):** badge label/tone per state, card rendering, settings form validation, list URL `risk` param.
- **Manual:** with a real SmartPOS key on the dev DB, place one storefront order and one manual order using a test number. Confirm the badge appears within a minute and that "Check again" works. Then clean up.

## Boundaries

- **Always:** keep orders flowing when the checker fails (catch everything, log without the phone's last 4 digits or the key); check only real new orders, one call per order at most (plus manual re-checks); show the provider and check time; colour + text on badges.
- **Ask first:** any auto-block or auto-cancel based on risk; showing risk to the customer; adding another provider; bulk-checking old orders or customers; storing raw provider payloads.
- **Never:** send API keys to a frontend or commit them; scrape courier merchant panels; call the old Steadfast `/fraud_check/{phone}`; let a check failure change order status.

## Success Criteria

1. A storefront order and a manual order each get a `done` check within 60 s on the dev stack with a SmartPOS key set, with no added checkout latency (p95 unchanged ±100 ms).
2. With SmartPOS forced to fail it shows `failed` (and retries up to 3 times); with no key it shows `disabled`. In both cases the order is still created and listed.
3. The order list shows the risk badge (table + mobile cards) and filters by `risk=high`. The detail shows the courier card and "Check again" works.
4. Two orders from the same phone within 24 h make one external call.
5. The owner can change the thresholds; badges re-label without new API calls; a manager cannot save.
6. Typecheck, lint, Jest and Vitest pass for shared, api and admin; migration 0016 is applied to the dev DB.

## Out of Scope (Deferred)

- Auto-block or auto-cancel on high risk: owner chose flag-only.
- Checking at checkout before the order exists (e.g. to ask for an advance delivery fee): changes the COD flow.
- Showing the risk in the dashboard or adding a "risky orders" card: wait for staff feedback.
- Reporting fraud back to the SmartPOS community database: legal/fairness review needed.
- Bulk check of existing customers: BDCourier-style terms forbid it and it would burn the quota.
- Steadfast official score API (`GET portal.packzy.com/api/v1/fraud_check/score/{phone}`) as a second provider: owner has no Steadfast merchant account for now (2026-12-08). Add it behind `FraudCheckProvider` if that changes.
- Pathao/RedX official merchant APIs: neither publishes a public fraud endpoint.

## Resolved Questions (2026-12-08)

1. **SmartPOS account:** the owner has registered; the key works and the free plan is **20 checks per day** (checked live 2026-12-08). Automatic retries after a "Quota used up" failure wait for the next reset instead of spending attempts. The owner adds the key as `FRAUD_CHECK_SMARTPOS_API_KEY` in `backend/api/.env` (and in the Vercel project `ruvlora-api` env). The real free quota is read from `GET /api/v1/quota` once the key is in place.
2. **Domain lock:** there is no custom domain yet (the site runs on Vercel), so domain lock stays **off** and no `X-Domain` header is sent. When a domain is bought, turn on the lock in the SmartPOS dashboard and set the optional `FRAUD_CHECK_SMARTPOS_DOMAIN`, which the provider sends as `X-Domain` when set.
