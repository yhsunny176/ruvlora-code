# Meta Pixel + CAPI — Phase 3 Handoff (Funnel Wiring)

Date: 2026-12-14 · Commits `7ad1c23`, `c6d8591` on `dev`.

## 1. What shipped

- `frontend/web/src/lib/meta/funnel-events.ts`: `metaCartData(lines)` builds BDT `value`, variant-UUID `content_ids`, `contents`, `num_items` (caps lines at the schema's 50; `value` stays the full total). `trackAddToCart(line)`.
- Every event goes through Phase 2's `trackMetaEvent()`: one `event_id` for both Pixel and `/api/meta/capi`, never throws, off unless `NEXT_PUBLIC_META_TRACKING_ENABLED=true`.

## 2. Event Tracking Matrix

| Event            | Trigger file                                                                                           | `event_id`                | Pixel    | CAPI                   |
| ---------------- | ------------------------------------------------------------------------------------------------------ | ------------------------- | -------- | ---------------------- |
| PageView         | `components/meta/meta-pixel-provider.tsx`                                                              | `pv_${uuid}`              | Done     | Done                   |
| ViewContent      | `components/product/variant-picker.tsx` (once per product id, ref guard; initial variant)              | `vc_${uuid}`              | Done     | Done                   |
| Search           | `components/shop/shop-catalog-client.tsx` (once per settled `q`, 1 s after last change)                | `sr_${uuid}`              | Done     | Done                   |
| AddToCart        | variant-picker add + buy-now; shop card, shop grid, home sections ×4, similar products, cart recos     | `atc_${uuid}`             | Done     | Done                   |
| InitiateCheckout | `components/checkout/checkout-form-client.tsx` (once per visit when bag non-empty, incl. buy-now link) | `ic_${uuid}`              | Done     | Done                   |
| Purchase         | Phase 4                                                                                                | `purchase_${orderNumber}` | Not done | Not done (API, NestJS) |

Deliberately silent: undo-remove re-adds (cart page, checkout) and the checkout `?buyNow=` re-add. The click that led there already fired AddToCart.

## 3. Verification

- Web typecheck + eslint clean; Vitest 335/335 (new `test/meta-funnel-events.spec.ts`).
- Browser (dev :3000, real Dev dataset): `/shop?q=oud` gave PageView + 1 Search; a card add gave 1 AddToCart; the PDP gave PageView + 1 ViewContent; Buy Now gave AddToCart, then PageView + 1 InitiateCheckout on `/checkout`. Each `/tr` beacon `eid` matched its CAPI POST (5 beacons, 5 POSTs per document).
- Token grep: `META_CAPI_ACCESS_TOKEN` only in `src/lib/meta/capi-server.ts`.

## 4. Open items for the owner and the next session

- **Price mismatch (existed before, not fixed):** "Al Haramain Amber Oud Gold Edition EDP" costs ৳5,800 on its shop card but ৳6,000 on its PDP, for the same variant. The cart keeps whichever price was added last, so AddToCart and InitiateCheckout values differ. Check the listing vs variant price source.
- Meta's automatic `SubscribedButtonClick` events also fire (autoConfig). Turn them off with `fbq('set','autoConfig',false,id)` before `init` if unwanted.
- Search fires 1 s after typing stops, so a fast typist who changes the query sends one Search per pause.

## 5. Next session starter

> "Read `docs/meta-pixel-capi-plan.md` and `docs/meta-handoffs/phase-3-handoff.md`, then begin **Phase 4** (server Purchase in NestJS checkout + Thank You page Pixel Purchase) following all agent rules."
