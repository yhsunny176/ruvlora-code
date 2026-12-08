# Implementation Plan: Courier Fraud Check

Source spec: [spec/SPEC-courier-fraud-check.md](../spec/SPEC-courier-fraud-check.md) (approved 2026-12-08). Tasks: [tasks/todo-fraud-check.md](todo-fraud-check.md).

## Overview

Every new order (storefront or manual) gets an automatic courier delivery-history check on the customer's phone through the free SmartPOS Fraud Checker API. The result is stored per order and shown to staff as a risk badge (list), a "Courier history" card (detail) and a risk filter. The check is flag-only: it never blocks, delays or changes an order. The owner sets the thresholds.

## Architecture Decisions

- **One table, one row per order** (`order_fraud_checks`, migration 0016). The 24 h phone reuse reads the same table, so no separate cache.
- **Risk is computed on read** from the stored counts + `site_settings.fraud_check`, so changing thresholds re-labels everything with no API calls. The `risk` list filter is built in SQL from the current thresholds.
- **Provider interface** (`FraudCheckProvider`) with one implementation (SmartPOS). Providers return a typed result or a typed failure and never throw. The API key never appears in errors or logs.
- **Background run:** `waitUntil` (`@vercel/functions`, owner-approved) after the order commits; on the Docker runtime it is an unawaited promise. A catch-up re-queue on admin list/detail reads (max 5 per request) covers killed functions and outages.
- **Order creation is never coupled:** scheduling is wrapped so any error is logged and swallowed. Tests prove orders are created when the checker throws.
- **Endpoints:** `POST /admin/orders/:id/fraud-check` (re-check, all roles, 60 s per-order limit), `GET|PUT /admin/fraud-check/settings` (GET owner+manager, PUT owner). The generic `PUT /settings/admin/:key` refuses `fraud_check`.
- **UI** reuses the All Products / orders table look; badges use colour + text.

## Dependency Graph

```
FC-1 shared contracts ──┬── FC-2 table + migration ──┐
                        └── FC-3 SmartPOS provider ──┴── FC-4 service (+waitUntil) ── FC-5 hook into order create
                                                                                         │
                         FC-6 list/detail API (+risk filter, catch-up) ◄─────────────────┘
                         FC-7 re-check + settings endpoints
                                   │
           FC-8 badge in list ── FC-9 detail card ── FC-10 risk filter ── FC-11 settings card
```

## Task List

### Phase 1: Foundation

- [ ] FC-1: Shared fraud-check contracts and `riskLevel`
- [ ] FC-2: `order_fraud_checks` table + migration 0016 (dev DB)
- [ ] FC-3: SmartPOS provider (mapping, timeout, errors, quota)

### Checkpoint A: Foundation

- [ ] Shared + API tests green; migration applied on dev; one live `GET /quota` call with the owner's key records the real free quota in HANDOFF

### Phase 2: Automatic check

- [ ] FC-4: `FraudCheckService` (run, reuse, retry bookkeeping, schedule via `waitUntil`)
- [ ] FC-5: Schedule after storefront checkout and manual order

### Checkpoint B: Automatic check

- [ ] Live on dev: a storefront order and a manual order (test number) each get a `done` row within 60 s; checkout response time unchanged

### Phase 3: Show it to staff

- [ ] FC-6: Order list/detail API returns `fraudCheck` + `risk` filter + catch-up re-queue
- [ ] FC-7: Re-check endpoint + owner settings endpoints (+ reserve the key)
- [ ] FC-8: Risk badge in the orders table and cards
- [ ] FC-9: "Courier history" card + "Check again" on the order detail
- [ ] FC-10: Risk filter in the order filters
- [ ] FC-11: "Courier check" settings card on the Fraud Blocklist page

### Checkpoint C: Complete

- [ ] Every Success Criterion in the spec checked; `pnpm ci:check` green; browser check at 1440 + 375; spec Status -> implemented; HANDOFF updated

## Risks and Mitigations

| Risk                                                                    | Impact | Mitigation                                                                                                                                              |
| ----------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SmartPOS response differs from the docs sample                          | Med    | FC-3 parses with `safeParse` and treats an unknown shape as `failed`; Checkpoint A makes one live call to `/quota` and FC-4/Checkpoint B one real check |
| Free quota smaller than order volume                                    | Med    | 24 h reuse; no automatic checks for old orders; quota shown on the settings card; `failed · Quota used up` instead of errors                            |
| `waitUntil` work killed or slow on Vercel                               | Med    | Catch-up re-queue on admin reads; 8 s timeout per call                                                                                                  |
| Checker error breaks checkout                                           | High   | Scheduling wrapped in try/catch; FC-5 tests prove the order is created when it throws                                                                   |
| Managers bypass owner-only thresholds via the generic settings endpoint | Low    | FC-7 makes `PUT /settings/admin/:key` refuse `fraud_check`                                                                                              |
| API key leak                                                            | High   | Backend env only; error text sanitized; a test asserts the key never appears in `last_error`                                                            |

## Open Questions

None. The owner has a SmartPOS account (key goes in `backend/api/.env` and the Vercel `ruvlora-api` env); domain lock stays off until a domain is bought.
