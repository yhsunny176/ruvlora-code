# Phase 1 Handoff — Meta Pixel & CAPI

- **Date:** 2026-12-14
- **Phase Completed:** Phase 1 — Codebase Audit & Architecture Alignment (no code written)
- **Status:** Complete. One item awaits owner sign-off (Pixel ID source, see section 5).

## 1. Decisions Made & User Confirmations

- **`content_ids` = variant UUID** (`product_variants.id`), `content_type: 'product'`. Cart items (`variantId`), the variant picker, product cards and `order_items.variant_id` all carry it already, so the cart does not change. A future catalog feed must use the same UUID as its item `id`.
- **Currency `BDT`, payment COD only.** No payment gateway and no webhook.
- **`Purchase` fires at order placement** (storefront checkout succeeds; the order is saved as `pending`). Cancelled orders still count, and that is accepted. Manual admin orders (`source != 'web'`) send no `Purchase`.
- **Purchase `event_id` = `purchase_${orderNumber}`.** The checkout response and the thank-you page only know `orderNumber`; the UUID `orderId` is never sent to the browser. `orderNumber` is unique.
- **No consent banner.** `hasTrackingConsent()` returns `true` (a banner can be added later).
- **Environments (owner, 2026-12-14):** the current Supabase project and the Vercel deployment are both dev/testing. Real production will be a **VPS with self-hosted Supabase**, so the dev and prod DBs will be separate.

## 2. Files Created or Modified

- `docs/meta-handoffs/phase-1-handoff.md`: this file. No code changed.

### Touchpoints found (for Phases 2–4)

| Concern               | Path                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack                 | Next 16.4.6, React 19.3, App Router. `server-only` **not installed** (ask in Phase 2). `zod` available via `@ruvlora/shared`.                                                                                                                                                                                                                                                                           |
| Root layout           | `frontend/web/src/app/layout.tsx`                                                                                                                                                                                                                                                                                                                                                                       |
| Proxy (`_fbc` cookie) | `frontend/web/src/proxy.ts`: its matcher covers **only** auth/account paths (line ~97). `_fbc` capture needs every page path (landing URLs carry `fbclid`). Widen the matcher carefully, or set `_fbc` client-side in the provider.                                                                                                                                                                     |
| ViewContent           | `frontend/web/src/app/product/[slug]/page.tsx` (server) + `src/components/product/variant-picker.tsx` (client)                                                                                                                                                                                                                                                                                          |
| Search                | Header submits to `/shop?q=` (`src/components/layout/header.tsx:131`); results page `src/app/shop/page.tsx` (`loadShopSearchParams`)                                                                                                                                                                                                                                                                    |
| AddToCart             | Single choke point: `addItem` in `src/stores/cart-store.ts`. Callers: variant-picker, cart-page-client, checkout-form-client (buy-now re-add at :164, :265, **must not double fire**), home sections (best-selling, men, women, seasonal), similar-products. Firing inside the store needs care because the buy-now and checkout re-adds are not real AddToCart. Firing at user-click callers is safer. |
| InitiateCheckout      | `src/app/checkout/page.tsx` → `src/components/checkout/checkout-form-client.tsx`                                                                                                                                                                                                                                                                                                                        |
| Purchase CAPI         | `backend/api/src/modules/orders/checkout.service.ts` `processCodCheckout`, after `createAtomicOrder`, next to `fraudCheckService.scheduleForOrder` (same fire-and-forget pattern). It already has `clientIp` and `userAgent`; `_fbp`/`_fbc` must be passed in the checkout request (DTO in `packages/shared`). PII: `orders.customerPhone/Email/Name/deliveryCity`. BD phone → `880…` digits.           |
| Purchase Pixel        | `src/app/order-success/[orderNumber]/page.tsx` → `src/components/checkout/order-success-client.tsx` (reads the session receipt via `loadOrderReceipt`; the receipt has items and totals)                                                                                                                                                                                                                |
| Unused setting        | `metaPixelId` in `packages/shared/src/schemas/site-content.ts` (admin SEO settings)                                                                                                                                                                                                                                                                                                                     |

## 3. Event Tracking Matrix

| Event            | Trigger File                     | `event_id` Format         | Pixel Status | CAPI Status               |
| ---------------- | -------------------------------- | ------------------------- | ------------ | ------------------------- |
| PageView         | layout (route-change listener)   | `pv_${uuid}`              | Not started  | Not started               |
| ViewContent      | product/[slug]                   | `vc_${uuid}`              | Not started  | Not started               |
| Search           | shop (`?q=`)                     | `sr_${uuid}`              | Not started  | Not started               |
| AddToCart        | add-to-cart click callers        | `atc_${uuid}`             | Not started  | Not started               |
| InitiateCheckout | checkout-form-client             | `ic_${uuid}`              | Not started  | Not started               |
| Purchase         | order-success / checkout.service | `purchase_${orderNumber}` | Not started  | Not started (API, NestJS) |

## 4. Verification & Checks Run

- TypeScript check: N/A (no code)
- Security check: N/A
- Tests run: N/A

## 5. Open Questions / Risks / Notes for Next Session

- **Pixel ID source, awaiting owner sign-off.** Recommended: env `NEXT_PUBLIC_META_PIXEL_ID` per deployment, next to `META_CAPI_ACCESS_TOKEN` and `META_TEST_EVENT_CODE`, which are also env-only. Note that `NEXT_PUBLIC_*` is inlined at build time. The admin `metaPixelId` field would stay unused (or be removed later). The owner explained the environments but did not pick an option.
- The backend also needs the Pixel ID plus `META_CAPI_ACCESS_TOKEN` in `backend/api/.env.example` / config (`backend/api/src/config`) for Purchase.
- Client IP: the API has a `clientIp` helper in `backend/api/src/common`. Phase 6 must check proxy headers on the **VPS** (likely nginx/Cloudflare), not Vercel.
- Owner must do **Phase 0** (Dev + Prod datasets, CAPI token, test code) before Phase 2 testing.

## 6. Next Session Starter Prompt

> "Read `docs/meta-pixel-capi-plan.md` and `docs/meta-handoffs/phase-1-handoff.md`, then begin **Phase 2** following all agent rules."
