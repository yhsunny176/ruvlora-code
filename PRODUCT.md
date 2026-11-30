# Product

<!-- impeccable:product-schema 1 -->

> Scope: shared product record for the whole monorepo — storefront (`frontend/web`) and admin panel (`frontend/admin`). App-specific surface briefs live under `.impeccable/surfaces/`.

## Platform

web

## Users

- **Shoppers (storefront):** Urban Bangladeshi fragrance buyers, Dhaka-first, roughly 20–40, browsing and buying on mobile over 4G. Their job: find and buy a perfume they can trust is 100% authentic, without paying up front (Cash on Delivery).
- **Admin staff (admin panel):** A small invited team with three roles — `owner`, `manager`, `staff`. Their job: verify COD orders by phone before confirming, fulfil and hand parcels to couriers manually, and maintain catalog, inventory, content, and settings.

## Product Purpose

Ruvlora is a multi-brand fragrance e-commerce platform for the Bangladesh market. It sells authentic designer and niche perfumes in BDT, Cash on Delivery only, with guest checkout by default and optional customer accounts. Success means shoppers trust the authenticity enough to order, orders are verified and delivered with low return-to-origin, and stock never oversells.

## Positioning

Authenticity and trust are the core differentiator against grey-market and unverified sellers common in the Bangladeshi fragrance market. Every product decision should reinforce that what the shopper receives is genuine.

## Operating Context

- **Shopping:** Mobile-first, 4G networks; performance budget is Lighthouse ≥ 95 mobile, LCP < 2s, first-load JS < 80 KB gzipped on home and product pages.
- **Order verification ritual:** Every COD order stays `pending` until staff phone the customer and confirm; unreachable/fake orders are cancelled. Lifecycle: pending → confirmed → shipped → delivered, or cancelled / returned (stock restored).
- **Fulfilment:** Manual courier booking with tracking notes; printing via A4 invoice/packing slip and 80mm POS thermal receipt (pure print CSS).
- **Admin device mix:** Desktop-first for catalog, inventory, and settings work; orders, order detail, and COD call verification must work fully on a phone (staff call and confirm on the go).
- **Order volume:** Up to ~50 orders/day at launch, rising to a few hundred per day during sales.

## Capabilities and Constraints

- Currency BDT; payment Cash on Delivery only; no payment gateway at launch.
- Catalog: brands, products with concentration (EDT, EDP, Parfum, Extrait de Parfum, EDC, Attar), gender, variants by volume (ml) as discrete SKUs, fragrance note pyramid (top / heart / base), collections and gift sets.
- Delivery zones: Inside Dhaka (Dhaka district) and Outside Dhaka (all other districts), with admin-editable charges. The district decides the zone; the API rejects a mismatch.
- Anti-fraud: Cloudflare Turnstile, rate limiting, phone/IP blocklist, duplicate-order suspicion flags.
- Admin security: mandatory TOTP MFA, invite-only accounts, role-based permissions (see `spec/SPEC-architecture.md` §5.2), immutable audit logs.
- **v1.0 MVP Scope:**
  - Storefront: Home, `/shop` catalog with multi-attribute filters, `/product/[slug]` with fragrance note pyramid & bottle variant picker, persistent cart drawer, guest COD checkout with Turnstile & delivery zones, `/order-success/[orderNumber]`, SEO metadata / JSON-LD / sitemap / robots.
  - Admin: TOTP MFA auth & RBAC (`owner`, `manager`, `staff`), COD order verification queue & lifecycle transitions, A4 + 80mm thermal print CSS, catalog CRUD (brands, notes, products, variants, images, Tiptap descriptions), inventory ledger, customer directory & phone/IP blocklist, banners, site settings, delivery zones, and 301 redirects.
- **Deferred to v1.1 Post-Launch:**
  - Optional customer accounts (magic link/OTP), collections & gift sets, homepage sections & Tiptap CMS pages, coupons & promotions, customer reviews & moderation, audit-log viewer, admin user invitations, courier API integration, SMS OTP, and decants/travel sprays.

## Brand Commitments

- Name: **Ruvlora**.
- UI language: English-first.
- Logo and brand assets exist and will be provided by the owner; do not invent a logo or substitute placeholder marks as final.

## Evidence on Hand

- No logo files, product photography, testimonials, press, or customer data are in the repository yet. Do not fabricate reviews, customer counts, authenticity certifications, or partnerships.

## Product Principles

1. **Trust before persuasion** — authenticity and honest information (concentration, volume, notes, real price in BDT) outrank promotional noise.
2. **Fast on the phones shoppers actually use** — performance budgets are product requirements, not polish.
3. **COD reality first** — flows assume payment at the door, phone verification, and manual courier handoff.
4. **Admin is a tool for a small team** — efficiency, clarity of order state, and role-appropriate access over expression.
