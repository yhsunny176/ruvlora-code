# Implementation Plan: Sales — Order Management, Invoice, Manual Order & Sales Pages

Source specs: [spec/SPEC-admin-pages.md](../spec/SPEC-admin-pages.md), [spec/SPEC-architecture.md](../spec/SPEC-architecture.md) (print CSS invoice, no PDF library)
Task list: [tasks/todo-orders.md](todo-orders.md) (tasks `O-1` … `O-16`)
Replaces: `tasks/todo.md` **5.3a–5.3h** and **5.7.3a–5.7.3b** (those sections now point here). Storefront tasks 5.7.2b–g stay where they are.

## Overview

Build the **Sales** section of the admin panel. Orders placed on the storefront show up in an **All Orders** table with these columns: order ID, customer name, email, phone, product, variant, quantity, total, discounts, shipping method, status, and actions (view, receipt). Admins can open an order, move it through the existing state machine (stock is restored on cancel/return, and every change is written to history), and print a **minimal branded invoice**. A **Manual Order** page lets an admin take phone, WhatsApp or Facebook orders through the same locked-stock transaction as checkout. The Sales menu also gets a few cheap, useful extra pages.

## What exists today (audit 2026-11-30)

| Area                             | State                                                                                                                                                                                                            |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /checkout/cod`             | Works: Turnstile, blocklist, `SELECT … FOR UPDATE`, net prices from `pricing.ts`, history + inventory log (`orders.repository.ts` `createAtomicOrder`).                                                          |
| `GET /admin/orders`              | Bare: `status` + `search`, raw `orders` rows, **no items, zone name, counts or Zod query parsing**.                                                                                                              |
| `GET /admin/orders/:id`          | Order + items + history. No zone name, admin names or phone history.                                                                                                                                             |
| `PATCH /admin/orders/:id/status` | Transition map in `orders.service.ts`, restock on cancel/return, history row. Invalid transition returns **400** (should be 409). No role limits.                                                                |
| DB                               | `orders` has no `source` or `created_by_admin_id`. `order_items` stores `volume_ml`/`sku`/net `unit_price` only: **no variant format label and no pre-discount price**, so the per-item discount can't be shown. |
| Admin UI                         | No orders pages or client. Sidebar Sales = Orders + Call Queue (Call Queue was dropped 2026-11-28).                                                                                                              |
| Logo                             | `frontend/admin/public/logo/ruvlora-logo-primary.svg`.                                                                                                                                                           |

## Architecture decisions

1. **One placement transaction, two callers.** Pull the core of `createAtomicOrder` out into `placeOrderInTx(tx, input, ctx)`. Checkout calls it with `source: 'web'` after the Turnstile and blocklist checks. Manual order calls it with the admin's source and `createdByAdminId` and skips Turnstile. Stock locking, net pricing, history and inventory logs then live in one place.
2. **Order state machine unchanged.** We reuse `pending → confirmed → shipped → delivered`, cancel and return. The only behaviour change is that an invalid transition returns **409 instead of 400**. Any further change means asking the owner first (CLAUDE.md).
3. **List shape: one row per order.** Product, variant and quantity show the first item plus a "+N more" chip that expands inline. Qty = total units. Discount = order discount + per-item discounts. Shipping method = delivery zone name. The list query aggregates items in SQL (`json_agg` / lateral) to avoid N+1 queries.
4. **Invoice is HTML + `@media print`, no PDF library** (SPEC-architecture). "Print / Save as PDF" uses the browser's print dialog. It lives in a `(print)` route group without the dashboard shell. A4 comes first; 80mm thermal is a separate small task.
5. **Tables follow the owner rule.** All Orders matches `ruvlora-design/admin-panel/all-products.jpg` and reuses the All Products pieces (stats cards, filter panel, table, bulk bar, `ui/modal`).
6. **No screenshots for the invoice or Manual Order.** CLAUDE.md says to ask before inventing a design. `O-9` produces an invoice mock for approval before `O-10` builds it. Manual Order reuses the product editor's form layout (cards, labels, inputs) and the checkout field order, so it adds no new visual language.
7. **Zod at every boundary.** New contracts go in `packages/shared/src/schemas/order-admin.ts`; rebuild shared after each edit.
8. **Shared helpers.** District → zone (`zoneSlugForDistrict`) and status → allowed next states live in `@ruvlora/shared`, so web, admin and API agree.

## Sales menu (decided)

| Item                        | Route                    | Type         | Why it helps sales                                                             | Task    |
| --------------------------- | ------------------------ | ------------ | ------------------------------------------------------------------------------ | ------- |
| **All Orders**              | `/orders`                | page         | Daily work queue                                                               | O-6     |
| **Manual Order**            | `/orders/new`            | page         | Phone/WhatsApp/Facebook orders are a large share of BD COD sales               | O-11/12 |
| **Pending Confirmation**    | `/orders?status=pending` | saved filter | Staff call these before dispatch; replaces the dropped Call Queue              | O-5     |
| **Returns & Cancellations** | `/orders/returns`        | page         | RTO is the main COD loss: reasons, rate and restocked units                    | O-13    |
| **Coupons**                 | `/sales/coupons`         | page         | Schema exists and checkout already accepts `couponCode`; no UI to create codes | O-14a/b |
| **Sales Report**            | `/sales/reports`         | page         | Revenue by day/product/brand/zone, average order value, RTO rate, CSV export   | O-15a/b |
| Abandoned Carts             | `/orders/carts`          | later        | Needs a new table, storefront sync and a privacy rule; stays as todo.md 5.7.3c | —       |
| Wishlist                    | —                        | later        | The storefront has no wishlist yet; stays as todo.md 5.7.3d                    | —       |

Customers and Fraud Blocklist stay top-level as they are now.

## Phases

1. **Backend foundation (O-1…O-4):** contracts, list/detail/transition API, snapshot migration.
2. **All Orders + detail (O-5…O-8):** sidebar, table, detail page with status dialog, responsive pass.
3. **Invoice (O-9…O-10b):** approved minimal design, A4 print, bulk + thermal.
4. **Manual Order (O-11…O-12r).**
5. **More Sales pages (O-13…O-15b).**
6. **E2E + docs (O-16).**

Checkpoints come after each phase (see todo).

## Risks and mitigations

| Risk                                                       | Impact | Mitigation                                                                                                                                             |
| ---------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Refactoring `createAtomicOrder` breaks storefront checkout | High   | Lock behaviour with the existing `checkout.service.spec.ts` + new repository spec **before** extracting (TDD). Do it in O-11 alone, not mixed with UI. |
| List query slow / N+1 as orders grow                       | Med    | One SQL query with an aggregated items JSON; indexes on `(status, created_at)` already exist; add a trigram index on phone/name only if needed.        |
| Per-item discount unknown for old orders                   | Low    | `original_unit_price` is nullable; old rows show only the order-level discount.                                                                        |
| Invoice prints badly (clipping, 2 pages)                   | Med    | Fixed A4 width in mm, `break-inside: avoid` on rows, verify in Edge print preview, test 1 and 15 items.                                                |
| Manual order abused for discounts                          | Med    | Every discount/charge override is recorded with the admin id + history note; permissions come with the later Roles & Permissions page.                 |
| Admin naming leaks the service-role key                    | High   | Admin names come from our `admin_users`/auth tables through the API, never from the frontend.                                                          |

## Owner decisions (2026-11-30)

1. **Migration O-4 approved:** `orders.source`, `orders.created_by_admin_id`, `order_items.variant_label`, `order_items.original_unit_price`.
2. **One row per order** in All Orders: first item + "+N more" chip.
3. **Manual orders start as `confirmed`** (history row "Created manually by X"); `pending` stays selectable.
4. **No new role limits in this work.** Every signed-in admin can do every order action (status changes, discounts, coupons, reports). The owner will build a separate **Roles & Permissions** page later to manage roles and permissions; existing `@Roles` guards are left as they are.
5. **Blocklisted phone on a manual order:** refused, unless the **owner** overrides with a required reason (logged in history).
6. **Invoice store details:** company name **Ruvlora** and email **ruvlora.official@gmail.com** only. Nothing else (no address, hotline, BIN) until it exists. Set via admin env `NEXT_PUBLIC_STORE_NAME` / `NEXT_PUBLIC_STORE_EMAIL`, dummy values in `.env.example`.
7. **Still open:** invoice design approval at O-9 (mock shown before building).

## Owner decisions (2026-12-01): edit and delete

Approved migration `orders.deleted_at` + `orders.deleted_by_admin_id` (soft delete / trash). Edit: details anytime, items/discount/delivery only Pending/Confirmed. Trashing an active order cancels + restocks; restore = Cancelled. No automatic trash emptying. Tasks O-E1…O-E5 in the todo.

## Backlog added

- **Roles & Permissions page** (owner request): manage roles and per-feature permissions. Not scheduled; when it lands, add permission checks to the Sales endpoints built here.
