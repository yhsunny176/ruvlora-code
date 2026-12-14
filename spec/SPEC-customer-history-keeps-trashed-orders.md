# Spec Delta: Customer order history keeps admin-trashed orders

Status: implemented

## Objective

When staff "Delete" an order in admin, the customer who placed it must still see it in
storefront My Orders (as Cancelled if it was still active). Admin trash is staff
housekeeping, not something the customer should notice as a vanished order.

## Current Behavior

- Admin "Delete" = `OrdersRepository.trashOrders`: an active order (pending/confirmed/shipped)
  is cancelled + restocked (logged in `order_status_history`), then `orders.deleted_at` is set.
- Every storefront read filters `isNull(orders.deletedAt)`, so the order disappears for the customer:
  - `CustomerOrdersService.list` and `.detail` (`customer-orders.service.ts`)
  - `OrdersRepository.findOrderStatus` (live tracker on order-success + My Orders detail)
- "Delete permanently" / "Empty trash" hard-delete the row; items and status history cascade.

## New Behavior

1. `GET /account/orders`, `GET /account/orders/:orderNumber` and `POST /checkout/track` ignore
   `deleted_at`. A trashed order shows with its stored status (Cancelled for trashed active
   orders; Delivered/Returned stay as they were).
2. Customer self-cancel (`cancelOrderPlacedBy`) keeps its `isNull(deletedAt)` guard. Trashed orders
   are never pending, so nothing changes for the customer: the Cancel button is not shown.
3. The customer never sees the word "trash" or any admin-only field. No API shape change.
4. Permanently deleted orders are gone for everyone (see Open Question 1).

No DB schema change, no migration, no shared Zod change, no web change.

## Success Criteria

- Unit tests (Jest, `backend/api`): customer list, detail and track return a trashed order;
  list/detail still return 404/omit another profile's order; cancel on a trashed order is still 404.
- Admin trash, restore, permanent delete and order list views behave exactly as today.
- Dashboard, sales report and customer-search counts (which exclude trashed orders) unchanged.
- Live check on dev DB: place order signed in, trash it in admin -> My Orders shows it as Cancelled,
  tracker shows Cancelled and stops polling.

## Boundaries (deltas only)

- Ask first: any change to permanent-delete behavior or a schema change (e.g. tombstone rows).
- Never: expose `deleted_at`, `deleted_by_admin_id` or trash notes to the storefront.

## Out of Scope (Deferred)

- Keeping a customer-visible record after **permanent** delete (needs tombstone/soft-only delete; schema change).
- Showing a reason like "Cancelled by store" on the customer side.

## Decisions

- Owner (2026-12-10): admin delete is admin-side only; the customer keeps seeing the order.
  Permanent delete is for test/spam orders whose data is not needed, so it stays a real delete.
