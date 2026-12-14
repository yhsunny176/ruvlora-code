# Phase 5 Handoff — Meta Pixel & CAPI

- **Date:** 2026-12-15
- **Phase Completed:** Phase 5 — Security, Deduplication & QA Audit
- **Status:** Complete (automated). Manual Events Manager QA (section 7) is for the owner.

## 1. Decisions Made & User Confirmations

- No new owner decisions. Hashing lives in the API (`meta-purchase.service.ts`), not `lib/meta/hash.ts`: the web never sees PII (Phase 4 design), so the hashing tests sit in `backend/api/test/meta-purchase.spec.ts`.
- `value` must be a finite number > 0 (plan rule). An event whose value is 0/NaN/negative is **dropped** (not sent with 0): that only happens on a pricing bug. Free items (`item_price: 0`) inside an order are still fine.

## 2. Files Created or Modified

- `backend/api/src/modules/orders/meta-purchase.service.ts` — **bug fix:** name/city normalization kept only `\p{L}`, which deleted Bangla vowel signs (`রহিম` -> `রহম`), so Bangla names/cities never matched. Now keeps `\p{M}`. `buildPurchaseEvent` returns `null` for a non-positive total; `send()` logs and skips.
- `backend/api/test/meta-purchase.spec.ts` — normalization (case, punctuation, digits, Bangla), every PII field 64-char hex with no raw leak, value guard, `metaCapiConfig()` kill switch.
- `packages/shared/src/schemas/meta-events.ts` — `custom_data.value` must be positive (`item_price` may still be 0).
- `frontend/web/src/lib/meta/pixel-client.ts` — `isMetaValue()`; `trackMetaEvent` drops events with a bad value (no Pixel, no CAPI).
- `frontend/web/src/lib/meta/funnel-events.ts` — `trackPurchase` skips a non-positive total.
- `frontend/web/test/meta-pixel-client.spec.ts`, `meta-funnel-events.spec.ts` — tests for the above.

## 3. Event Tracking Matrix

| Event            | Trigger File                                        | `event_id` Format         | Pixel | CAPI                             |
| ---------------- | --------------------------------------------------- | ------------------------- | ----- | -------------------------------- |
| PageView         | `components/meta/meta-pixel-provider.tsx`           | `pv_${uuid}`              | Done  | Done (`/api/meta/capi`)          |
| ViewContent      | `components/product/variant-picker.tsx`             | `vc_${uuid}`              | Done  | Done (`/api/meta/capi`)          |
| Search           | `components/shop/shop-catalog-client.tsx`           | `sr_${uuid}`              | Done  | Done (`/api/meta/capi`)          |
| AddToCart        | `trackAddToCart` (product, shop, home, cart)        | `atc_${uuid}`             | Done  | Done (`/api/meta/capi`)          |
| InitiateCheckout | `components/checkout/checkout-form-client.tsx`      | `ic_${uuid}`              | Done  | Done (`/api/meta/capi`)          |
| Purchase         | API order commit · `order-success-client.tsx` mount | `purchase_${orderNumber}` | Done  | Done (API `MetaPurchaseService`) |

## 4. Verification & Checks Run

- Typecheck (api, web, shared): PASS. ESLint + Prettier on touched files: PASS.
- Tests: API Jest 952/952, web Vitest 339/339, shared 198/198: PASS.
- Security audit: PASS. `META_CAPI_ACCESS_TOKEN` is read only in `frontend/web/src/lib/meta/capi-server.ts` (`import 'server-only'`) and `backend/api/src/config/app.config.ts`; in no `"use client"` file; the token goes in the POST body, never a URL, response or log. Meta logs print only status codes, error names, order ids/numbers: no PII, no token.
- Kill switch: web `NEXT_PUBLIC_META_TRACKING_ENABLED!=='true'` -> no fbevents.js, no fbq, no `/api/meta/capi` call, route answers 204 without fetching (tests). API `META_TRACKING_ENABLED!=='true'` -> `metaCapiConfig()` null -> no Purchase (new test).
- Live (dev server :3000): `/api/meta/capi` Purchase -> **403**, string value -> 400, valid AddToCart -> 202 (went to Test Events: test code set). Built shared schema rejects value 0/-1/NaN/"2500".

## 5. Open Questions / Risks / Notes

- `/api/meta/capi` has a same-origin check but no rate limit (existing `shortcut:` comment).
- No consent banner (owner decision 2026-12-14): `hasTrackingConsent()` returns true.
- Restart any running storefront dev server so it picks up the rebuilt `@ruvlora/shared`.

## 6. Next Session Starter Prompt

> "Read `docs/meta-pixel-capi-plan.md` and `docs/meta-handoffs/phase-5-handoff.md`, then begin **Phase 6** following all agent rules."

## 7. Manual Events Manager QA Checklist (owner, localhost + Dev Dataset)

1. In `frontend/web/.env.local` set `NEXT_PUBLIC_META_TRACKING_ENABLED=true`, the dev `NEXT_PUBLIC_META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`, and `META_TEST_EVENT_CODE` (from Events Manager -> Test Events). In `backend/api/.env` set `META_TRACKING_ENABLED=true`, `META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`, the same `META_TEST_EVENT_CODE`. Restart both servers.
2. Open Events Manager -> dev dataset -> **Test Events**. Install the Meta Pixel Helper extension in Chrome (not Edge: its tracking prevention blocks fbevents.js).
3. Open the homepage: one **PageView** shows from Browser **and** Server, marked "Deduplicated". Change page: one more each.
4. Open a product: **ViewContent**, value = variant price in BDT, content_ids = variant UUID. Switch variant: no extra ViewContent.
5. Search in the shop: **Search** with your search text.
6. Add to cart (product page, shop card, home section): one **AddToCart** per click, value = price × qty.
7. Go to checkout: one **InitiateCheckout**, value = cart subtotal, num_items correct.
8. Place a COD order: **Purchase** from Server (API) and Browser (Thank You page), same event ID `purchase_RL-…`, "Deduplicated", value = grand total incl. delivery = admin order total. Reload the Thank You page: no second Purchase.
9. Open a Purchase event -> customer info: em, ph, fn, ln, ct, country, external_id shown as hashed; IP, user agent, fbp present (fbc only when visiting with `?fbclid=…`).
10. Kill switch: set both `*_TRACKING_ENABLED=false`, restart, repeat 3–8: nothing in Test Events, no `fbevents.js` in the Network tab.
11. Delete the test order in admin (or leave it, it is in the dev DB) and set tracking back as you want it.
