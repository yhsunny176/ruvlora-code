# PR-11 coverage report (API critical paths)

Baseline 2026-12-16, before PR-11 tests. Command: `pnpm exec jest --coverage` in `backend/api` with `--collectCoverageFrom` limited to the modules below.

| File                                   | Lines % | Branches % | Uncovered branches |
| -------------------------------------- | ------- | ---------- | ------------------ |
| `auth/admin-auth.service.ts`           | 69.35   | 56.62      | 108                |
| `auth/customer-auth.service.ts`        | 60      | 47.97      | 103                |
| `orders/orders.repository.ts`          | 90.58   | 79.43      | 73                 |
| `auth/auth-security.service.ts`        | 76.81   | 61.94      | 51                 |
| `auth/password-recovery.service.ts`    | 75.32   | 64.06      | 23                 |
| `inventory/inventory.service.ts`       | 89.06   | 55.1       | 22                 |
| `coupons/coupons.service.ts`           | 97.56   | 73.13      | 18                 |
| `orders/orders-admin.mappers.ts`       | 100     | 87.5       | 11                 |
| `orders/anti-fraud.service.ts`         | 89.79   | 76.31      | 9                  |
| `orders/orders-admin.controller.ts`    | 75.47   | 50         | 7                  |
| `orders/orders.service.ts`             | 73.21   | 76.66      | 7                  |
| `settings/delivery-zones.service.ts`   | 85.71   | 72.72      | 6                  |
| `orders/customer-orders.service.ts`    | 95.74   | 83.33      | 5                  |
| `orders/checkout.controller.ts`        | 97.56   | 84.61      | 4                  |
| `orders/checkout.service.ts`           | 100     | 83.33      | 4                  |
| `orders/customer-orders.controller.ts` | 78.57   | 80         | 2                  |
| **Total**                              | 79.98   | 67.59      | 453                |

## Order of work

1. Stock: `inventory/inventory.service.ts`
2. Orders + status history: `orders/orders.repository.ts`, `orders/orders.service.ts`, `orders/orders-admin.controller.ts`
3. Checkout, guest-order ownership: `orders/checkout.*`, `orders/customer-orders.*`, `orders/anti-fraud.service.ts`
4. Coupons + delivery fees: `coupons/coupons.service.ts`, `settings/delivery-zones.service.ts`
5. Auth lockout/reset: `auth/auth-security.service.ts`, `auth/password-recovery.service.ts`, `auth/customer-auth.service.ts`, `auth/admin-auth.service.ts`

Each slice: list the uncovered branches, test the ones a user or the data can reach (silent ones included), TDD-fix any bug found, update the numbers here.

## Progress

| Slice      | File                                        | Branches before → after     | Bugs found                                                                                                                                                                                                                                                                   |
| ---------- | ------------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Stock    | `inventory/inventory.service.ts`            | 55.1 → 97.95                | none (stock-tab and search SQL rendered with `PgDialect` and checked; mutation `<= 0` → `< 0` caught)                                                                                                                                                                        |
| 2 Orders   | `orders/orders.repository.ts`               | 79.43 → 89.29               | none (checkout stock-sum check mutated `needed` → `item.quantity` and caught)                                                                                                                                                                                                |
| 2 Orders   | `orders/orders.service.ts`                  | 76.66 → 90                  | none                                                                                                                                                                                                                                                                         |
| 2 Orders   | `orders/orders-admin.controller.ts`         | 50 → 92.85                  | none                                                                                                                                                                                                                                                                         |
| 3 Checkout | `orders/anti-fraud.service.ts`              | 76.31 → 97.36               | none (empty phone+IP skip removed as a mutation and caught)                                                                                                                                                                                                                  |
| 3 Checkout | `orders/customer-orders.service.ts`         | 83.33 → 96.66               | none (`reason \|\| undefined` mutated and caught)                                                                                                                                                                                                                            |
| 3 Checkout | `orders/customer-orders.controller.ts`      | 80 → 80 (lines 78.57 → 100) | none (list/detail routes: no-store, session account, locked account reads nothing)                                                                                                                                                                                           |
| 3 Checkout | `orders/checkout.*`                         | unchanged (84.61 / 83.33)   | none                                                                                                                                                                                                                                                                         |
| 4 Coupons  | `coupons/coupons.service.ts`                | 73.13 → 95.52               | none (usage limit `<` → `<=` mutated and caught)                                                                                                                                                                                                                             |
| 4 Coupons  | `settings/delivery-zones.service.ts`        | 72.72 → 100                 | none                                                                                                                                                                                                                                                                         |
| 4 Coupons  | shared `coupon-rules.ts` (no coverage tool) | +2 tests                    | none (`validUntil` `>` → `>=` and cap-on-fixed mutated and caught)                                                                                                                                                                                                           |
| 5a Auth    | `auth/auth-security.service.ts`             | 61.94 → 97.76               | none (9 mutations caught: window `>=`, lock-outlives-window, lock end `>`, 16-char token floor, IP-only lookup, `ceil` retry-after, customer `lockedUntil`, reset on a vanished account, active-admin filter)                                                                |
| 5a Auth    | `auth/password-recovery.service.ts`         | 64.06 → 93.75               | none                                                                                                                                                                                                                                                                         |
| 5b Auth    | `auth/customer-auth.service.ts`             | 47.97 → 92.92               | none (3 mutations caught: `lockedUntil` on login, revoked-token family revoke on refresh, phone owner check on profile update)                                                                                                                                               |
| 5c Auth    | `auth/admin-auth.service.ts`                | 56.62 → 97.59               | none (7 mutations caught: 5th MFA failure `>=`, enrolment required while two-factor on, role allowlist, `getCurrentAdmin` expiry `<=`, bootstrap email match + password required, enable remember-me fallback; 1 equivalent mutation: empty pending secret is already falsy) |

Slice 2 leftovers (38 repository branches), not tested on purpose: unreachable guards (`INSERT … RETURNING` with no row, missing customer after upsert, variant gone while `order_items.variant_id` is `ON DELETE RESTRICT`), read-side `?? null` fallbacks (no image, no zone join, null discount), Nest DI metadata branches.

Slice 3 leftovers: only Nest DI constructor metadata branches (`typeof X === 'undefined' ? Object : X` emitted by `emitDecoratorMetadata`) in all five files; `checkout.controller.ts` line 78 (`trackOrder`) is a one-line passthrough to the tested `CheckoutService.trackOrder`.

Slice 4 leftovers (`coupons.service.ts` lines 133, 142, 177): unreachable guards (`INSERT … RETURNING` with no row, Zod failure with no issue, `count()` with no row).

Slice 5a leftovers: `auth-security.service.ts` line 193 (identifier bucket lookup with no row: `?? null`), 203 (`ipAddress ?? '0.0.0.0'`, unreachable: the IP is always passed when there is no identifier), 376 (default `byteLength`, every caller passes 32); `password-recovery.service.ts` 158-161 Nest DI metadata.

Slice 5b leftovers (`customer-auth.service.ts`): line 484 (register without a phone; the register flow itself is covered end to end in `customer-auth.spec.ts`), Nest DI metadata.

Slice 5c leftovers (`admin-auth.service.ts`): lines 531-533 Nest DI metadata, 852 (`metadataJson ?? {}` on first enrolment with no challenge metadata), 1297 (`sessionId ?? null` on disable). PR-11 is complete.
