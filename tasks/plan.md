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

### Phase 5: Admin Management Panel (`frontend/admin`) — **MOSTLY DONE (status 2026-12-09)**

Shipped (see git log and the per-feature plans): admin shell + optional 2FA (`plan-auth.md`), 6-page product workspace (Pricing and SEO now separate tabs), brands, media gallery + converter (`plan-media-converter.md`), orders/returns/trash/manual order/edit/print (`plan-orders.md`), inventory, dashboard, sales report (`plan-sales-report.md`), customers, blocklist, courier fraud check (`plan-fraud-check.md`), coupons, **Banners** (admin page + storefront hero from R2, 5.6a/5.6b).

Everything still open is planned below as **Phase R** (re-plan 2026-12-09). The old unchecked 4.7a/b, 5.6c/d, 5.7.3c/d and Phase 6 items in `todo.md` are **superseded** by the R tasks that name them.

---

## Phase R: Remaining Work to Launch (re-plan 2026-12-09)

### R.0 What is actually left (verified against code, not checkboxes)

| Area                          | Today                                                                                              | Gap                                                                                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Settings (`/settings`, owner) | API exists (`settings.controller.ts`: zones, generic `PUT admin/:key`, redirects)                  | No admin page; storefront reads **no** settings and resolves **no** redirects                                                                      |
| Footer & policy pages         | Footer text/links hard-coded in `footer.tsx`; `cms_pages` table exists                             | The 5 footer policy links (`/refund-returns`, `/shipping-details`, `/cancellation-policy`, `/privacy-policy`, `/terms-and-conditions`) are **404** |
| Content sidebar items         | All except Banners open the "coming soon" placeholder                                              | Homepage, Hero Badges, Footer & Contact, Reviews, Menu Manager, Product Reviews, Popup Ads                                                         |
| Product reviews               | Storefront form + list exist, **local state only** (nothing saved); `reviews` table exists, no API | Real submit + moderation                                                                                                                           |
| Promotion banner              | Hard-coded image in `PromotionBannerSection`                                                       | Banners already supports location `promotion`                                                                                                      |
| Carts / Wishlist              | Approved schema (2026-11-28), nothing built                                                        | 5.7.3c / 5.7.3d                                                                                                                                    |
| SEO                           | `generateMetadata` on product page only                                                            | JSON-LD, sitemap, robots, canonical, settings-driven defaults                                                                                      |
| Release                       | CI (lint/typecheck/test/gitleaks/audit/build) + `deploy.yml` exist; V10/V11 open                   | Branch protection, prod cutover + rollback drill, E2E in CI, perf budget gate, prod data seeding                                                   |

### R.1 Architecture decisions for the remaining work

1. **Editable storefront content lives in `site_settings` JSON keys, not new tables**, when it is a small bounded list (footer, menu, hero badges, homepage layout, popups, featured reviews). One shared Zod schema per key in `packages/shared/src/schemas/site-content.ts`; the API validates on `PUT /settings/admin/:key` with a key->schema map (unknown key -> 400). No migration needed. Tables only where rows grow without bound (carts, wishlist, reviews, cms pages: tables already exist or are approved).
2. **One public read for all storefront content**: `GET /settings/public` returns the validated public keys; the storefront fetches it once per request through `fetchSiteContent()` with `next: { tags: ['site-settings'], revalidate: 300 }`. Every settings write POSTs `/api/revalidate?tag=site-settings` (same fire-and-forget pattern as banners). Hard-coded constants in `footer.tsx`, `menu-nav-bar.tsx`, `our-services-section.tsx` become the **fallback** used when the API is unreachable (same rule as the hero).
3. **Policy pages use `cms_pages` + the existing Tiptap editor** (JSON stored, rendered server-side with a whitelist renderer; never `dangerouslySetInnerHTML` of raw HTML — hard rule "no raw unparsed HTML").
4. **Reviews are moderated**: public submit -> `pending`; only `approved` are shown; "verified purchase" is computed server-side (phone matches a delivered order containing the product), never trusted from the client.
5. **Admin pages with no owner screenshot reuse the All Products / Coupons layout** (header + primary button, tabs, bordered table, house `Modal` editor). Storefront UI with no screenshot (policy page layout, popup, wishlist page) is **asked for before building** (CLAUDE.md design rule).
6. **Owner-only writes** for Settings (store identity, SEO/tracking, redirects, delivery charges); owner + manager for Content; staff read-only where a page is visible to them.
7. **Deploy target is Vercel only** (`ruvlora-web`, `ruvlora-admin`, `ruvlora-api`) per `docs/vercel-cicd-runbook.md`; the Docker/Dokploy VPS path (old 6.3a/b) moves to the post-launch backlog (owner, Q6).

### R.2 Coding constraints (every R task)

- Slices of at most 5 files; vertical (shared schema -> API -> admin -> storefront) unless noted. L-sized items are pre-split.
- Zod at every boundary: shared schema is the single source; API uses `ZodValidationPipe`; frontends parse responses with the same schema (`parseOrThrow` pattern from `admin-*-client.ts`).
- Logic changes test-first (Jest in API, Vitest in web/admin/shared). No weakened/skipped tests; Gitleaks-safe fixtures (`'x'.repeat(24)`).
- Tailwind v4 tokens via `@theme` utilities only (never `[var(--...)]`); motion per `DESIGN.md` §5 / ADR-002 with `prefers-reduced-motion`.
- Storefront components stay RSC; client islands only for interaction (popup, wishlist heart, review form). New client JS on `/` must stay within the 80 KB gz first-load budget.
- Admin data via TanStack Query + `adminApiFetch`; mutations invalidate/set the exact query key; optimistic updates roll back on error.
- Accessibility: WCAG 2.2 AA, keyboard operable, visible focus, status by text + colour, dialogs trap focus (house `Modal`).
- Ask first (CLAUDE.md): DB schema changes beyond those already approved, new dependencies, order state machine changes.

### R.3 Performance budgets

| Surface                                  | Budget                                                                                 | How it is checked                                               |
| ---------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Storefront `/`, `/product/[slug]` mobile | Lighthouse Perf ≥ 95, LCP < 2.0 s (4G), CLS < 0.05, INP < 200 ms                       | Lighthouse CI against the Vercel preview in `deploy.yml` (R7.3) |
| First-load JS on `/` and PDP             | < 80 KB gz                                                                             | `next build` output check script in CI (R7.3)                   |
| Storefront content fetches               | 1 settings fetch + 1 banners fetch per page, cached 300 s, tag-revalidated             | Unit tests assert tags; no per-component fetches                |
| Popup                                    | Loaded after idle (`requestIdleCallback`/dynamic import), never blocks LCP, image lazy | Lighthouse diff before/after R3.4                               |
| Images                                   | R2 WebP from the media pipeline (banners preset up to 2560 px), explicit width/height  | Review checklist                                                |
| API list endpoints                       | Paginated (≤ 100 rows), indexed filters, no N+1                                        | Jest + `EXPLAIN` on dev DB for new queries                      |

### R.4 Security requirements

- Public write endpoints (review submit, cart sync, wishlist) are Turnstile-gated where anonymous, throttled (`@Throttle`), size-limited by Zod, and never echo internal errors.
- Links stored by admins (menu, footer, popup, banners) accept only `/path` or `https://` (shared `safeLinkSchema`, already used by banners) — no `javascript:`.
- Rich text (policy pages) rendered from Tiptap JSON with an allow-listed node/mark renderer; links get `rel="noopener noreferrer"` when external.
- Settings keys allow-listed server-side; `PUT` of an unknown key -> 400; every settings/redirect/zone write logged to `audit_logs` (actor, before/after, IP) like the fraud-check settings.
- Customer PII (phones in carts/wishlist/reviews) visible to owner/manager only; carts deleted after 30 days (retention job); reviews show first name + city only.
- Tracking IDs (GA4/GTM) validated by pattern; scripts injected via `next/script` with CSP updated in `next.config.ts` only for those hosts.
- No secrets in frontends; service-role key server-only; new env vars documented in `.env.example` with dummy values.

### R.5 Test strategy

- **Unit (Vitest/Jest)** for every schema, mapper, service method and client helper (pattern: `banners.spec.ts`, `admin-banners-client.spec.ts`).
- **Render tests** (`renderToStaticMarkup`) for new tables/sections.
- **Live smoke** per slice: API on :4100 with the Turnstile test secret, admin/web dev servers, Playwright via the Edge channel (recipe in `HANDOFF.md`), 1440 + 375 widths, test data cleaned up.
- **E2E in CI (R7.1/R7.2)**: storefront COD order -> admin confirm -> invoice print -> stock ledger; content edit -> storefront shows it after revalidation.
- **Accessibility**: axe-core in the Playwright suite for `/`, `/shop`, PDP, checkout, and each new admin page.

### R.6 CI/CD additions

- `ci.yml`: add Playwright E2E job (against Vercel preview, `needs: deploy-preview`) and first-load JS budget check; keep Gitleaks + `pnpm audit --audit-level=high`.
- `deploy.yml`: Lighthouse CI step on preview for `/` and one PDP; fail on budget miss.
- V10: branch protection (`main`: PR + green checks, no force push; `dev`: green checks) and `production` environment approval.
- V11: production cutover + rollback drill, then **seed prod content** (banners, settings, policy pages) before merging to `main` (prod hero/footers depend on it).

### R.7 Build order (dependency graph)

```
R1 Settings foundation (schemas, key map, public read, revalidate)
 ├── R2 Settings page: General · Delivery · Redirects · SEO & tracking
 ├── R3 Content: Footer & Contact + Policy pages · Menu · Hero Badges · Homepage · Popup Ads
 │     └── needs R1 public read + storefront fetchSiteContent
 ├── R4 Reviews: API + storefront wiring · Product Reviews moderation · featured Reviews
 ├── R5 SEO: metadata helper + JSON-LD · sitemap/robots · redirects in proxy (needs R2 redirects)
 ├── R6 Sales extras: Carts (api/web/admin) · Wishlist (api/web/admin)
 └── R7 Release: E2E + a11y in CI · perf budget gate · V10/V11 cutover · prod seeding
```

Order: R1 -> R2 -> R3.1 (policy pages: launch-critical, footer links 404 today) -> R3 rest -> R4 -> R5 -> R7.1-R7.3 -> R6 (post-launch allowed) -> R7.4-R7.5.

### R.8 Task list (detail in `tasks/todo.md` "Phase R")

- **R1 Settings foundation:** R1.1 shared site-content schemas + API key map + audit log · R1.2 storefront `fetchSiteContent` + `site-settings` revalidation · R1.3 polite blocked-checkout message
- **Checkpoint R1**
- **R2 Settings page (owner):** R2.1 shell + General tab · R2.2 Delivery zones tab · R2.3 Redirects tab · R2.4 SEO & tracking tab
- **Checkpoint R2**
- **R3 Content:** R3.1a policy pages API · R3.1b policy pages admin editor · R3.1c storefront policy routes (reading-first design) · R3.1d policy text research + drafts · R3.2 Footer & Contact · R3.3 Menu Manager · R3.4 Hero Badges · R3.5a promotion banner from Banners · R3.5b Homepage sections · R3.6a Popup Ads admin · R3.6b storefront popup
- **Checkpoint R3**
- **R4 Reviews:** R4.1 reviews API (submit/list/verified/manual) · R4.2 storefront wiring · R4.3 Product Reviews moderation + manual entry · R4.4 featured Reviews (homepage)
- **Checkpoint R4**
- **R5 SEO:** R5.1 metadata helper + JSON-LD · R5.2 sitemap + robots · R5.3 redirects in `proxy.ts`
- **Checkpoint R5**
- **R7 Release (part 1):** R7.1 E2E COD flow · R7.2 E2E content + axe · R7.3 perf budget + Lighthouse CI
- **Checkpoint R7a (launch-ready)**
- **R6 Sales extras:** R6.1a/b/c Carts (api/web/admin) · R6.2a/b/c Wishlist (api/web/admin)
- **Checkpoint R6**
- **R7 Release (part 2):** R7.4 branch protection + prod env (V10) · R7.5 prod seed + cutover + rollback drill (V11)
- **Checkpoint R7b (production)**

### R.9 Owner decisions (answered 2026-12-09)

- **Q1 Hero Badges** = the 4 "Our Services" pillars (R3.4).
- **Q2** Reviews (Content) = choose approved reviews featured on the homepage; Product Reviews = moderation queue **plus manual entry** of reviews from existing customers who gave feedback offline (R4.1, R4.3). Honesty rule (PRODUCT.md "never fabricate reviews"): a manual review must be linked to a real customer record, is marked `source: admin`, gets "Verified purchase" only if that customer has a delivered order for the product, and is audit-logged with the admin who entered it.
- **Q3 Homepage** = show/hide, reorder, rename section titles only (R3.5b).
- **Q4 Popups** = follow professional e-commerce practice without disturbing shoppers (rules in R3.6a/b) with a friendly admin (live preview, image guidance, presets).
- **Q5 No designs**: Claude designs the policy pages for an excellent reading experience (R3.1c) and drafts policy text from research of competitor perfume stores, adapted to Ruvlora (BDT, COD, Bangladesh couriers) for owner review (R3.1d); wishlist uses the existing storefront style (R6.2b); popup designed in storefront style (R3.6b).
- **Q6 Hosting** = Vercel only now; VPS/Docker later (old 6.3a/b dropped from launch, kept as post-launch backlog).
- **Q7 Blocked checkout** = show the admin's reason when given, otherwise a polite general message (R1.3).

### R.10 Schema changes needing a go-ahead at task start

- R4.1 `reviews`: add `source` (`customer|admin`), `customer_id` (nullable FK), `created_by` (admin id), `city` — required for manual reviews (Q2). Ask before the migration (CLAUDE.md), with this plan as the proposal.
- R6.1a carts/cart_items, R6.2a wishlist_items: already approved 2026-11-28.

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

| Risk                                                                          | Impact | Mitigation Strategy                                                                                                           |
| ----------------------------------------------------------------------------- | :----: | ----------------------------------------------------------------------------------------------------------------------------- |
| **High COD Return-to-Origin (RTO)**                                           |  High  | Orders stay in `PENDING` until customer is confirmed by phone call. Repeat offenders blocked via `blocked_entities`.          |
| **High-Volume Concurrency Oversell**                                          |  High  | PostgreSQL `SELECT ... FOR UPDATE` inside atomic Drizzle transactions.                                                        |
| **Mobile LCP > 2.0s on 4G**                                                   | Medium | Next.js 16 RSC (zero static client JS); Sharp automated AVIF/WebP generation; Cloudflare CDN edge caching.                    |
| **Admin Credential Hijacking**                                                |  High  | Mandatory TOTP MFA on Supabase Auth; JWT verification via local JWKS; immutable audit log.                                    |
| **Prod content missing at cutover** (hero, footer, policy pages read from DB) |  High  | R7.5 seeds prod content before merging to `main`; storefront falls back to built-in content only when the API is unreachable. |
| **Stale storefront cache after admin edits**                                  | Medium | Tag revalidation (`banners`, `site-settings`) on every write + 300 s TTL safety net; E2E R7.2 asserts edit -> visible.        |
| **Spam/abuse on public review and cart endpoints**                            | Medium | Turnstile + throttling + Zod size limits; moderation queue; 30-day cart retention.                                            |
| **Popup hurting LCP/INP**                                                     | Medium | Idle-loaded client island; Lighthouse CI gate (R7.3).                                                                         |
