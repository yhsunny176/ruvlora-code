# ADR-004: One placement transaction for checkout and manual orders

- **Status:** Accepted (2026-12-01)
- **Plan:** [tasks/plan-orders.md](../../tasks/plan-orders.md) (decision 1), tasks O-11 and O-14a

## Context

Orders come from two places: the storefront COD checkout and the admin **Manual Order** page
(`/orders/new`), where staff take phone, WhatsApp and Facebook orders. Both reserve stock, price items,
apply a delivery charge and create a customer. Two separate code paths would drift: a fix to stock
locking, net pricing or the zone check in one would be missed in the other, and the oversell guarantee
(`SELECT ... FOR UPDATE` on variants) would have to be proven twice.

## Decision

1. **One private method places every order.** `OrdersRepository.placeOrderInTx(tx, input, options)`
   (`backend/api/src/modules/orders/orders.repository.ts`) runs inside the caller's transaction and:
   locks the variant rows `FOR UPDATE`; prices each item from the database with the shared
   `computeNetVariantPrice` (client prices are never trusted); checks stock; checks the zone is active
   and matches the district (`assertZoneMatchesDistrict`); applies the coupon or manual discount;
   upserts the customer by phone; inserts the order and its items; decrements stock and writes one
   `order_reserved` inventory log per item.
2. **Two thin callers decide what differs.**
   - `createAtomicOrder` (checkout): `source: 'web'`, starts `pending`, records IP, user agent and
     `turnstileVerified: true`. `CheckoutService` verifies Turnstile and the phone/IP blocklist before
     the transaction.
   - `createManualOrder` (admin): `source` is the channel the admin picked, `createdByAdminId` is set,
     starts `confirmed` by default (`pending` selectable), no Turnstile. It may pass a manual discount
     (replaces any coupon) and a delivery-charge override. `OrdersService` refuses a blocklisted phone
     unless the **owner** gives an override reason.
3. **Coupons are applied inside the same transaction.** `applyCouponInTx` locks the coupon row
   `FOR UPDATE` and increments usage with a guard, so concurrent orders cannot exceed the usage limit
   (verified live: 8 concurrent applies on a limit-3 coupon gave exactly 3). An invalid coupon fails the
   order with a 400 instead of being ignored.
4. **History is written where an admin acted.** A manual order gets an `order_status_history` row with
   the admin, the starting status and the note ("Created manually (Phone order)", plus any blocklist
   override reason). Later status changes, edits, cancellations and returns go through
   `transitionOrderStatusAtomic` and the edit methods, which lock the order row and log history too.

## Consequences

- Stock, pricing, zone and coupon rules change in one place and apply to both channels.
- Manual-order-only options (`manualDiscount`, `deliveryChargeOverride`, `historyNote`) live in
  `PlaceOrderOptions`; checkout never sets them, so a storefront request cannot reach them.
- Checks that need no lock (Turnstile, blocklist, owner override) stay outside the transaction in the
  services, which keeps lock time short.
- A web order has no history row until its first status change; its creation is visible from the order
  itself (`source`, `created_at`).
- Any new order source (for example a future marketplace import) should add a caller of
  `placeOrderInTx`, not a new insert path.
