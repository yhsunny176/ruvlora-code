# Phase 2 Handoff — Meta Pixel & CAPI

- **Date:** 2026-12-14
- **Phase Completed:** Phase 2 — Core Meta Pixel & CAPI Engine
- **Status:** Complete. Owner finished Phase 0 (datasets, CAPI token, test code).

## 1. Decisions Made & User Confirmations

- Owner OK'd installing `server-only` (frontend/web) and editing `proxy.ts` (2026-12-14).
- `_fbc` is set by `proxy.ts` (server cookie, 90 days, not HttpOnly so the Pixel reads it). A second matcher entry runs the proxy **only** on page requests that carry `?fbclid=`, so normal traffic pays nothing. Same click id again keeps the original timestamp.
- Event payload schema lives in `@ruvlora/shared` (`MetaBrowserEventSchema`): the web app has no direct `zod` dependency. It ties each `event_id` prefix to its event (`pv_ vc_ sr_ atc_ ic_` + UUID).
- **No `lib/meta/hash.ts` in web:** the browser route never receives PII. Hashing (em, ph, fn, ...) goes in the API with `Purchase` (Phase 4).
- **No `next/script`:** `loadMetaPixel()` installs the fbq stub on the first event, so PageView never races the script. It sets `fbq.disablePushState` + `allowDuplicatePageViews`: without them fbevents sent its own event_id-less PageView on client navigation and dropped ours (found in the browser check).
- `/api/meta/capi`: same-origin `Origin` required (403), 8 KB cap (413), `Purchase` 403, Zod 400, 204 when disabled/unconfigured, else 202 even if Meta fails. Token is sent in the POST body, not the URL.
- `shortcut:` no rate limit on `/api/meta/capi` (fake events possible from scripts on our origin).

## 2. Files Created or Modified

- `packages/shared/src/schemas/meta-events.ts` (+ index export, `tests/meta-events.test.ts`)
- `frontend/web/src/lib/meta/capi-server.ts`, `src/app/api/meta/capi/route.ts`, `src/lib/meta/pixel-client.ts`, `src/components/meta/meta-pixel-provider.tsx`
- `frontend/web/src/app/layout.tsx` (mounts provider), `src/proxy.ts` (`withMetaClickCookie` + matcher), `next.config.ts` (CSP: connect.facebook.net, www.facebook.com), `.env.example`, `package.json` (`server-only`)
- Tests: `test/meta-capi-route.spec.ts`, `test/meta-pixel-client.spec.ts`

## 3. Event Tracking Matrix

| Event            | Trigger File                                             | `event_id` Format         | Pixel Status | CAPI Status                 |
| ---------------- | -------------------------------------------------------- | ------------------------- | ------------ | --------------------------- |
| PageView         | `components/meta/meta-pixel-provider.tsx` (per pathname) | `pv_${uuid}`              | **Done**     | **Done** (`/api/meta/capi`) |
| ViewContent      | product/[slug]                                           | `vc_${uuid}`              | Not started  | Route ready                 |
| Search           | shop (`?q=`)                                             | `sr_${uuid}`              | Not started  | Route ready                 |
| AddToCart        | add-to-cart click callers                                | `atc_${uuid}`             | Not started  | Route ready                 |
| InitiateCheckout | checkout-form-client                                     | `ic_${uuid}`              | Not started  | Route ready                 |
| Purchase         | order-success / checkout.service                         | `purchase_${orderNumber}` | Not started  | Not started (API, NestJS)   |

Phase 3 wiring = one call: `trackMetaEvent('ViewContent', { currency: 'BDT', value, content_type: 'product', content_ids: [variantId], contents: [...] })`.

## 4. Verification & Checks Run

- Web: typecheck, eslint, prettier clean; Vitest 333/333. Shared: 198/198, build OK.
- Live (`next build` + `next start` :3100, tracking on, dummy pixel/token): `?fbclid=` sets `_fbc`, plain pages set nothing; CSP lists Meta hosts; route 202 / Purchase 403 / cross-origin 403. Browser: fbevents.js + config load, exactly one PageView beacon and one CAPI POST per route (shop -> product -> back = 3 + 3), matching `eid`. Graph API answered 400 (dummy credentials), logged without the token.
- Security grep: `META_CAPI_ACCESS_TOKEN` only in `src/lib/meta/capi-server.ts` (no `'use client'`); absent from `.next/static`.

## 5. Open Questions / Risks / Notes for Next Session

- Owner must put real values in `frontend/web/.env.local` (Dev dataset id, token, test code, `NEXT_PUBLIC_META_TRACKING_ENABLED=true`) and on the Vercel dev project; `NEXT_PUBLIC_*` needs a rebuild. Then confirm events in Events Manager > Test Events.
- **Live check with real Dev credentials (2026-12-14, other session):** token + dataset accepted (`events_received: 1`). Browser `/tr` PageView and `/api/meta/capi` share the same `pv_` id on each page.
- **Localhost quirk, not a bug:** the first CAPI PageView of a fresh visit gets Graph `400` (subcode 2804050, too little customer info): loopback IP is dropped and `_fbp` is not set yet. Later pages carry `_fbp` and are accepted. In production the real IP covers the first hit, **if** the VPS proxy forwards `x-forwarded-for` (Phase 6).
- **Test quirk:** the Pixel sends nothing from a browser whose user agent contains `Headless`. Playwright checks must pass a user agent without it.
- AddToCart: fire at user-click callers, not inside `cart-store.addItem` (buy-now/checkout re-adds are not real AddToCart; see Phase 1 handoff).

## 6. Next Session Starter Prompt

> "Read `docs/meta-pixel-capi-plan.md` and `docs/meta-handoffs/phase-2-handoff.md`, then begin **Phase 3** following all agent rules."
