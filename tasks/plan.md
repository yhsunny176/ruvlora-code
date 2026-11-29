# Implementation Plan: Multi-Brand Perfume E-Commerce (Bangladesh Market)

Source spec: [spec/SPEC-architecture.md](../spec/SPEC-architecture.md)

## Overview

Decompose and orchestrate the full engineering lifecycle for a lean, ultra-fast (Lighthouse 95+, mobile LCP < 2s) fragrance e-commerce platform tailored to Bangladesh (BDT currency, Cash on Delivery only, full-control admin panel, no third-party payment gateway). The architecture leverages Turborepo (Node 26, pnpm 12.21.0), Next.js 16 (App Router & RSC) for both Storefront (`frontend/web`) and Admin (`frontend/admin`), NestJS 12 on Fastify (`backend/api`), PostgreSQL on Supabase Singapore with Drizzle ORM, and Cloudflare R2 for zero-egress media storage.

---

## Architecture Decisions

1. **Monorepo & Clear Frontend/Backend Separation:**
   - `frontend/web`: Next.js 16 App Router + RSC Customer Storefront (`@ruvlora/web`, built **first**).
   - `frontend/admin`: Next.js 16 Admin Operations Panel (`@ruvlora/admin`, built **second**).
   - `backend/api`: NestJS 12 on Fastify API (`@ruvlora/api`, Phases 1–3 completed).
   - `packages/shared`: Authoritative Zod schemas and TypeScript DTOs consumed across `frontend/web`, `frontend/admin`, and `backend/api`.

2. **Backend Engine: NestJS 12 on Fastify:**
   - Fastify provides 2-3x higher JSON throughput than Express with minimal memory footprint on the VPS.
   - Integrated with `@fastify/helmet` for CSP headers and `@nestjs/throttler` for rate limiting checkout and login attempts.

3. **Authentication & Admin MFA:**
   - Customer Storefront: Guest checkout is primary and frictionless in v1.0 (optional customer accounts deferred to v1.1).
   - Admin Panel: Supabase Auth with **Mandatory TOTP MFA**.
   - API JWT Verification: NestJS verifies tokens locally using `jose` against Supabase JWKS with in-memory key caching, avoiding roundtrip HTTP authentication latency.

4. **Atomic Concurrency for Cash on Delivery (COD):**
   - Stock overselling during high-volume drops is prevented at the database level using PostgreSQL row-level locks (`SELECT ... FOR UPDATE`) inside atomic Drizzle transactions.
   - Order creation, item inserts, stock decrement, and inventory audit logging succeed together or rollback completely.

5. **Pure CSS Dual Invoicing (Zero PDF/Binary Libraries):**
   - Invoicing and packing slips avoid heavy server-side PDF engines (Puppeteer/PDFKit).
   - Implemented via pure print CSS (`@media print`) supporting a dynamic toggle between **Standard A4** format and **80mm POS Thermal Receipt** format.

6. **Next.js 16 React Server Components (RSC) + Restrained GSAP & Lenis Motion ([ADR-002](../docs/decisions/ADR-002-restrained-gsap-motion-and-lenis-smooth-scroll.md)):**
   - Storefront catalog and product pages render 100% on the server.
   - Client-side JavaScript is strictly isolated to interactive leaf nodes (cart drawer, filter drawer, search modal, `SmoothScrollProvider` with `lenis`, and restrained `@gsap/react` reveal/marquee islands), ensuring first-load JS remains within budget and LCP images are never delayed by initial `opacity: 0` animations.

7. **Media Optimization Pipeline:**
   - Multi-part uploads stream through `backend/api` where Sharp re-encodes images to WebP/AVIF in 3 responsive widths (150px, 600px, 1200px) and uploads to Cloudflare R2 via `aws4fetch`.

8. **Deployment Target: Dokploy & Docker on VPS:**
   - Multi-stage Dockerfiles leverage `turbo prune` to produce minimal production images (< 150MB).
   - Dokploy manages SSL certificates (Let's Encrypt), container routing, and Git deployments.

---

## Task List Summary & Build Order

The work is sequentially decomposed into 6 phases with strict quality checkpoints. **Customer Storefront (`frontend/web`) is built first (Phase 4)**, followed by **Admin Panel (`frontend/admin`) (Phase 5)**:

### Phase 1: Foundation, Tooling & Shared Contracts _(Completed)_

- **Task 1.1:** Initialize monorepo workspace, root configuration, Husky & commitlint
- **Task 1.2:** Configure shared TypeScript (6.0.3) and ESLint (10.x) packages
- **Task 1.3:** Define Zod domain schemas and DTO types in `packages/shared`
- **Task 1.4:** Scaffold PostgreSQL database migrations & Drizzle ORM schema

### Phase 2: NestJS Fastify API Core, Security & Media Engine _(Completed)_

- **Task 2.1:** Bootstrap NestJS 12 with Fastify platform, Helmet & Terminus healthcheck
- **Task 2.2:** Implement global Zod validation pipe and Fastify throttler
- **Task 2.3:** Implement Supabase Auth JWKS verification & RBAC guards (`owner`, `manager`, `staff`)
- **Task 2.4:** Implement Sharp media processor and Cloudflare R2 client (`aws4fetch`)

### Phase 3: Catalog API, Concurrency & Atomic COD Pipeline _(Completed)_

- **Task 3.1:** Implement Catalog CRUD (Brands, Fragrance Notes, Products & Variants) with FTS
- **Task 3.2:** Implement Atomic COD Checkout endpoint with `FOR UPDATE` row locks
- **Task 3.3:** Implement Order Lifecycle transitions and stock restoration engine
- **Task 3.4:** Implement Delivery Zones (3 tiers), 301 Redirects & Site Settings

### Phase 4: Customer Storefront Application (`frontend/web`) — **MAJOR PAGES COMPLETED (4.7 SEO Deferred to Pre-Launch)**

Storefront development proceeded **page by page, section by section**, matching owner-provided design screenshots in `ruvlora-design/`:

- **Task 4.1 — Page 1: Landing Page (`/`) — Landing Page Sections (Paired Desktop → Responsive Cadence):**
  - **Task 4.1a _(Completed)_:** Scaffold `frontend/web` (Next.js 16 App Router, Tailwind CSS 4, `Plus Jakarta Sans`, `lenis` + restrained `gsap`/`@gsap/react` motion foundation via `SmoothScrollProvider`) and establish `DESIGN.md`
  - **Task 4.1b _(Completed)_:** **Section 1 — Menu Header** (`StorefrontHeader` matching `ruvlora-design/menu.jpg`) & base `StorefrontFooter`
  - **Task 4.1c _(Completed)_:** **Section 2 — Menu Navigation Buttons (Desktop + GSAP)** (`MenuNavBar` matching `ruvlora-design/navbar.jpg`, hover-only gold underline + GSAP motion)
  - **Task 4.1c-r _(Completed)_:** **Responsive Conversion — Sections 1–2 & Storefront Shell** (Tailwind CSS breakpoints across `320px`, `sm`, `md`, `lg`, `xl`, `1440px`)
  - **Task 4.1d _(Completed)_:** **Section 3 — Banner / Hero Section (Desktop + GSAP)** (editorial hero showcase, typography, subtle GSAP copy reveal without delaying LCP-priority hero media)
  - **Task 4.1d-r _(Completed)_:** **Responsive Conversion — Section 3 Banner / Hero** (Tailwind CSS breakpoints across `320px`, `768px`, `1024px`, `1440px`)
  - **Task 4.1e _(Completed)_:** **Section 4 — Brand Logo Marquee Section (Desktop + GSAP)** (fragrance house logo strip with smooth GSAP ticker loop / hover pause & `prefers-reduced-motion` fallback)
  - **Task 4.1e-r _(Completed)_:** **Responsive Conversion — Section 4 Brand Logo Marquee** (Tailwind CSS breakpoints across `320px`, `768px`, `1024px`, `1440px`)
  - **Task 4.1f _(Completed)_:** **Section 5 — Best Selling Fragrances (Custom GSAP Concave Carousel)** (`BestSellingSection` matching `ruvlora-design/best-selling.jpg` cards & typography in a custom GSAP 3D concave gallery wall)
  - **Task 4.1f-r _(Completed)_:** **Responsive Conversion — Section 5 Best Selling Fragrances** (Tailwind CSS breakpoints across `320px`, `768px`, `1024px`, `1440px`)
  - **Task 4.1g _(Completed)_:** **Section 6 — Seasonal Fragrances (`Winter’s Most Wanted Scents`)** (`SeasonalFragrancesSection` 12-card editorial grid on `#FEF9EF` warm ivory surface + reusable `ProductCard`)
  - **Task 4.1g-r _(Completed)_:** **Responsive Conversion — Section 6 Seasonal Fragrances** (Tailwind CSS breakpoints across `320px`, `768px`, `1024px`, `1440px`)
  - **Task 4.1h _(Completed)_:** **Section 7 — Expanded Brands Mega-Menu (Desktop + GSAP)** (hover/focus mega-menu dropdown under `BRANDS` in `MenuNavBar`, matching owner-provided design / `ruvlora-design/expanded-navbar.jpg` plus any owner-provided brand spotlight images: 3-column layout with `Brands A–Z`, `Featured` brands list, and `Brand of the Month` spotlight card + restrained GSAP open/close transition)
  - **Task 4.1h-r _(Completed)_:** **Responsive Conversion — Section 7 Expanded Brands Mega-Menu** (Tailwind CSS breakpoints across `320px`, `768px`, `1024px`, `1440px`, plus accessible mobile `Brands` expandable sub-menu inside `MobileNavDrawer`)
  - **Task 4.1i _(Completed)_:** **Section 8 — Storefront Footer Section (Desktop + GSAP)** (replace base footer placeholder with full dark luxury `StorefrontFooter` matching owner-provided design / `ruvlora-design/footer.jpg` plus any owner-provided assets: Ruvlora gold crest + brand tagline, `Information` / `Useful Links` / `Get In Touch` columns, bottom hairline with copyright & `Follow Us` social links + restrained GSAP scroll reveal)
  - **Task 4.1i-r _(Completed)_:** **Responsive Conversion — Section 8 Storefront Footer** (Tailwind CSS breakpoints across `320px`, `768px`, `1024px`, `1440px`, stacked mobile columns, `≥ 44px` touch targets, zero horizontal overflow)
  - **Task 4.1j _(Completed)_:** **Section 9 — Text Section (Desktop + GSAP)** (`TextSection` matching `ruvlora-design/text-section.jpg`: centered `Instrument Serif` brand statement with progressive two-tone GSAP `ScrollTrigger` word-reveal and `prefers-reduced-motion` fallback)
  - **Task 4.1j-r _(Completed)_:** **Responsive Conversion — Section 9 Text Section** (Tailwind CSS breakpoints across `320px`, `sm`, `md`, `lg`, `xl`, `1440px`)
  - **Task 4.1k _(Completed)_:** **Section 10 — Our Services Section (Desktop + GSAP)** (`OurServicesSection` matching `ruvlora-design/our-services.jpg`: 4 trust pillars with double-ring gold circular icons and vertical gold hairlines + restrained GSAP staggered reveal)
  - **Task 4.1k-r _(Completed)_:** **Responsive Conversion — Section 10 Our Services** (Tailwind CSS breakpoints across `320px`, `sm`, `md`, `lg`, `xl`, `1440px`)
  - **Task 4.1l _(Completed)_:** **Section 11 — Men Collection (`The Gentleman's Collection`, Desktop + GSAP)** (`MenCollectionSection` matching `ruvlora-design/gentleman's-collection.jpg` with `৳` BDT pricing, shared `ProductCard` quick-action animations, and GSAP `ScrollTrigger.batch` reveal)
  - **Task 4.1l-r _(Completed)_:** **Responsive Conversion — Section 11 Men Collection** (Tailwind CSS breakpoints across `320px`, `sm`, `md`, `lg`, `xl`, `1440px`)
  - **Task 4.1m _(Completed)_:** **Section 12 — Promotion Banner Section (`Scent for Everyone`, Desktop + GSAP)** (`PromotionBannerSection` matching `ruvlora-design/promotion-banner-section.jpg` using `/banner/couple-holding-perfumes.webp`, warm bronze-umber editorial panel, `Shop Your Fragrance` CTA, and GSAP `ScrollTrigger` reveal)
  - **Task 4.1m-r _(Completed)_:** **Responsive Conversion — Section 12 Promotion Banner** (Tailwind CSS breakpoints across `320px`, `sm`, `md`, `lg`, `xl`, `1440px`)
  - **Task 4.1n _(Completed)_:** **Section 13 — Women Collection (`Her Signature Scent`, Desktop + GSAP)** (`WomenCollectionSection` matching `ruvlora-design/her-signature-scent.jpg` with `৳` BDT pricing, shared `ProductCard` quick-action animations, and GSAP `ScrollTrigger.batch` reveal)
  - **Task 4.1n-r _(Completed)_:** **Responsive Conversion — Section 13 Women Collection** (Tailwind CSS breakpoints across `320px`, `sm`, `md`, `lg`, `xl`, `1440px`)
- **Task 4.2 _(Completed)_ — Page 2: Shop & Catalog Page (`/shop`):** Multi-attribute filters (`nuqs` + desktop filter sidebar + mobile `vaul` drawer) and responsive product grid
- **Task 4.3 _(Completed)_ — Page 3: Product Detail Page (`/product/[slug]`):** RSC Fragrance Note Pyramid, Image Gallery & interactive Bottle Variant Picker (matching `ruvlora-design/product-page.jpg` & `ruvlora-design/product-details.jpg`)
- **Task 4.4 _(Completed)_ — Add-to-Cart Sidebar & Cart State:** Persistent Zustand Cart store + auto-opening sliding Add-to-Cart sidebar (`vaul`, right-side drawer on desktop / bottom sheet on mobile) showing added items summary, quantity controls, BDT subtotal, and CTAs to View Cart (`/cart`) & Checkout (`/checkout`)
- **Task 4.5 _(Completed)_ — Page 4: View Cart Page (`/cart`):** Dedicated full-page cart review (`/cart`) with line items, bottle variant details, stock-capped quantity steppers, item removal, empty state, and BDT order summary with `Proceed to Checkout` CTA
- **Task 4.6 _(Completed)_ — Page 5: Guest COD Checkout (`/checkout` & `/order-success/[orderNumber]`):** Cloudflare Turnstile widget, BD phone validation & dynamic delivery zone fee calculation
- **Task 4.7 _(Deferred — run after Admin Product Management / pre-Phase 6)_ — Storefront SEO & Discovery:** Dynamic SEO metadata, JSON-LD schemas, `sitemap.ts` & `robots.ts`

#### Checkpoint 4: Storefront Verified

- [x] Storefront major pages (`/`, `/shop`, `/product/[slug]`, Cart Sidebar, `/cart`, `/checkout`, `/order-success/[orderNumber]`) implemented and matching owner-provided screenshots.
- [ ] Storefront SEO (`Task 4.7`) and live DB/API integration verification completed before Phase 6 launch.

### Phase 5: Admin Management Panel (`frontend/admin`) — **ACTIVE — NEXT UP**

Page spec: [spec/SPEC-admin-pages.md](../spec/SPEC-admin-pages.md). Auth foundation (`GET /admin/auth/me`, TOTP MFA login/enrolment, recovery, middleware route guard) is already completed under [tasks/plan-auth.md](./plan-auth.md). Missing catalog/operations API endpoints are built as `api` sub-tasks right before the page that needs them.

- **Phase 5.1 — Admin Panel UI Redesign & Shell Foundation _(Next)_:** Capture the owner's new admin UI design in `DESIGN.md` and Tailwind CSS v4 `@theme` tokens (`frontend/admin/src/app/globals.css`), redesign shared UI primitives and the `(dashboard)` layout (sidebar, topbar, mobile bottom nav wired to `GET /admin/auth/me`), align `/`, `/account`, auth & system pages (403/404/error), and tighten owner-only guards on `settings.controller.ts` (D1).
- **Phase 5.2 — Product Management Feature (Phased 6-Page Workspace):**
  - **5.2.0 Foundation & Listing:** DB tables (`product_faqs`, `related_products`) + Drizzle migration + shared Zod contracts, admin catalog CRUD APIs (products, brands, notes), `/products` listing table + shared 6-page `ProductEditorShell`, and `/catalog/brands` & `/catalog/notes`.
  - **5.2.1 Page 1 — Product Information** (`/products/new`, `/products/[id]/information`): basics, Tiptap ProseMirror JSON editor, fragrance notes pyramid (top/heart/base).
  - **5.2.2 Page 2 — Pricing & SEO** (`/products/[id]/pricing-seo`): BDT base/compare-at pricing, meta title/description counters, OG image, canonical, `noindex`, SERP preview.
  - **5.2.3 Page 3 — Add Variants** (`/products/[id]/variants`): variant CRUD API + UI (ml, auto-SKU, BDT price/compare-at, initial stock, threshold, active).
  - **5.2.4 Page 4 — Media** (`/products/[id]/media`): product media attach/reorder/primary API + R2 gallery uploader UI with variant linking and alt text.
  - **5.2.5 Page 5 — FAQ** (`/products/[id]/faq`): product FAQs CRUD/reorder API + Q&A manager UI.
  - **5.2.6 Page 6 — Related Products** (`/products/[id]/related`): related products query/sync API + searchable related-products picker & ordering UI.
- **Phase 5.7 — Storefront Go-Live (priority, before rest of 5.3):** live catalog on storefront (no dummy data), end-to-end customer order flow, Sales submenus (All Orders, Add Manual Order, Carts, Wishlist). See `tasks/todo.md` Phase 5.7.
- **Phase 5.3 — Order Operations:** order filters/notes API, `/orders`, `/orders/[id]`, simple call status/note (no call history), realtime notice, dual A4/80mm print CSS & pages.
- **Phase 5.4 — Inventory & Dashboard:** stock + dashboard summary APIs, `/inventory`, `/inventory/logs`, `/` live dashboard with KPIs & lazy Recharts.
- **Phase 5.5 — Customers & Fraud:** customers + blocklist APIs, `/customers`, `/customers/[id]`, `/customers/blocklist`.
- **Phase 5.6 — Storefront Banners & Settings:** banners API + drag-and-drop `/banners`, `/settings` (General, SEO, Delivery Zones, 301 Redirects).
- **Deferred (v1.1):** customer accounts, collections & gift sets, homepage sections, Tiptap CMS pages, coupons & promotions, reviews moderation, audit-log viewer, admin users

#### Checkpoint 5: Admin Panel Ready

- [ ] Admin UI matches owner-provided design screenshots; role-filtered shell + MFA verified.
- [ ] Phased 6-page Product Management workspace (Information, Pricing & SEO, Add Variants, Media, FAQ, Related Products), brands & notes operational.
- [ ] Staff can verify COD orders by phone (Pending filter + called/not-called note) and update status on mobile; both A4 and 80mm thermal receipts print cleanly; inventory, dashboard, customers, blocklist, banners and settings manageable.

### Phase 6: System Verification, E2E Testing & Dokploy Production Packaging

- **Task 6.1:** Implement Playwright E2E full fulfillment test suite
- **Task 6.2:** Execute Lighthouse mobile performance audit (Score ≥ 95, LCP < 2.0s)
- **Task 6.3:** Build and verify multi-stage production Docker containers via `docker-compose.prod.yml`

#### Checkpoint 6: Production Launch Ready

- [ ] Complete browse-to-delivery flow passes in headless browser; Lighthouse score ≥ 95; Docker containers build and run cleanly.

---

## Standing Frontend UI Implementation Protocol

1. **User Design Screenshots (Primary):**
   - For every frontend UI screen and component (in `frontend/web` and `frontend/admin`), the user will provide design screenshots.
   - The implementation must strictly match the user's provided visual design, layout, spacing, typography, and styling.
2. **Design System, Tailwind v4 Tokens & Restrained Motion Protocol:**
   - `DESIGN.md` is authored from the user's storefront and admin screenshots before building UI sections.
   - Both `frontend/web` and `frontend/admin` use native Tailwind CSS v4 utilities backed by `@theme` / `@theme inline` in `globals.css` (never `[var(--...)]` arbitrary-value bracket syntax for design tokens).
   - **GSAP + Lenis ([ADR-002](../docs/decisions/ADR-002-restrained-gsap-motion-and-lenis-smooth-scroll.md) & `DESIGN.md` §5):** Lenis provides global smooth scrolling on the storefront (`SmoothScrollProvider` synced with `gsap.ticker`). GSAP animations (`gsap` + `@gsap/react`) must remain subtle and restrained ("not too much"): gentle `16px` fade-up reveals (`0.6s`, `power2.out`), smooth marquee loops, and note pyramid reveals — never scroll-jacking, never bounce/elastic easings, and never hiding LCP hero images at `opacity: 0`.
   - Frontend tasks use `frontend-ui-engineering` + `impeccable` and `accessibility-engineering` at checkpoints.
3. **Paired Desktop → Responsive Cadence (`frontend/web`):**
   - Each storefront section is built in a mandatory 2-task pair: first the desktop implementation (`1440px` screenshot fidelity + section-suitable GSAP animation), followed immediately by its responsive conversion task (`-r`) using Tailwind CSS breakpoints (`320px`, `sm`, `md`, `lg`, `xl`, `1440px`).

---

## Risks and Mitigations

| Risk                                 | Impact | Mitigation Strategy                                                                                                  |
| ------------------------------------ | :----: | -------------------------------------------------------------------------------------------------------------------- |
| **High COD Return-to-Origin (RTO)**  |  High  | Orders stay in `PENDING` until customer is confirmed by phone call. Repeat offenders blocked via `blocked_entities`. |
| **High-Volume Concurrency Oversell** |  High  | PostgreSQL `SELECT ... FOR UPDATE` inside atomic Drizzle transactions.                                               |
| **Mobile LCP > 2.0s on 4G**          | Medium | Next.js 16 RSC (zero static client JS); Sharp automated AVIF/WebP generation; Cloudflare CDN edge caching.           |
| **Admin Credential Hijacking**       |  High  | Mandatory TOTP MFA on Supabase Auth; JWT verification via local JWKS; immutable audit log.                           |
