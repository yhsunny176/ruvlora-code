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

| Slice   | File                             | Branches before → after | Bugs found                                                                                            |
| ------- | -------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------- |
| 1 Stock | `inventory/inventory.service.ts` | 55.1 → 97.95            | none (stock-tab and search SQL rendered with `PgDialect` and checked; mutation `<= 0` → `< 0` caught) |
