# Meta Pixel + CAPI — Phase 4 Handoff (Purchase)

Date: 2026-12-15 · on `dev`. Owner decisions: Purchase counts **at order placement**, value = **grand total incl. delivery**.

## 1. What shipped

- **Server CAPI Purchase (NestJS):** `backend/api/src/modules/orders/meta-purchase.service.ts`. `CheckoutService.processCodCheckout` calls `scheduleForOrder(orderId, ctx)` right after the order commits; it runs after the response (`waitUntil`) and never throws. It reloads the order from the DB (`total_amount`, `order_items.variant_id/quantity/unit_price`), so values can't be tampered with. `buildPurchaseEvent()` is pure and unit-tested.
  - Hashed (SHA-256, normalized): `em`, `ph` (8801XXXXXXXXX), `fn`, `ln` (first/last word of the name), `ct` (delivery city), `country` (`bd`), `external_id` (customer id). No `zp` (we don't collect postcodes).
  - Raw: `client_ip_address` (loopback dropped), `client_user_agent`, `fbp`/`fbc` from the cookies the Next `/api/v1` rewrite forwards. `event_source_url` = the referer only if it is on `STOREFRONT_URL`, else `<STOREFRONT_URL>/checkout`.
  - Idempotency: COD has no webhook, so one created order fires one event. `event_id` = `purchase_${orderNumber}`.
  - Config: `metaCapiConfig()` in `src/config/app.config.ts` is the only place the API reads `META_CAPI_ACCESS_TOKEN`. Vars (in `backend/api/.env.example`): `META_TRACKING_ENABLED`, `META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`, `META_GRAPH_API_VERSION`, `META_TEST_EVENT_CODE`. **The API uses `META_PIXEL_ID` / `META_TRACKING_ENABLED`, not the `NEXT_PUBLIC_*` names.**
- **Browser Pixel Purchase:** `trackPurchase()` in `frontend/web/src/lib/meta/funnel-events.ts`, called from `order-success-client.tsx` when the saved receipt loads. Pixel only (no `/api/meta/capi`, which still 403s Purchase), `eventID: purchase_${orderNumber}`, value = receipt `breakdown.total` (the API's DB total), and a `meta_purchased_<orderNumber>` sessionStorage guard. Silent in preview mode. Receipt items now carry `variantId`; old receipts fall back to the line id.

## 2. Event Tracking Matrix

| Event                                            | Trigger                                                   | `event_id`                | Pixel                  | CAPI                              |
| ------------------------------------------------ | --------------------------------------------------------- | ------------------------- | ---------------------- | --------------------------------- |
| PageView / ViewContent / Search / AddToCart / IC | see phase-3 handoff                                       | `<prefix>_${uuid}`        | Done                   | Done (`/api/meta/capi`)           |
| Purchase                                         | API: order commit · Web: `order-success-client.tsx` mount | `purchase_${orderNumber}` | Done (`trackPurchase`) | Done (`MetaPurchaseService`, API) |

## 3. Verification

- API Jest 948/948 (new `test/meta-purchase.spec.ts`, checkout spec asserts one scheduled Purchase with IP/UA/cookie/referer). Web Vitest 337/337. Typecheck + eslint clean.
- Live (test API :4100 with Meta on + test event code, storefront :3000, real dev DB): 5 guest orders; each logged `Meta Purchase sent for RL-…` (Graph API 2xx). Browser: exactly one `fbq('track','Purchase', {value: 4270, content_ids:[variant uuid], order_id}, {eventID:'purchase_RL-20261215-7SK9'})`, zero after reload; DB total 4270 matched. Test orders, customers and inventory logs purged and stock restored.
- Gotchas: Playwright never shows `/tr` beacons (fbevents.js stays silent under automation; Edge's tracking prevention also blocks it), so check `fbq` calls or use Chrome DevTools MCP. Checkout throttle is 3 orders / 15 min per IP: restart the test API to reset it.

## 4. Owner to do

- Add the five API `META_*` vars to the **API** Vercel project (Production: `META_TEST_EVENT_CODE` empty), then confirm one real order shows as a deduplicated Purchase (Browser + Server) in Events Manager.

## 5. Next session starter

> "Read `docs/meta-pixel-capi-plan.md` and `docs/meta-handoffs/phase-4-handoff.md`, then begin **Phase 5** (security/dedup audit + Events Manager QA checklist)."
