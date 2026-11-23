# Implementation Plan: Multi-Brand Perfume E-Commerce (Bangladesh Market)

Source spec: [spec/SPEC-architecture.md](../spec/SPEC-architecture.md)

## Overview

Decompose and orchestrate the full engineering lifecycle for a lean, ultra-fast (Lighthouse 95+, mobile LCP < 2s) fragrance e-commerce platform tailored to Bangladesh (BDT currency, Cash on Delivery only, full-control admin panel, no third-party payment gateway). The architecture leverages Turborepo (Node 26, pnpm 12.21.0), Next.js 16 (App Router & RSC) for both Storefront (`apps/web`) and Admin (`apps/admin`), NestJS 12 on Fastify (`apps/api`), PostgreSQL on Supabase Singapore with Drizzle ORM, and Cloudflare R2 for zero-egress media storage.

---

## Architecture Decisions

1. **Monorepo & Shared Contract Source of Truth:**
   - `packages/shared` houses all Zod schemas and TypeScript DTOs.
   - Any entity or request validation (e.g. checkout DTO, product variant payload) is defined once in `packages/shared` and consumed across `apps/web`, `apps/admin`, and `apps/api`.

2. **Backend Engine: NestJS 12 on Fastify:**
   - Fastify provides 2-3x higher JSON throughput than Express with minimal memory footprint on the VPS.
   - Integrated with `@fastify/helmet` for CSP headers and `@nestjs/throttler` for rate limiting checkout and login attempts.

3. **Authentication & Admin MFA:**
   - Customer Storefront: Guest checkout is primary and frictionless; optional account registration uses Supabase magic link/OTP.
   - Admin Panel: Supabase Auth with **Mandatory TOTP MFA**.
   - API JWT Verification: NestJS verifies tokens locally using `jose` against Supabase JWKS with in-memory key caching, avoiding roundtrip HTTP authentication latency.

4. **Atomic Concurrency for Cash on Delivery (COD):**
   - Stock overselling during high-volume drops is prevented at the database level using PostgreSQL row-level locks (`SELECT ... FOR UPDATE`) inside atomic Drizzle transactions.
   - Order creation, item inserts, stock decrement, and inventory audit logging succeed together or rollback completely.

5. **Pure CSS Dual Invoicing (Zero PDF/Binary Libraries):**
   - Invoicing and packing slips avoid heavy server-side PDF engines (Puppeteer/PDFKit).
   - Implemented via pure print CSS (`@media print`) supporting a dynamic toggle between **Standard A4** format and **80mm POS Thermal Receipt** format.

6. **Next.js 16 React Server Components (RSC):**
   - Storefront catalog and product pages render 100% on the server.
   - Client-side JavaScript is strictly isolated to interactive leaf nodes (cart drawer, filter drawer, search modal), ensuring first-load JS remains < 80 KB.

7. **Media Optimization Pipeline:**
   - Multi-part uploads stream through `apps/api` where Sharp re-encodes images to WebP/AVIF in 3 responsive widths (150px, 600px, 1200px) and uploads to Cloudflare R2 via `aws4fetch`.

8. **Deployment Target: Dokploy & Docker on VPS:**
   - Multi-stage Dockerfiles leverage `turbo prune` to produce minimal production images (< 150MB).
   - Dokploy manages SSL certificates (Let's Encrypt), container routing, and Git deployments.

---

## Task List Summary & Build Order

The work is vertically and sequentially decomposed into 6 phases with strict quality checkpoints:

### Phase 1: Foundation, Tooling & Shared Contracts

- **Task 1.1:** Initialize monorepo workspace, root configuration, Husky & commitlint
- **Task 1.2:** Configure shared TypeScript (6.0.3) and ESLint (10.x) packages
- **Task 1.3:** Define Zod domain schemas and DTO types in `packages/shared`
- **Task 1.4:** Scaffold PostgreSQL database migrations & Drizzle ORM schema

#### Checkpoint 1: Foundation

- [ ] Monorepo installs cleanly; lint and typecheck pass with zero warnings; Drizzle schema validates against Postgres.

### Phase 2: NestJS Fastify API Core, Security & Media Engine

- **Task 2.1:** Bootstrap NestJS 12 with Fastify platform, Helmet & Terminus healthcheck
- **Task 2.2:** Implement global Zod validation pipe and Fastify throttler
- **Task 2.3:** Implement Supabase Auth JWKS verification & RBAC guards (`owner`, `manager`, `staff`)
- **Task 2.4:** Implement Sharp media processor and Cloudflare R2 client (`aws4fetch`)

#### Checkpoint 2: API Core & Security

- [ ] API healthcheck returns 200 OK; Zod pipe rejects invalid payloads; throttler blocks excessive requests; Sharp uploads 3 responsive image sizes to R2.

### Phase 3: Catalog API, Concurrency & Atomic COD Pipeline

- **Task 3.1:** Implement Catalog CRUD (Brands, Fragrance Notes, Products & Variants) with FTS
- **Task 3.2:** Implement Atomic COD Checkout endpoint with `FOR UPDATE` row locks
- **Task 3.3:** Implement Order Lifecycle transitions and stock restoration engine
- **Task 3.4:** Implement Delivery Zones (3 tiers), 301 Redirects & Site Settings

#### Checkpoint 3: Catalog & Order Concurrency

- [ ] Concurrent checkout stress tests pass with zero overselling; cancelled/returned orders restore stock; FTS search returns fast fuzzy matches.

### Phase 4: Admin Management Panel (`apps/admin`)

Page spec: [spec/SPEC-admin-pages.md](../spec/SPEC-admin-pages.md). Missing API endpoints are built as `api` sub-tasks right before the page that needs them.

- **Task 4.1:** Foundation: shell + design tokens, `/admin/auth/me` + owner-only settings guards, MFA login/enrolment, role-based layout + Account
- **Task 4.2:** Order operations: order filters/notes API, orders list, order detail page, call-attempt DB fields, call queue, realtime notice, A4/80mm print
- **Task 4.3:** Catalog: product/variant/brand/note admin APIs, products table, brands & notes pages, Tiptap editor, variant/image editors, product editor
- **Task 4.4:** Inventory & dashboard: stock + summary APIs, inventory stock/adjust, inventory logs, dashboard
- **Task 4.5:** Customers & fraud: customers + blocklist APIs, customers pages, blocklist page
- **Task 4.6:** Storefront & settings: banners API + drag-and-drop page, settings (general/SEO/zones), redirects
- **Deferred (v1.1 admin):** coupons, reviews, CMS pages, homepage sections, audit-log viewer, admin users

#### Checkpoint 4: Admin Panel Ready

- [ ] Admin panel authenticates with MFA; staff can verify COD orders by phone (queue) and update status on mobile; both A4 and 80mm thermal receipts print cleanly; catalog, inventory, customers, blocklist, banners and settings manageable.

### Phase 5: Customer Storefront Application (`apps/web`)

- **Task 5.1:** Scaffold Storefront layout, typography, header & footer with BDT currency
- **Task 5.2:** Build RSC Product Detail Page with Fragrance Note Pyramid & Variant Picker
- **Task 5.3:** Build Shop catalog browsing & multi-attribute filters with `nuqs`
- **Task 5.4:** Build Persistent Zustand Cart sliding drawer with `vaul`
- **Task 5.5:** Build Streamlined COD Checkout page with Cloudflare Turnstile verification
- **Task 5.6:** Implement Dynamic SEO metadata, JSON-LD schemas, sitemap.ts & robots.ts

#### Checkpoint 5: Storefront Verified

- [ ] 100% RSC product page with zero client hydration overhead; Turnstile validates checkout; order lands in database in `PENDING` status.

### Phase 6: System Verification, E2E Testing & Dokploy Production Packaging

- **Task 6.1:** Implement Playwright E2E full fulfillment test suite
- **Task 6.2:** Execute Lighthouse mobile performance audit (Score ≥ 95, LCP < 2.0s)
- **Task 6.3:** Build and verify multi-stage production Docker containers via `docker-compose.prod.yml`

#### Checkpoint 6: Production Launch Ready

- [ ] Complete browse-to-delivery flow passes in headless browser; Lighthouse score ≥ 95; Docker containers build and run cleanly.

---

## Parallelization Opportunities

Once Checkpoint 3 is reached (API contracts, catalog, and checkout endpoints verified), the frontend tracks can execute in parallel:

- **Track 1 (Admin App):** Tasks 4.1 through 4.7.
- **Track 2 (Storefront App):** Tasks 5.1 through 5.6.
- **Sequential Gate:** Phase 6 (E2E & Docker packaging) brings both applications together for full regression testing.

---

## Standing Frontend UI Implementation Protocol

1. **User Design Screenshots (Primary):**
   - For every frontend UI screen and component (in `apps/web` and `apps/admin`), the user will provide design screenshots.
   - The implementation must strictly match the user's provided visual design, layout, spacing, typography, and styling.
2. **Autonomous Design Fallback:**
   - If the user does not have screenshots for a particular view or component, the user will explicitly instruct the agent to design it.
   - The autonomous design will follow modern luxury fragrance e-commerce aesthetics (minimalist, high contrast, clean typography, Tailwind CSS 4, and shadcn/ui primitives).
3. **Design system workflow (Impeccable + agent-skills):**
   - Product truth lives in `PRODUCT.md`; the visual system lives in `DESIGN.md` (created with Impeccable new-work at Task 4.1a, Operate mode for admin).
   - Frontend tasks use `frontend-ui-engineering` + `impeccable` (craft floor before UI edits, `audit`/`polish` before checkpoints) and `accessibility-engineering` at checkpoints.

---

## Risks and Mitigations

| Risk                                 | Impact | Mitigation Strategy                                                                                                  |
| ------------------------------------ | :----: | -------------------------------------------------------------------------------------------------------------------- |
| **High COD Return-to-Origin (RTO)**  |  High  | Orders stay in `PENDING` until customer is confirmed by phone call. Repeat offenders blocked via `blocked_entities`. |
| **High-Volume Concurrency Oversell** |  High  | PostgreSQL `SELECT ... FOR UPDATE` inside atomic Drizzle transactions.                                               |
| **Mobile LCP > 2.0s on 4G**          | Medium | Next.js 16 RSC (zero static client JS); Sharp automated AVIF/WebP generation; Cloudflare CDN edge caching.           |
| **Admin Credential Hijacking**       |  High  | Mandatory TOTP MFA on Supabase Auth; JWT verification via local JWKS; immutable audit log.                           |

---

## Open Questions

All primary architectural decisions have been resolved and incorporated:

1. **Delivery Zones:** 3 tiers confirmed (Inside Dhaka: 80 BDT, Sub-Dhaka / Suburban Metro: 120 BDT, Outside Dhaka: 150 BDT).
2. **Invoicing:** Dual print format confirmed (Standard A4 + 80mm POS Thermal Receipt).
3. **Decants:** Deferred to v1.1 post-MVP.
