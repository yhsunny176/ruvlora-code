# Meta Pixel & Conversions API (CAPI) Master Execution Plan

**Project:** Next.js Perfume E-Commerce Website  
**Goal:** Implement a 100% accurate, secure, senior-level redundant hybrid tracking setup (Meta Pixel + Server CAPI) with strict event deduplication, high Event Match Quality (EMQ), and zero data pollution.  
**Execution Model:** Multi-session, phase-by-phase workflow. Each phase is designed to be run in a fresh AI agent session using the previous phase's Handoff file.

---

## 🧭 RUVLORA MONOREPO MAPPING (overrides generic paths below)

This plan was written for a single Next.js app. In Ruvlora:

| Plan says                                    | Ruvlora path                                                                                                |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `lib/meta/*`, `components/meta/*`            | `frontend/web/src/lib/meta/*`, `frontend/web/src/components/meta/*`                                         |
| `app/api/meta/capi/route.ts`                 | `frontend/web/src/app/api/meta/capi/route.ts`                                                               |
| `app/layout.tsx`                             | `frontend/web/src/app/layout.tsx`                                                                           |
| `middleware.ts` / `proxy.ts`                 | `frontend/web/src/proxy.ts` (exists)                                                                        |
| Cart store                                   | `frontend/web/src/stores/cart-store.ts`                                                                     |
| Product page                                 | `frontend/web/src/app/product/[slug]`                                                                       |
| Checkout page                                | `frontend/web/src/app/checkout/page.tsx`                                                                    |
| Thank You page                               | `frontend/web/src/app/order-success/[orderNumber]`                                                          |
| Backend order confirmation (`Purchase` CAPI) | NestJS `backend/api/src/modules/orders/checkout.service.ts` (no `server-only` there; read token via config) |
| `.env.example`                               | `frontend/web/.env.example` and `backend/api/.env.example`                                                  |
| `npx tsc --noEmit`                           | `pnpm --filter <pkg> typecheck`                                                                             |

Known facts for Phase 1:

- Currency is **BDT**, payment is **Cash on Delivery only** (no payment webhook).
- `zod` is already installed (shared schemas live in `packages/shared`).
- Admin SEO settings already store `metaPixelId` (`packages/shared/src/schemas/site-content.ts`), but the storefront does not use it yet. Decide in Phase 1: env var `NEXT_PUBLIC_META_PIXEL_ID` vs this admin setting.
- The project's own workflow still applies on top of this plan: `tasks/HANDOFF.md`, Conventional Commits, push to `dev` (see `CLAUDE.md`).

---

## 🤖 MANDATORY AI AGENT OPERATING RULES (READ FIRST)

Before executing ANY phase, you (the AI agent) MUST strictly follow these rules:

1. **Ask Questions Anytime:** Never guess or assume business logic, product ID conventions, payment gateway behavior, COD order states, or file structures. If anything is ambiguous or missing, **STOP and ask the user clearly** before writing code.
2. **Ask Permission Before Acting:** Always ask for explicit user approval before:
   - Installing new npm packages (e.g., `zod`, `server-only`).
   - Modifying core application files (`app/layout.tsx`, `middleware.ts`/`proxy.ts`, cart store, checkout, or order/payment handlers).
   - Moving from planning/auditing to code implementation.
3. **Never Request Secrets in Chat:** Never ask the user to paste `META_CAPI_ACCESS_TOKEN` or real credentials into the chat. Always reference environment variables from `.env.example` and instruct the user to place secrets in `.env.local`.
4. **Strict Session Scope:** Only execute the **single phase** requested by the user in the current session. Do NOT jump ahead to future phases.
5. **Mandatory Handoff File After Every Phase:** At the end of EVERY phase, you MUST create a handoff file at:
   `docs/meta-handoffs/phase-<N>-handoff.md`
   This file preserves complete memory so the next fresh AI session can continue seamlessly without losing context.
6. **Read Previous Handoff First:** When starting Phase 2 or later, your VERY FIRST action must be reading `docs/meta-handoffs/phase-<N-1>-handoff.md` before inspecting code or planning work.

---

## 🛡️ NON-NEGOTIABLE ARCHITECTURE & SECURITY GUARDRAILS

Every phase must obey these permanent rules:

- **Redundant Hybrid Model:** Browser Meta Pixel (`fbq`) + Next.js Server CAPI (`Graph API v26.0`) firing together with an identical `event_id` for Meta deduplication.
- **Server Isolation:** `META_CAPI_ACCESS_TOKEN` must NEVER have a `NEXT_PUBLIC_` prefix, never appear in any `"use client"` file, never be logged, and never be returned in API responses. Use `import 'server-only';` in `lib/meta/capi-server.ts`.
- **No Dev Pollution:** Tracking must be controlled by `NEXT_PUBLIC_META_TRACKING_ENABLED`. Development must use a separate Dev/Staging Dataset and `META_TEST_EVENT_CODE`. `META_TEST_EVENT_CODE` must NEVER be set in production.
- **Server-Authoritative `Purchase`:** `/api/meta/capi` MUST reject `Purchase` events (HTTP 403). `Purchase` CAPI must ONLY be triggered from backend order confirmation / payment verification logic using database-verified totals.
- **Strict PII Hashing (Server-Side Only):** Normalize and SHA-256 hash (hex lowercase) `em`, `ph` (digits only with country code, no `+` or leading `0`), `fn`, `ln`, `ct`, `zp`, `country` (2-letter ISO), and `external_id`. **NEVER hash** `fbp`, `fbc`, `client_ip_address`, or `client_user_agent`.
- **Non-Blocking Failure:** Wrap all Pixel and CAPI calls in `try/catch` with a 4-second timeout (`AbortSignal.timeout(4000)`). Tracking errors must NEVER break cart actions, checkout, or order placement.
- **Consistent `content_ids`:** Use one strict ID format (agreed upon in Phase 1) across `ViewContent`, `AddToCart`, `InitiateCheckout`, and `Purchase` for future Meta Catalog compatibility.

---

## 📋 ENVIRONMENT VARIABLES CONTRACT

```env
# Client-safe (Public)
NEXT_PUBLIC_META_PIXEL_ID=            # Dataset ID (Dev Dataset in dev, Prod Dataset in prod)
NEXT_PUBLIC_META_TRACKING_ENABLED=    # "true" or "false" (hard kill-switch)
NEXT_PUBLIC_DEFAULT_CURRENCY=BDT      # 3-letter ISO 4217 currency code (confirm with user)

# Server-only (STRICTLY NO NEXT_PUBLIC_ PREFIX)
META_CAPI_ACCESS_TOKEN=               # Secret CAPI token from Events Manager
META_GRAPH_API_VERSION=v26.0
META_TEST_EVENT_CODE=                 # Set ONLY in dev/staging; MUST BE UNSET in production
```

---

## 🗂️ PHASE-BY-PHASE EXECUTION PLAN

### PHASE 0: Human Pre-Requisites (User Does This in Meta Business Manager)

_No AI coding needed here. Complete before Phase 2 testing:_

1. Inside **Meta Business Settings → Data Sources → Datasets**, create two Datasets:
   - `BrandName - Dev/Staging`
   - `BrandName - Production`
2. Open **Events Manager → Dev/Staging Dataset → Settings → Conversions API → Generate access token**.
3. Open **Events Manager → Dev/Staging Dataset → Test Events** and copy the `TEST...` code.
4. Keep these ready to paste into `.env.local` once Phase 2 creates `.env.example`.

---

### PHASE 1: Codebase Audit & Architecture Alignment (No Code Written)

**Session Goal:** Inspect the Next.js codebase, map all e-commerce touchpoints, and resolve all questions with the user before writing any code.

**Agent Tasks:**

1. Inspect `package.json`, Next.js version, router structure (`app/` vs `pages/`), root layout, and existing `middleware.ts` / `proxy.ts`.
2. Inspect how perfume products and variants (e.g., 50ml / 100ml bottle sizes) are structured in the database/store.
3. Locate the exact file paths for:
   - Product Detail Page (`ViewContent`)
   - Search functionality (`Search`)
   - Add-to-Cart mutation (`AddToCart`)
   - Checkout page (`InitiateCheckout`)
   - Backend order creation / COD confirmation / Online payment webhook (`Purchase` CAPI)
   - Order Success / Thank You page (`Purchase` Pixel)
4. **Ask the user** to confirm:
   - Exact `content_ids` convention (Product ID vs. Variant SKU).
   - Default currency (e.g., `BDT`, `USD`).
   - Exact order confirmation flow (COD vs. Online payment gateway) so `Purchase` fires once at the right moment.
   - Whether a cookie consent banner is required right now or if a `hasTrackingConsent()` hook should default to `true`.
5. Present a clear list of files to create/modify and ask for permission to proceed to Phase 2.
6. **Create Handoff:** `docs/meta-handoffs/phase-1-handoff.md`.

---

### PHASE 2: Core Meta Pixel & CAPI Engine

**Session Goal:** Build the isolated, reusable, secure tracking infrastructure without touching storefront UI pages yet.

**Agent Tasks:**

1. Read `docs/meta-handoffs/phase-1-handoff.md`.
2. Ask permission before installing any needed packages (e.g., `server-only`, `zod`).
3. Update `.env.example` with the Environment Variables Contract.
4. Create `lib/meta/types.ts` with strict TypeScript interfaces for Meta events, `contents`, and `user_data`.
5. Create `lib/meta/hash.ts` with server-side PII normalization and SHA-256 hashing using Node's `crypto`.
6. Create `lib/meta/capi-server.ts`:
   - Start with `import 'server-only';`.
   - Call `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${META_PIXEL_ID}/events`.
   - Extract `client_ip_address` (from `x-forwarded-for`/`x-real-ip`, omitting loopback/localhost IPs), `client_user_agent`, `_fbp`, and `_fbc`.
   - Attach `test_event_code` ONLY when `process.env.META_TEST_EVENT_CODE` is non-empty.
   - Enforce 4-second timeout and non-throwing `try/catch`.
7. Create `app/api/meta/capi/route.ts`:
   - Validate payloads with Zod.
   - Allow ONLY `PageView`, `ViewContent`, `Search`, `AddToCart`, `InitiateCheckout`.
   - Explicitly reject `Purchase` with HTTP 403.
8. Create `lib/meta/pixel-client.ts`:
   - Safe `fbq` wrapper, UUID `event_id` generator, `hasTrackingConsent()` helper, and dual-dispatch helper (Pixel + non-blocking `/api/meta/capi` with identical `event_id`).
9. Add first-party `_fbc` capture (`fb.1.<timestamp_ms>.<fbclid>`, 90-day cookie) to middleware/proxy (ask permission before editing if middleware already exists).
10. Create `components/meta/MetaPixelProvider.tsx`:
    - Load `fbevents.js` via `next/script` (`strategy="afterInteractive"`), gated by `NEXT_PUBLIC_META_TRACKING_ENABLED === 'true'`.
    - Run `fbq('init', PIXEL_ID)` ONLY (do NOT auto-fire `PageView` in the base snippet).
    - Fire deduplicated `PageView` on mount and `usePathname()` changes with `useRef` Strict Mode double-fire protection.
11. Run `npx tsc --noEmit` to verify zero TypeScript errors.
12. **Create Handoff:** `docs/meta-handoffs/phase-2-handoff.md`.

---

### PHASE 3: Storefront Funnel Wiring (Upper & Mid Funnel)

**Session Goal:** Connect `PageView`, `ViewContent`, `Search`, `AddToCart`, and `InitiateCheckout` into the perfume storefront.

**Agent Tasks:**

1. Read `docs/meta-handoffs/phase-2-handoff.md`.
2. Ask permission before modifying root layout, product, search, cart, and checkout files.
3. Mount `MetaPixelProvider` in the root layout.
4. Wire `ViewContent` on the perfume product detail page (once per view, `useRef` Strict Mode guard, numeric `value`, consistent `content_ids`).
5. Wire `Search` on submitted search queries.
6. Wire `AddToCart` strictly AFTER cart state mutation succeeds (passing exact bottle variant price, quantity, and `contents`).
7. Wire `InitiateCheckout` once on checkout page load when cart is non-empty (`num_items`, `contents`, total `value`).
8. Run `npx tsc --noEmit` and verify zero errors.
9. **Create Handoff:** `docs/meta-handoffs/phase-3-handoff.md`.

---

### PHASE 4: Server-Authoritative `Purchase` Implementation

**Session Goal:** Implement bulletproof, deduplicated, tamper-proof `Purchase` tracking for both browser and server.

**Agent Tasks:**

1. Read `docs/meta-handoffs/phase-3-handoff.md`.
2. Ask permission before modifying backend order handlers / payment webhooks and the Thank You page.
3. **Server CAPI `Purchase`:**
   - Trigger `sendCapiEvent('Purchase', ...)` directly inside the backend order confirmation / payment verification handler.
   - Use database-verified `value`, `currency`, `contents`, and `content_ids`.
   - Use deterministic `event_id`: `purchase_${orderId}`.
   - Pass hashed customer PII (`em`, `ph`, `fn`, `ln`, `ct`, `zp`, `country`, `external_id`) + raw `_fbp`, `_fbc`, IP, and User-Agent.
   - Ensure execution is non-blocking (e.g., Next.js `after()` or safe awaited `try/catch`) so a Meta outage never fails an order.
   - Prevent duplicate server firing on webhook retries (idempotency check if applicable).
4. **Browser Pixel `Purchase`:**
   - Fire `fbq('track', 'Purchase', ...)` on the Order Success / Thank You page using the exact same `eventID: purchase_${orderId}`.
   - Guard with `sessionStorage.getItem('meta_purchased_' + orderId)` so refreshing the page never fires a duplicate `Purchase`.
5. Run `npx tsc --noEmit` and print a full Event Mapping Table.
6. **Create Handoff:** `docs/meta-handoffs/phase-4-handoff.md`.

---

### PHASE 5: Automated Security, Deduplication & QA Audit

**Session Goal:** Stress-test the implementation, write hashing unit tests, and verify zero security leaks.

**Agent Tasks:**

1. Read `docs/meta-handoffs/phase-4-handoff.md`.
2. Write unit tests for `lib/meta/hash.ts` verifying email, phone, name, and country normalization + SHA-256 output.
3. Run a codebase security audit confirming:
   - `META_CAPI_ACCESS_TOKEN` never appears in any `"use client"` file or API response.
   - No `console.log` prints raw PII or access tokens.
   - `NEXT_PUBLIC_META_TRACKING_ENABLED=false` completely disables both Pixel and CAPI.
   - `/api/meta/capi` rejects `Purchase` with HTTP 403.
   - Every `value` is a valid JS `number > 0` (never a formatted string or `NaN`).
4. Fix any issues found (asking permission before major edits).
5. Provide the user with a step-by-step **Manual Events Manager QA Checklist** to test on `localhost` using the Dev Dataset + `META_TEST_EVENT_CODE`.
6. **Create Handoff:** `docs/meta-handoffs/phase-5-handoff.md`.

---

### PHASE 6: Production Pre-Flight & Launch Switch

**Session Goal:** Verify production readiness right before deploying to the live domain.

**Agent Tasks:**

1. Read `docs/meta-handoffs/phase-5-handoff.md`.
2. Verify `event_source_url` resolves to the live HTTPS domain in production (never `localhost`).
3. Verify `client_ip_address` parsing works behind the user's hosting proxy (Vercel/VPS/Cloudflare).
4. Confirm `META_TEST_EVENT_CODE` is omitted from payloads when unset.
5. Output the exact **Production Environment Variables Checklist** and **Post-Launch Verification Steps** (Domain Verification, EMQ target 8.0+ on Purchase, CAPI coverage check).
6. **Create Final Handoff:** `docs/meta-handoffs/phase-6-handoff.md`.

---

## 📝 MANDATORY HANDOFF FILE TEMPLATE

At the end of EVERY phase, the AI agent MUST create `docs/meta-handoffs/phase-<N>-handoff.md` using this exact structure:

```markdown
# Phase <N> Handoff — Meta Pixel & CAPI

- **Date:** YYYY-MM-DD
- **Phase Completed:** Phase <N> — <Phase Name>
- **Status:** Complete / Blocked (explain if blocked)

## 1. Decisions Made & User Confirmations

- (List every business/technical decision confirmed by the user, e.g., `content_ids` format, currency, COD vs online payment flow)

## 2. Files Created or Modified

- `path/to/file.ts` — Brief description of what was added/changed.

## 3. Event Tracking Matrix (Updated Each Phase)

| Event            | Trigger File | `event_id` Format     | Pixel Status | CAPI Status |
| ---------------- | ------------ | --------------------- | ------------ | ----------- |
| PageView         | ...          | `pv_${uuid}`          | ...          | ...         |
| ViewContent      | ...          | `vc_${uuid}`          | ...          | ...         |
| Search           | ...          | `sr_${uuid}`          | ...          | ...         |
| AddToCart        | ...          | `atc_${uuid}`         | ...          | ...         |
| InitiateCheckout | ...          | `ic_${uuid}`          | ...          | ...         |
| Purchase         | ...          | `purchase_${orderId}` | ...          | ...         |

## 4. Verification & Checks Run

- TypeScript check (`npx tsc --noEmit`): PASS / FAIL
- Security check (no token in client files): PASS / FAIL
- Tests run (if any): PASS / FAIL

## 5. Open Questions / Risks / Notes for Next Session

- (Anything the next AI session MUST know before starting Phase <N+1>)

## 6. Next Session Starter Prompt

> "Read `docs/meta-pixel-capi-plan.md` and `docs/meta-handoffs/phase-<N>-handoff.md`, then begin **Phase <N+1>** following all agent rules."
```
