# Task List: Multi-Brand Perfume E-Commerce (Bangladesh Market)

Source plan: [tasks/plan.md](./plan.md)  
Source spec: [spec/SPEC-architecture.md](../spec/SPEC-architecture.md)  
Conventions: Conventional Commits 1.0.0 (`<type>(<scope>): <subject>`)

---

## Phase 1: Monorepo Foundation, Tooling & Shared Contracts

### Task 1.1: Initialize monorepo workspace and root configurations

**Description:** Configure Turborepo 2.11.13, pnpm 12.21.0, and Node 26 LTS workspace root with package manifests, conventional commits, commitlint, and Husky hooks.

**Acceptance criteria:**

- [x] `pnpm-workspace.yaml` registers `apps/*` and `packages/*`.
- [x] `turbo.json` configures pipelines for `build`, `lint`, `test`, `typecheck`, and `dev` with proper cache outputs and dependencies.
- [x] `.commitlintrc.json` and `.husky/commit-msg` enforce Conventional Commits 1.0.0 format.

**Verification:**

- [x] Configuration valid: `pnpm-workspace.yaml`, `package.json`, and `turbo.json` created with Node 26, pnpm 12.21.0, and Turborepo 2.11.13.
- [x] Conventional commits: Configured with 10 approved types and 8 scopes (`web`, `admin`, `api`, `db`, `shared`, `infra`, `deps`, `seo`).
- [x] Git hooks: `.husky/commit-msg` and `.husky/pre-commit` initialized with lint-staged and commitlint.

**Dependencies:** None  
**Files likely touched:**

- `package.json`
- `pnpm-workspace.yaml`
- `turbo.json`
- `.commitlintrc.json`
- `.husky/commit-msg`

**Estimated scope:** Medium (5 files)

---

### Task 1.2: Configure shared TypeScript and ESLint packages

**Description:** Build `packages/typescript-config` with strict TypeScript 6.0.3 settings and `packages/eslint-config` with ESLint 10 + `typescript-eslint` 8 rules for monorepo packages.

**Acceptance criteria:**

- [x] `packages/typescript-config` provides `tsconfig.base.json` with strict mode enabled.
- [x] `packages/eslint-config` provides shared ESLint flat config.
- [x] Prettier 3.10.1 configured with `prettier-plugin-tailwindcss`.

**Verification:**

- [x] Strict TypeScript: `tsconfig.base.json`, `nextjs.json`, and `nestjs.json` provide typecheck inheritance for Next.js 16 and NestJS 12.
- [x] ESLint Flat Config: `packages/eslint-config/index.js` configured with `typescript-eslint` 8.73.0 and prettier.
- [x] Prettier: `.prettierrc.json` configured with `prettier-plugin-tailwindcss` 0.8.1.

**Dependencies:** Task 1.1  
**Files likely touched:**

- `packages/typescript-config/package.json`
- `packages/typescript-config/tsconfig.base.json`
- `packages/eslint-config/package.json`
- `packages/eslint-config/index.js`
- `.prettierrc.json`

**Estimated scope:** Medium (5 files)

---

### Task 1.3: Define Zod domain schemas and DTO types in `packages/shared`

**Description:** Create authoritative domain validation contracts and inferred TypeScript types in `packages/shared` for Brands, Perfumes, Fragrance Notes, Variants, Delivery Zones (3 tiers: Inside Dhaka, Sub-Dhaka, Outside Dhaka), Coupons, and Orders.

**Acceptance criteria:**

- [x] Zod schemas defined for catalog entities and checkout request DTOs.
- [x] DeliveryZone schema supports 3 default tiers: Inside Dhaka (80 BDT), Sub-Dhaka (120 BDT), and Outside Dhaka (150 BDT).
- [x] Inferred TypeScript types exported from `packages/shared/src/index.ts`.

**Verification:**

- [x] Schemas defined: `catalog.ts`, `delivery.ts`, and `order.ts` created with Zod 4.6.7 validation.
- [x] Bangladesh validation: Enforces `01XXXXXXXXX` and `+8801XXXXXXXXX` phone validation and Turnstile token presence.
- [x] Unit test suite: `packages/shared/tests/schemas.test.ts` created for Vitest test runner.

**Dependencies:** Task 1.2  
**Files likely touched:**

- `packages/shared/package.json`
- `packages/shared/src/schemas/catalog.ts`
- `packages/shared/src/schemas/order.ts`
- `packages/shared/src/schemas/delivery.ts`
- `packages/shared/src/index.ts`

**Estimated scope:** Medium (5 files)

---

### Task 1.4: Scaffold PostgreSQL database migrations & Drizzle ORM schema

**Description:** Define Drizzle ORM 0.45.4 schema models in `backend/api/src/database` covering catalog, inventory logs, orders, coupons, delivery zones, site settings, redirects, and blocked entities with trigram (`pg_trgm`) and FTS indexes.

**Acceptance criteria:**

- [x] Drizzle models created for all entities with foreign key constraints and `on delete` cascades.
- [x] Trigram indexes defined on `products.name`, `brands.name`, and `fragrance_notes.name`.
- [x] Migration generation configured with `drizzle-kit`.

**Verification:**

- [x] Schema models defined: `catalog.ts`, `orders.ts`, and `system.ts` created with proper foreign keys and cascade rules.
- [x] Trigram & B-tree indexes: Created for names, slugs, order numbers, phone numbers, and status columns.
- [x] Database client: `backend/api/src/database/index.ts` instantiates connection pool and Drizzle client.
- [x] Configuration: `backend/api/drizzle.config.ts` configured for PostgreSQL dialect and migrations directory.

---

## Checkpoint: Foundation (Phase 1)

- [x] `package.json`, `pnpm-workspace.yaml`, and `turbo.json` configured for Turborepo 2.11.13 and Node 26 LTS.
- [x] `packages/typescript-config` and `packages/eslint-config` provide strict TS 6.0.3 and ESLint 10 configs.
- [x] `packages/shared` exports domain Zod schemas, inferred types, and Vitest test suite.
- [x] `backend/api` contains complete Drizzle ORM models covering all tables from the architectural spec.
- [x] Foundation reviewed and verified. Ready to advance to Phase 2 (NestJS Fastify API Core & Security).

---

## Phase 2: NestJS Fastify API Core, Security & Media Engine

### Task 2.1: Bootstrap NestJS 12 with Fastify platform, Helmet & Healthcheck

**Description:** Initialize `backend/api` using `@nestjs/platform-fastify`, configure `@fastify/helmet` for strict CSP headers, setup CORS for Storefront and Admin domains, and register `@nestjs/terminus` healthcheck.

**Acceptance criteria:**

- [x] NestJS application boots on Fastify engine with custom JSON logger.
- [x] `@fastify/helmet` applies security headers (`X-Frame-Options: DENY`, strict CSP).
- [x] `/health` endpoint checks database connectivity and returns 200 OK.

**Verification:**

- [x] Fastify bootstrap: `backend/api/src/main.ts` configures `FastifyAdapter`, helmet CSP, and CORS for Storefront and Admin.
- [x] Healthcheck: `backend/api/src/modules/health/health.controller.ts` integrates `@nestjs/terminus` with DB probe.
- [x] App configuration: `backend/api/src/config/app.config.ts` handles typed environment settings.
- [x] Test suite: `backend/api/test/health.controller.spec.ts` verifies health controller behavior.

**Dependencies:** Task 1.4  
**Files likely touched:**

- `backend/api/package.json`
- `backend/api/src/main.ts`
- `backend/api/src/app.module.ts`
- `backend/api/src/modules/health/health.controller.ts`
- `backend/api/src/config/app.config.ts`

**Estimated scope:** Medium (5 files)

---

### Task 2.2: Implement global Zod validation pipe and Fastify throttler

**Description:** Implement custom NestJS `ZodValidationPipe` to strictly validate request bodies against `packages/shared` schemas and strip unknown keys; configure `@nestjs/throttler` for rate-limiting.

**Acceptance criteria:**

- [x] `ZodValidationPipe` catches invalid inputs and formats errors into a consistent JSON response.
- [x] Rate limits defined: 3 orders / 15 mins for checkout; 5 attempts / 15 mins for login; 100 req/min for public API.
- [x] Global exception filter logs errors and suppresses stack traces in production.

**Verification:**

- [x] Zod pipe: `backend/api/src/common/pipes/zod-validation.pipe.ts` parses schemas and strips unknown fields.
- [x] Throttler: `backend/api/src/modules/throttler/` configures `default`, `checkout`, and `auth` limits with Cloudflare proxy IP tracker.
- [x] Global exception filter: `backend/api/src/common/filters/http-exception.filter.ts` standardizes error responses and redacts stack traces in production.
- [x] Unit tests: `backend/api/test/zod-validation.pipe.spec.ts` verifies valid parsing, stripping, and error reporting.

**Dependencies:** Task 2.1  
**Files likely touched:**

- `backend/api/src/common/pipes/zod-validation.pipe.ts`
- `backend/api/src/common/filters/http-exception.filter.ts`
- `backend/api/src/modules/throttler/throttler.module.ts`

**Estimated scope:** Small (3 files)

---

### Task 2.3: Implement Supabase Auth JWKS verification & RBAC guards

**Description:** Implement JWT authentication guard using `jose` to verify Supabase Auth tokens via in-memory cached JWKS public keys, and implement `RolesGuard` to enforce `owner`, `manager`, and `staff` permissions.

**Acceptance criteria:**

- [x] `AuthGuard` extracts Bearer token, validates against Supabase JWKS, and injects user profile into Fastify request.
- [x] `@Roles('owner', 'manager')` decorator restricts sensitive endpoints.
- [x] Unauthorized or expired tokens return 401 Unauthorized; insufficient role returns 403 Forbidden.

**Verification:**

- [x] JWKS auth service: `backend/api/src/modules/auth/auth.service.ts` caches keys with 1-hour TTL and verifies claims.
- [x] Auth guard: `backend/api/src/modules/auth/auth.guard.ts` extracts bearer token and handles `@Public()` exemptions.
- [x] RBAC guard & decorators: `backend/api/src/modules/auth/roles.guard.ts` enforces role hierarchy (`owner` > `manager` > `staff`).
- [x] Unit test suites: `test/auth.guard.spec.ts` and `test/roles.guard.spec.ts` pass token validation and permission checks.

**Dependencies:** Task 2.2  
**Files likely touched:**

- `backend/api/src/modules/auth/auth.guard.ts`
- `backend/api/src/modules/auth/roles.guard.ts`
- `backend/api/src/modules/auth/roles.decorator.ts`
- `backend/api/src/modules/auth/auth.service.ts`

**Estimated scope:** Medium (4 files)

---

### Task 2.4: Implement Sharp media processor and Cloudflare R2 client

**Description:** Build multipart image upload endpoint using `@fastify/multipart`, process images via Sharp 0.35.5 into 3 responsive sizes (150w thumbnail, 600w card, 1200w full in WebP/AVIF), and stream to Cloudflare R2 via `aws4fetch`.

**Acceptance criteria:**

- [x] Validates image MIME type (JPEG, PNG, WebP) and restricts file size to ≤ 10MB.
- [x] Generates thumbnail, card, and full sizes in WebP and AVIF formats with optimal compression.
- [x] Uploads processed buffers to Cloudflare R2 bucket and returns public CDN URLs.

**Verification:**

- [x] R2 Client: `backend/api/src/modules/media/r2-storage.client.ts` uses zero-dependency `aws4fetch`.
- [x] Sharp processor: `backend/api/src/modules/media/media.service.ts` converts to WebP in 3 responsive widths (150w, 600w, 1200w).
- [x] Multipart endpoint: `backend/api/src/modules/media/media.controller.ts` protected with `@Roles('owner', 'manager')`.
- [x] Unit test: `backend/api/test/media.service.spec.ts` verifies 3 sizes generated and uploaded.

---

## Checkpoint: API Core & Security (Phase 2)

- [x] API boots cleanly on Fastify and passes `/health` probe.
- [x] All inputs validated strictly by Zod; rate limiter active for default, checkout, and auth.
- [x] JWKS auth guard verifies tokens and enforces role hierarchies (`owner`, `manager`, `staff`).
- [x] Media upload re-encodes images to 3 responsive sizes and streams to Cloudflare R2.
- [x] Phase 2 API Core & Security verified and completed. Ready for Phase 3 (Catalog API & COD Order Concurrency).

---

## Phase 3: Catalog API, Concurrency & Atomic COD Pipeline

### Task 3.1: Implement Catalog CRUD with Trigram & FTS Search

**Description:** Build NestJS endpoints for Brands, Fragrance Notes, Products, and Product Variants with top/heart/base note associations and PostgreSQL Full-Text Search.

**Acceptance criteria:**

- [x] CRUD endpoints for brands, fragrance notes, and products with variants (ml, price BDT, stock).
- [x] Public `GET /catalog/products` supports search via `pg_trgm` fuzzy matching and FTS.
- [x] Admin mutations trigger Next.js cache revalidation webhook call.

**Verification:**

- [x] Products Service: `backend/api/src/modules/catalog/products.service.ts` supports fuzzy search, filtering by notes/concentration/price, and revalidation dispatch.
- [x] Endpoints: `products.controller.ts`, `brands.controller.ts`, and `notes.controller.ts` provide public views and `@Roles('owner', 'manager')` admin CRUD.
- [x] Module integration: `backend/api/src/modules/catalog/catalog.module.ts` registered in root application.
- [x] Unit test: `backend/api/test/products.service.spec.ts` verifies pagination and listing logic.

**Dependencies:** Task 2.4  
**Files likely touched:**

- `backend/api/src/modules/catalog/products.controller.ts`
- `backend/api/src/modules/catalog/products.service.ts`
- `backend/api/src/modules/catalog/brands.controller.ts`
- `backend/api/src/modules/catalog/notes.controller.ts`
- `backend/api/src/modules/catalog/catalog.module.ts`

**Estimated scope:** Medium (5 files)

---

### Task 3.2: Implement Atomic COD Checkout with row-level locking

**Description:** Build `POST /checkout/cod` executing Turnstile verification, phone/IP blocklist checking, variant row locking (`SELECT ... FOR UPDATE`), atomic stock decrement, order creation, and inventory logging.

**Acceptance criteria:**

- [x] Cloudflare Turnstile token verified with Cloudflare API before processing.
- [x] Phone and IP checked against `blocked_entities` table; rejected if blocked.
- [x] Executes inside a PostgreSQL transaction: locks variant rows, confirms `stock_quantity >= requested_qty`, decrements stock, inserts `orders` + `order_items`, and records `inventory_logs`.
- [x] If stock is insufficient, transaction rolls back and returns 409 Conflict.

**Verification:**

- [x] Anti-fraud service: `backend/api/src/modules/orders/anti-fraud.service.ts` validates Turnstile token and enforces blocklist.
- [x] Atomic transactions: `backend/api/src/modules/orders/orders.repository.ts` uses `FOR UPDATE` row-locking, stock checks, and inventory logging.
- [x] Checkout controller: `backend/api/src/modules/orders/checkout.controller.ts` rate-limited to 3 orders / 15m.
- [x] Unit test suite: `backend/api/test/checkout.service.spec.ts` verifies Turnstile failure, blocklist rejection, stock conflict (409), and order completion.

**Dependencies:** Task 3.1  
**Files likely touched:**

- `backend/api/src/modules/orders/checkout.controller.ts`
- `backend/api/src/modules/orders/checkout.service.ts`
- `backend/api/src/modules/orders/anti-fraud.service.ts`
- `backend/api/src/modules/orders/orders.repository.ts`
- `backend/api/src/modules/orders/orders.module.ts`

**Estimated scope:** Medium (5 files)

---

### Task 3.3: Implement Order Lifecycle transitions and stock restoration

**Description:** Implement order status engine enforcing valid transitions (`PENDING` → `CONFIRMED` → `SHIPPED` → `DELIVERED`). Moving to `CANCELLED` or `RETURNED` atomically restores variant stock with inventory audit logs.

**Acceptance criteria:**

- [x] Enforces valid state machine transitions; disallows invalid jumps (e.g. `DELIVERED` to `PENDING`).
- [x] Transitions to `CANCELLED` or `RETURNED` increment `product_variants.stock_quantity` by ordered amounts.
- [x] Inserts record into `inventory_logs` with change type `order_cancelled_restock` or `order_returned_restock`.
- [x] Records all status transitions in `order_status_history` with admin user ID.

**Verification:**

- [x] Tests pass: Unit/transaction tests in `backend/api/test/orders.service.spec.ts` and `backend/api/test/inventory.service.spec.ts` verify state machine, stock restock, inventory logs, and status history with admin user ID.

**Dependencies:** Task 3.2  
**Files likely touched:**

- `backend/api/src/modules/orders/orders.service.ts`
- `backend/api/src/modules/orders/orders-admin.controller.ts`
- `backend/api/src/modules/inventory/inventory.service.ts`
- `backend/api/src/modules/inventory/inventory.controller.ts`

**Estimated scope:** Medium (4 files)

---

### Task 3.4: Implement Delivery Zones, 301 Redirects & Site Settings

**Description:** Build admin and public endpoints for managing 3 delivery zones (Inside Dhaka, Sub-Dhaka, Outside Dhaka), site settings (meta, tracking IDs), and 301 URL redirect manager.

**Acceptance criteria:**

- [x] `GET /settings/delivery-zones` returns active delivery zones with charges.
- [x] `GET /settings/public` returns store branding, title templates, and validated tracking IDs.
- [x] 301 redirect engine matches requested paths and returns target URL and HTTP status.

**Verification:**

- [x] Tests pass: Integration tests for delivery zone update and redirect lookup.
- [x] Build succeeds: API builds cleanly.

**Dependencies:** Task 3.3  
**Files likely touched:**

- `backend/api/src/modules/settings/delivery-zones.service.ts`
- `backend/api/src/modules/settings/settings.service.ts`
- `backend/api/src/modules/settings/settings.controller.ts`
- `backend/api/src/modules/settings/redirects.service.ts`

**Estimated scope:** Medium (4 files)

---

## Checkpoint: Catalog & Order Concurrency (Phase 3)

- [x] Catalog CRUD and FTS search operational.
- [x] Atomic COD checkout passes concurrency stress test without race conditions or overselling.
- [x] State transitions update inventory ledger accurately on cancel/return.
- [x] 3 delivery zones, site settings, and 301 redirects active.

---

## Phase 4: Customer Storefront Application (`frontend/web`)

> **Planning Strategy ([ADR-001](../docs/decisions/ADR-001-page-by-page-section-driven-storefront-plan.md)) & Motion Architecture ([ADR-002](../docs/decisions/ADR-002-restrained-gsap-motion-and-lenis-smooth-scroll.md)):** Phase 4 is built **page by page, section by section**, starting with the **Landing Page (`/`)**. Every section must match the owner's reference design screenshot in `ruvlora-design/` (or owner-approved visual specification), pair with a suitable GSAP animation via `.agents/skills/gsap-*`, and record new tokens in `DESIGN.md`. **Desktop → Responsive Paired Rule:** Immediately after each desktop section task is completed, the very next task (`-r`) converts that section into a fully responsive layout across Tailwind CSS breakpoints (`320px`, `sm`, `md`, `lg`, `xl`, `1440px`) using `frontend-ui-engineering`. Smooth scroll is powered by **Lenis** (`SmoothScrollProvider` synced with `gsap.ticker`), and **GSAP** (`gsap` + `@gsap/react`) is used with strict editorial restraint ("not too much") per `DESIGN.md` §5.

### Page 1: Landing Page (`/`) — Sections 1–8

### Task 4.1a: Scaffold Storefront shell, Next.js 16 App Router, Google Fonts & Lenis + GSAP Motion Foundation

**Description:** Initialize `frontend/web` on Next.js 16 App Router with Tailwind CSS 4, Google Font optimization (`display: swap`), `SmoothScrollProvider` (`lenis` synced with `gsap.ticker`), and homepage shell.

**Acceptance criteria:**

- [x] Root layout with optimized font subsets (`display: swap`) and `SmoothScrollProvider` (`lenis` + `gsap`).
- [x] Storefront home page renders cleanly with restrained `MOTION_CONFIG` defaults.

**Verification:**

- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 3.4  
**Files likely touched:**

- `frontend/web/package.json`
- `frontend/web/src/app/layout.tsx`
- `frontend/web/src/app/page.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1b: Build Landing Page Section 1 — Storefront Menu Header (& Base Footer)

**Description:** Build responsive storefront Menu Header matching `ruvlora-design/menu.jpg` (brand logo, centered search box `Try Searching “liquid brun”`, `3 Items` + folded-top shopping bag, wishlist heart, user profile icon) and base Storefront Footer.

**Acceptance criteria:**

- [x] Header matches `ruvlora-design/menu.jpg` layout, typography, colors, and iconography (`1440×91` desktop bar, `#FDFDFD` background, `#EEEDE9` bottom hairline, `384×42` search input).
- [x] Footer contains delivery terms, customer service phone, BDT indicator, and copyright.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` passes header/footer component tests.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.1a  
**Files likely touched:**

- `frontend/web/src/components/layout/header.tsx`
- `frontend/web/src/components/layout/footer.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.1c: Build Landing Page Section 2 — Menu Navigation Buttons Bar

**Description:** Build the storefront Menu Navigation Buttons section positioned directly beneath the top Menu Header (`StorefrontHeader`), rendering primary storefront category/collection navigation buttons and active/hover states matching the owner's design reference, and document its layout/typography tokens in `DESIGN.md`.

**Acceptance criteria:**

- [x] Renders accessible navigation landmark (`<nav aria-label="Primary">`) with category/menu buttons matching owner's screenshot layout, spacing, border/pill styling, and typography.
- [x] Supports responsive behavior across desktop (`1440px`) and mobile viewports (clean horizontal scroll or collapsible trigger without horizontal page overflow).
- [x] Integrated into the Landing Page (`frontend/web/src/app/page.tsx`) directly below `StorefrontHeader` and documented in `DESIGN.md`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies navigation links/buttons, active state, and accessibility attributes.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.1b  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/layout/menu-nav-bar.tsx`
- `frontend/web/src/components/layout/mobile-nav-drawer.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/menu-nav-bar.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1c-r: Responsive Conversion — Sections 1–2 & Storefront Shell (Tailwind Breakpoints)

**Description:** Convert the existing customer storefront (`StorefrontHeader`, `MenuNavBar`, `StorefrontFooter`, `StorefrontHomePage`) into a fully responsive layout across all Tailwind CSS breakpoints (`320px` base, `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `1440px` max container) while keeping `1440px` desktop 100% compliant with `menu.jpg` and `navbar.jpg`.

**Acceptance criteria:**

- [x] Unified container gutter scale (`px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`) applied across Header, Primary Navbar, Main shell (`overflow-x-clip`), and Footer.
- [x] Header scales cleanly down to `320px` with compact mobile cart label (`{count}` `< 380px`, `{count} Items` `380px+`), responsive logo/search widths (`260px`/`360px`/`384px`), and `40px` mobile icon tap targets.
- [x] `MenuNavBar` renders an accessible mobile hamburger trigger (`< md`) opening a slide-over `MobileNavDrawer` (`role="dialog"`, `data-lenis-prevent`, `52px` touch rows, GSAP slide-in), while keeping the `md+` 7-column layout (`md` `12px`, `lg` `14px`, `xl`/`1440px` `16px`) and touch-safe GSAP hover underline.
- [x] Desktop → Responsive paired task workflow documented in `.agents/skills/ruvlora-workflow/SKILL.md`, `DESIGN.md`, `SKILLS.md`, `tasks/plan.md`, `tasks/todo.md`, and `tasks/HANDOFF.md`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive breakpoint classes in `header.spec.ts` and `menu-nav-bar.spec.tsx`.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1c  
**Files likely touched:**

- `frontend/web/src/components/layout/header.tsx`
- `frontend/web/src/components/layout/menu-nav-bar.tsx`
- `frontend/web/src/components/layout/mobile-nav-drawer.tsx`
- `frontend/web/src/components/layout/footer.tsx`
- `frontend/web/src/app/page.tsx`
- `DESIGN.md`, `SKILLS.md`, `.agents/skills/ruvlora-workflow/SKILL.md`

**Estimated scope:** Medium (6–8 files)

---

### Task 4.1d: Build Landing Page Section 3 — Banner / Hero Section (Desktop + GSAP)

**Description:** Build the above-the-fold Landing Page Banner / Hero Section featuring editorial fragrance imagery, headline/subheadline hierarchy, and primary call-to-action button(s) matching the owner's design reference, optimized for Mobile LCP < 2.0s.

**Acceptance criteria:**

- [x] Matches owner's Banner / Hero screenshot dimensions, grid/overlay alignment, typography scale, and CTA button styling (documented in `DESIGN.md`).
- [x] Hero visual uses LCP-priority loading (`fetchPriority="high"` / eager loading, explicit dimensions to prevent CLS = 0) and is NEVER hidden at `opacity: 0` on initial paint; any GSAP entrance animation is strictly limited to subtle editorial copy/CTA reveal (`DESIGN.md` §5).
- [x] Integrated into `frontend/web/src/app/page.tsx` as Section 3 directly below the Menu Navigation Buttons bar.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies hero heading, CTA link(s), and image attributes.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.1c-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/hero-banner.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/hero-banner.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1d-r: Responsive Conversion — Section 3 Banner / Hero (Tailwind Breakpoints)

**Description:** Convert `HeroBanner` into a responsive layout across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` using Tailwind CSS breakpoints while preserving `1440px` desktop alignment, zero CLS, and Mobile LCP < 2.0s.

**Acceptance criteria:**

- [x] Hero height, focal framing, typography scale, and CTA touch targets adapt cleanly across `320px`, `768px`, `1024px`, and `1440px` with zero horizontal overflow.
- [x] GSAP copy reveal and responsive media sizing respect `prefers-reduced-motion` and keep `1440px` desktop layout compliant.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive Tailwind classes and accessible CTA/image markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1d  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/hero-banner.tsx`
- `frontend/web/test/hero-banner.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1e: Build Landing Page Section 4 — Brand Logo Marquee Section (Desktop + GSAP)

**Description:** Build the Brand Logo Marquee section showcasing partner/featured perfume house logos directly below the Hero Banner, matching the owner's design reference with smooth, accessible motion (`prefers-reduced-motion` compliant).

**Acceptance criteria:**

- [x] Displays fragrance brand logos with exact spacing, container borders/background, monochrome/ink treatment, and sizing from the owner's design reference (documented in `DESIGN.md`).
- [x] Marquee animation uses a restrained GSAP horizontal loop (or CSS/GSAP hybrid) that pauses/decelerates smoothly on hover/focus and respects `prefers-reduced-motion: reduce` (falls back to static or scrollable track without layout shift).
- [x] Duplicate marquee tracks (if animated) mark cloned nodes `aria-hidden="true"` so screen readers announce each brand once.
- [x] Integrated into `frontend/web/src/app/page.tsx` as Section 4 below `HeroBanner`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies brand logo rendering, links/labels, and accessible duplicate track handling.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.1d-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/brand-logo-marquee.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/brand-logo-marquee.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1e-r: Responsive Conversion — Section 4 Brand Logo Marquee (Tailwind Breakpoints)

**Description:** Convert `BrandLogoMarquee` into a responsive layout across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` using Tailwind CSS breakpoints while preserving `1440px` desktop layout and accessible `prefers-reduced-motion` behavior.

**Acceptance criteria:**

- [x] Logo sizing, inter-item gaps, edge masks, and marquee container padding adapt cleanly across `320px`, `768px`, `1024px`, and `1440px` with zero horizontal page overflow.
- [x] Touch/reduced-motion fallback remains usable and accessible on mobile devices.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive Tailwind classes and accessible marquee markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1e  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/brand-logo-marquee.tsx`
- `frontend/web/test/brand-logo-marquee.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1f: Build Section 5 — Best Selling Fragrances (Custom GSAP Concave Carousel)

**Description:** Build the Best Selling Fragrances section (`BestSellingSection`) matching the product card and header typography in `ruvlora-design/best-selling.jpg` while showcasing products in a custom GSAP 3D concave gallery-wall carousel (with zero React Bits dependencies).

**Acceptance criteria:**

- [x] Section header centered with flanking `#CE9933` hairlines + `Instrument Serif` `Best Selling Fragrances` and bottom outline-to-solid `Explore All Fragrances` CTA linking to `/shop?sort=best-selling`.
- [x] Product cards preserve `best-selling.jpg` visual geometry (`aspect-[302/360]` `#F0F0F4` frame, studio `.webp` photography, single-line title, `Tk.` BDT strikethrough + sale pricing).
- [x] Custom GSAP 3D concave gallery wall (`useGSAP`, `ScrollTrigger` reveal, pointer drag with momentum snap, keyboard arrows, Prev/Next + hairline pagination, `prefers-reduced-motion: reduce` 4-column grid fallback) integrated into `frontend/web/src/app/page.tsx`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies concave 3D math helpers and SSR markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1e-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/best-selling-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/best-selling-section.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1f-r: Responsive Conversion — Section 5 Best Selling Fragrances (Tailwind Breakpoints)

**Description:** Convert `BestSellingSection` into a fully responsive layout across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` using Tailwind CSS breakpoints while preserving desktop `1440px` concave gallery fidelity and zero horizontal overflow.

**Acceptance criteria:**

- [x] Concave card sizing, 3D radius/perspective scaling, header stacking, and controls adapt cleanly across `320px`, `768px`, `1024px`, and `1440px` with zero horizontal page overflow and `≥ 44px` touch targets (edge gradient masks isolated to card viewport; mobile controls inset inward).
- [x] Mobile touch swipe and reduced-motion grid fallback remain smooth and accessible on small viewports.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive layout classes and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1f  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/best-selling-section.tsx`
- `frontend/web/test/best-selling-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1g: Build Section 6 — Seasonal Fragrances (`Winter’s Most Wanted Scents`, Warm Ivory `#FEF9EF`)

**Description:** Add `--color-surface-warm` (`#FEF9EF`) to `DESIGN.md` and `globals.css`, extract reusable `ProductCard` from `BestSellingSection`, and build Section 6 (`SeasonalFragrancesSection`) highlighting **Winter’s Most Wanted Scents** with 12 winter-demanded cards in a normal 4-column desktop editorial grid (no concave 3D design) and restrained GSAP `ScrollTrigger.batch()` row reveals.

**Acceptance criteria:**

- [x] `--color-surface-warm` (`#FEF9EF`) added to `globals.css` (`:root` + `@theme inline`) and documented in `DESIGN.md` (§2 & §4.6).
- [x] Reusable `ProductCard` extracted to `frontend/web/src/components/product/product-card.tsx` preserving `DESIGN.md` §4.5 & §5.1.1 quick-action hover/focus animations and reused in `BestSellingSection` and `SeasonalFragrancesSection`.
- [x] `SeasonalFragrancesSection` renders centered `Winter’s Most Wanted Scents` heading with flanking `#CE9933` hairlines, engaging seasonal subtitle, 12-card grid on `#FEF9EF`, outline-to-solid `View All Winter Collection` CTA (`/shop?season=winter`), and `useGSAP` + `ScrollTrigger.batch()` reveal integrated in `frontend/web/src/app/page.tsx`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies warm ivory surface, 12-card normal grid, card quick actions, and prop overrides.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1f-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/product/product-card.tsx`
- `frontend/web/src/components/home/best-selling-section.tsx`
- `frontend/web/src/components/home/seasonal-fragrances-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/seasonal-fragrances-section.spec.tsx`

**Estimated scope:** Medium (7 files)

---

### Task 4.1g-r: Responsive Conversion — Section 6 Seasonal Fragrances (Tailwind Breakpoints)

**Description:** Ensure `SeasonalFragrancesSection` and `ProductCard` adapt cleanly across `320px`, `768px`, `1024px`, and `1440px` using Tailwind CSS breakpoints (`grid-cols-1` capped to first 4 cards on `< sm`, `sm:grid-cols-2` on tablet, `lg:grid-cols-4` on desktop), unified storefront gutter, `≥ 44px` mobile touch targets, and `View All Winter Collection` CTA.

**Acceptance criteria:**

- [x] Card grid renders 1 column (`grid-cols-1`, first 4 cards) on mobile (`< 640px`), 2 columns (`sm:grid-cols-2`, all 12 cards) on tablet, and 4 columns (`lg:grid-cols-4`, all 12 cards) on desktop across `320px–1440px` with zero horizontal overflow and `≥ 44px` touch targets.
- [x] Reduced-motion users see header, visible cards, and `View All Winter Collection` CTA immediately without waiting for scroll triggers.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive 1-col mobile / 2-col tablet / 4-col desktop grid classes and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1g  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/product/product-card.tsx`
- `frontend/web/src/components/home/seasonal-fragrances-section.tsx`
- `frontend/web/test/seasonal-fragrances-section.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1h: Build Section 7 — Expanded Brands Mega-Menu on Hover (Desktop + GSAP)

**Description:** Build the full-width expanded `Brands` mega-menu dropdown anchored below `MenuNavBar` when hovering or keyboard-focusing the `BRANDS` navigation item, matching `ruvlora-design/expanded-navbar.jpg` and any updated/spotlight images provided by the owner before implementation.

**Acceptance criteria:**

- [x] Full-width dropdown panel opens cleanly below `MenuNavBar` on desktop (`md+`) when hovering or keyboard-focusing `BRANDS`, keeping the `#CE9933` gold underline locked on `BRANDS` while pointer or focus remains within the trigger or panel.
- [x] Renders the 3-column layout matching `ruvlora-design/expanded-navbar.jpg` (`Brands A-Z`, `Featured` — `Armaf`, `French Avenue`, `Lattafa`, `Rasasi`, `Rayhaan`, and `Brand of the Month` — `French Avenue` spotlight with owner-provided image and `Explore Now` link).
- [x] Uses restrained GSAP (`useGSAP`) reveal/dismiss animation respecting `prefers-reduced-motion: reduce`, supports `Escape` key dismissal, and provides WCAG-compliant disclosure/menu semantics (`aria-expanded`, `aria-controls`).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies Brands mega-menu content, accessibility attributes, and hover/focus interaction.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1g-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/layout/menu-nav-bar.tsx`
- `frontend/web/src/components/layout/brands-mega-menu.tsx`
- `frontend/web/test/menu-nav-bar.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1h-r: Responsive Conversion — Section 7 Expanded Brands Mega-Menu (Tailwind Breakpoints)

**Description:** Adapt the Brands mega-menu across `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` without horizontal overflow, and add an accessible expandable `Brands` section/accordion inside `MobileNavDrawer` (`< md`, `320px+`).

**Acceptance criteria:**

- [x] Desktop mega-menu column spacing, typography, and spotlight image scale cleanly across `768px`, `1024px`, `1280px`, and `1440px` with zero horizontal page overflow.
- [x] Mobile (`< md`, `320px+`) renders an accessible expandable `Brands` accordion inside `MobileNavDrawer` with `≥ 44px` touch targets and `data-lenis-prevent` preserved.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive mega-menu classes and mobile `Brands` drawer disclosure.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1h  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/layout/brands-mega-menu.tsx`
- `frontend/web/src/components/layout/mobile-nav-drawer.tsx`
- `frontend/web/test/menu-nav-bar.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1i: Build Section 8 — Storefront Footer Section (Desktop + GSAP)

**Description:** Upgrade `StorefrontFooter` from the Task 4.1b base placeholder to the full dark-surface luxury footer matching `ruvlora-design/footer.jpg` and any additional/updated images provided by the owner before implementation.

**Acceptance criteria:**

- [x] Dark footer surface tokens documented in `DESIGN.md` and `frontend/web/src/app/globals.css`.
- [x] Left column renders the gold Ruvlora emblem/wordmark and authentic fragrances tagline; right area renders three columns (`Information`: Refund & Returns, Shipping Details, Cancellation Policy, Privacy Policy, Terms & Conditions; `Useful Links`: All Perfumes, Brands, Men, Women, Sale; `Get In Touch`: phone, Bashundhara R/A, 1219, Dhaka, Bangladesh).
- [x] Full-width bottom hairline divider separates copyright (`© 2026 Ruvlora. All Rights Reserved.`) on the left and `Follow Us:` (`Facebook`, `Instagram` with icons) on the right, paired with a restrained GSAP `ScrollTrigger` reveal (`once: true`, `prefers-reduced-motion` compliant).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies footer columns, links, contact details, social links, and accessibility landmarks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1h-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/layout/footer.tsx`
- `frontend/web/test/footer.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1i-r: Responsive Conversion — Section 8 Storefront Footer (Tailwind Breakpoints)

**Description:** Convert `StorefrontFooter` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, clean multi-column stacking on mobile/tablet, `≥ 44px` mobile tap targets, and zero horizontal overflow while preserving strict `1440px` desktop fidelity.

**Acceptance criteria:**

- [x] Footer columns stack cleanly across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` with unified container gutters and zero horizontal overflow.
- [x] All footer links, phone link, and social links meet `≥ 44px` touch target height on mobile (`< md`) while preserving exact `1440px` desktop proportions.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive grid/stacking classes and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1i  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/layout/footer.tsx`
- `frontend/web/test/footer.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1j: Build Section 9 — Text Section (Desktop + GSAP)

**Description:** Build `TextSection` (`frontend/web/src/components/home/text-section.tsx`) matching `ruvlora-design/text-section.jpg` and mount it on the storefront landing page (`frontend/web/src/app/page.tsx`) in the editorial cadence.

**Acceptance criteria:**

- [x] Section typography, centered layout, and muted/active editorial statement tokens documented in `DESIGN.md` and `frontend/web/src/app/globals.css`.
- [x] Renders centered `Instrument Serif` statement (`"Bringing together Middle Eastern, niche and designer fragrances under RUVLORA, with every bottle 100% authentic and a collection curated for those who want to smell as premium as they look."`) with dark active emphasis (`#26150E` / `#343430`) transitioning from muted warm stone (`#9E9D99`).
- [x] Restrained GSAP `ScrollTrigger` word-by-word contrast reveal (`scrub` or `once: true` progressive ink transition) wrapped in `gsap.matchMedia()` so `prefers-reduced-motion: reduce` displays full readable contrast immediately.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies statement copy, editorial serif typography, GSAP animation hooks, and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1i-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/home/text-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/text-section.spec.tsx`

**Estimated scope:** Small (5 files)

---

### Task 4.1j-r: Responsive Conversion — Section 9 Text Section (Tailwind Breakpoints)

**Description:** Convert `TextSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, fluid serif font sizing/line-height, and zero horizontal overflow while preserving strict `1440px` desktop proportions.

**Acceptance criteria:**

- [x] Fluid `Instrument Serif` scale and vertical padding adapt cleanly across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` with unified storefront gutters and zero horizontal overflow.
- [x] Preserves crisp line balance and readable contrast at all viewport widths without clipping.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive typography, container gutters, and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1j  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/text-section.tsx`
- `frontend/web/test/text-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1k: Build Section 10 — Our Services Section (Desktop + GSAP)

**Description:** Build `OurServicesSection` (`frontend/web/src/components/home/our-services-section.tsx`) matching `ruvlora-design/our-services.jpg` and mount it on `frontend/web/src/app/page.tsx`.

**Acceptance criteria:**

- [x] Warm surface tokens (`#F7F3EC` / `--color-surface-subtle` or `#F6F2EA` matching `our-services.jpg`) documented in `DESIGN.md` and `frontend/web/src/app/globals.css`.
- [x] Renders 4 trust pillars separated by vertical `#CE9933` gold hairlines:
  1. `Straight From The Source` — `100% Genuine Fragrances, From Trusted Suppliers.`
  2. `Delivered To Your Doorstep` — `Anywhere Across Bangladesh, All 64 Districts.`
  3. `Top Brands, One Place` — `Designer, Niche & Arabian Perfumes In One Store.`
  4. `Cash On Delivery` — `Pay When It Reaches You.`
- [x] Each pillar renders the double-ring circular `#CE9933` gold icon badge (`@deemlol/next-icons` or exact vector match) paired with a restrained GSAP `ScrollTrigger` staggered pillar entrance (`once: true`, `prefers-reduced-motion` compliant).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies all 4 service pillars, copy, icon badges, dividers, and GSAP hooks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1j-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/home/our-services-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/our-services-section.spec.tsx`

**Estimated scope:** Small (5 files)

---

### Task 4.1k-r: Responsive Conversion — Section 10 Our Services (Tailwind Breakpoints)

**Description:** Convert `OurServicesSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront gutters, 1-column mobile → 2-column tablet → 4-column desktop grid, adaptive dividers, and zero horizontal overflow.

**Acceptance criteria:**

- [x] Pillars stack cleanly (`1 col` on `< sm`, `2 cols` on `sm`/`md`, `4 cols` on `lg+`) with unified storefront container gutters and zero horizontal overflow.
- [x] Vertical gold dividers adapt cleanly across breakpoints without awkward orphaned borders.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive grid classes and accessible structure.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1k  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/our-services-section.tsx`
- `frontend/web/test/our-services-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1l: Build Section 11 — Men Collection (`The Gentleman's Collection`, Desktop + GSAP)

**Description:** Build `MenCollectionSection` (`frontend/web/src/components/home/men-collection-section.tsx`) matching `ruvlora-design/gentleman's-collection.jpg` using the shared `ProductCard` component (`৳` BDT pricing + mandatory quick-action animations) and mount it on `frontend/web/src/app/page.tsx`.

**Acceptance criteria:**

- [x] Centered `Instrument Serif` heading (`The Gentleman's Collection`) flanked symmetrically by `#CE9933` gold hairlines.
- [x] 4-column desktop editorial product grid using shared `ProductCard` (`aspect-[302/360]` `#F0F0F4` frame, `৳` BDT pricing with compare-at strikethrough, top-right Add to Favourite micro-bloom, bottom Add to Cart hover/focus reveal per `DESIGN.md` §5.1.1) and optional bottom CTA (`/shop?gender=male`) if applicable.
- [x] Restrained GSAP `ScrollTrigger.batch` staggered card entrance (`y: 16 → 0`, `0.6s`, `0.07s` stagger, `once: true`, `prefers-reduced-motion` compliant).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies section heading, 4 men's fragrance cards, `৳` BDT pricing, quick-action animations, and GSAP hooks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1k-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/men-collection-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/men-collection-section.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1l-r: Responsive Conversion — Section 11 Men Collection (Tailwind Breakpoints)

**Description:** Convert `MenCollectionSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, `1-col` (`< sm`) / `2-col` (`sm`/`md`) / `4-col` (`lg+`) grid, visible mobile Add to Cart buttons (`≥ 44px`), and zero horizontal overflow.

**Acceptance criteria:**

- [x] Responsive product grid adapts cleanly across `320px–1440px` with unified gutters and zero horizontal overflow.
- [x] Mobile & tablet cards show solid `≥ 44px` Add to Cart controls while desktop (`lg+`) preserves hover/focus reveal.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive grid classes and accessible controls.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1l  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/men-collection-section.tsx`
- `frontend/web/test/men-collection-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1m: Build Section 12 — Promotion Banner Section (`Scent for Everyone`, Desktop + GSAP)

**Description:** Build `PromotionBannerSection` (`frontend/web/src/components/home/promotion-banner-section.tsx`) matching `ruvlora-design/promotion-banner-section.jpg` using `frontend/web/public/banner/couple-holding-perfumes.webp` and mount it on `frontend/web/src/app/page.tsx`.

**Acceptance criteria:**

- [x] Warm bronze-umber panel surface token documented in `DESIGN.md` and `frontend/web/src/app/globals.css`.
- [x] Split editorial banner inside the unified `1440px` container: left photographic panel (`/banner/couple-holding-perfumes.webp`), right warm dark-olive/bronze panel with `Instrument Serif` heading (`Scent for Everyone`), supporting copy (`"Perfumes for him, for her and for everyone. Explore Middle Eastern, niche and designer fragrances, all 100% authentic and made to last. There's a note for every mood and every moment. Whether it's your daily signature or a scent for special occasions, you'll find it here. Delivered across Bangladesh."`), and underlined `Shop Your Fragrance` CTA link (`/shop`).
- [x] Restrained GSAP `ScrollTrigger` editorial reveal (`once: true`, `prefers-reduced-motion` compliant) on copy/CTA without hiding the visual behind long delays.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies banner image, heading, copy, `Shop Your Fragrance` link, tokens, and GSAP hooks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1l-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/home/promotion-banner-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/promotion-banner-section.spec.tsx`

**Estimated scope:** Small (5 files)

---

### Task 4.1m-r: Responsive Conversion — Section 12 Promotion Banner (Tailwind Breakpoints)

**Description:** Convert `PromotionBannerSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` with stacked image-above-copy on mobile/tablet (`< lg`), side-by-side split on `lg+`, unified container gutters, `≥ 44px` mobile CTA tap target, and zero horizontal overflow.

**Acceptance criteria:**

- [x] Photo and editorial copy panel stack cleanly on `< lg` with proper `aspect` framing (`object-cover`) and align side-by-side on `lg+` (`1440px` fidelity).
- [x] `Shop Your Fragrance` link meets `≥ 44px` tap target on mobile (`< md`) with zero horizontal overflow.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive stacking classes, gutters, and accessible CTA markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1m  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/promotion-banner-section.tsx`
- `frontend/web/test/promotion-banner-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1n: Build Section 13 — Women Collection (`Her Signature Scent`, Desktop + GSAP)

**Description:** Build `WomenCollectionSection` (`frontend/web/src/components/home/women-collection-section.tsx`) matching `ruvlora-design/her-signature-scent.jpg` using the shared `ProductCard` component (`৳` BDT pricing + mandatory quick-action animations) and mount it on `frontend/web/src/app/page.tsx`.

**Acceptance criteria:**

- [x] Centered `Instrument Serif` heading (`Her Signature Scent`) flanked symmetrically by `#CE9933` gold hairlines.
- [x] 4-column desktop editorial product grid using shared `ProductCard` (`aspect-[302/360]` `#F0F0F4` frame, `৳` BDT pricing with compare-at strikethrough, top-right Add to Favourite micro-bloom, bottom Add to Cart hover/focus reveal per `DESIGN.md` §5.1.1) linking women's collection discovery cleanly (`/shop?gender=female`).
- [x] Restrained GSAP `ScrollTrigger.batch` staggered card entrance (`y: 16 → 0`, `0.6s`, `0.07s` stagger, `once: true`, `prefers-reduced-motion` compliant).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies section heading, 4 women's fragrance cards, `৳` BDT pricing, quick-action animations, and GSAP hooks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1m-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/women-collection-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/women-collection-section.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1n-r: Responsive Conversion — Section 13 Women Collection (Tailwind Breakpoints)

**Description:** Convert `WomenCollectionSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, `1-col` (`< sm`) / `2-col` (`sm`/`md`) / `4-col` (`lg+`) grid, visible mobile Add to Cart buttons (`≥ 44px`), and zero horizontal overflow.

**Acceptance criteria:**

- [x] Responsive product grid adapts cleanly across `320px–1440px` with unified gutters and zero horizontal overflow.
- [x] Mobile & tablet cards show solid `≥ 44px` Add to Cart controls while desktop (`lg+`) preserves hover/focus reveal.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive grid classes and accessible controls.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1n  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/women-collection-section.tsx`
- `frontend/web/test/women-collection-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint: Landing Page Sections 1–13 (4.1)

- [x] Section 1: Menu Header (`StorefrontHeader`) matches `ruvlora-design/menu.jpg` and is responsive across `320px–1440px`.
- [x] Section 2: Menu Navigation Buttons (`MenuNavBar`) matches `ruvlora-design/navbar.jpg`, uses GSAP entrance + hover-only gliding underline, and is responsive across `320px–1440px`.
- [x] Section 3: Banner / Hero Section (`HeroBanner`) matches owner design (`4.1d`) and passes responsive breakpoints (`4.1d-r`) with zero CLS and high-priority LCP image.
- [x] Section 4: Brand Logo Marquee (`BrandLogoMarquee`) matches owner design (`4.1e`) and passes responsive breakpoints (`4.1e-r`) while honouring `prefers-reduced-motion`.
- [x] Section 5: Best Selling Fragrances (`BestSellingSection`) built with custom GSAP 3D concave carousel (`4.1f`) and passes responsive breakpoints (`4.1f-r`).
- [x] Section 6: Seasonal Fragrances — `Winter’s Most Wanted Scents` (`SeasonalFragrancesSection`) built as 12-card normal editorial grid (`grid-cols-1` capped to 4 on `< sm` / `sm:grid-cols-2` / `lg:grid-cols-4`) on `#FEF9EF` (`--color-surface-warm`) with `View All Winter Collection` CTA (`4.1g` & `4.1g-r`).
- [x] Section 7: Expanded Brands Mega-Menu on hover/focus (`4.1h` & `4.1h-r`) matches `ruvlora-design/expanded-navbar.jpg` + owner-provided images and is responsive across `320px–1440px`.
- [x] Section 8: Storefront Footer Section (`StorefrontFooter`, `4.1i` & `4.1i-r`) matches `ruvlora-design/footer.jpg` + owner-provided images and is responsive across `320px–1440px`.
- [x] Section 9: Text Section (`TextSection`, `4.1j` & `4.1j-r`) matches `ruvlora-design/text-section.jpg` with restrained GSAP contrast reveal and is responsive across `320px–1440px`.
- [x] Section 10: Our Services (`OurServicesSection`, `4.1k` & `4.1k-r`) matches `ruvlora-design/our-services.jpg` with 4 gold-badge trust pillars and is responsive across `320px–1440px`.
- [x] Section 11: Men Collection — `The Gentleman's Collection` (`MenCollectionSection`, `4.1l` & `4.1l-r`) matches `ruvlora-design/gentleman's-collection.jpg` with `৳` BDT pricing and is responsive across `320px–1440px`.
- [x] Section 12: Promotion Banner — `Scent for Everyone` (`PromotionBannerSection`, `4.1m` & `4.1m-r`) matches `ruvlora-design/promotion-banner-section.jpg` using `/banner/couple-holding-perfumes.webp` and is responsive across `320px–1440px`.
- [x] Section 13: Women Collection — `Her Signature Scent` (`WomenCollectionSection`, `4.1n` & `4.1n-r`) matches `ruvlora-design/her-signature-scent.jpg` with `৳` BDT pricing and is responsive across `320px–1440px`.
- [ ] Plan any remaining Landing Page sections with owner (Desktop → Responsive `-r` paired tasks) or advance to Page 2 (`/shop`).

---

### Page 2: Shop & Catalog Page (`/shop`)

### Task 4.2a: Configure `nuqs` search params & Desktop Filter Sidebar

**Description:** Define `nuqs` URL search param parsers (brand, concentration, fragrance notes, gender, price range) and build the desktop filter sidebar for `/shop`.

**Acceptance criteria:**

- [x] Filter selections update URL query parameters seamlessly via `nuqs`.
- [x] Multi-filter sidebar works on desktop viewports.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies `nuqs` filtering/sorting/pagination helpers and desktop `/shop` SSR rendering.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Checkpoint 4.1  
**Files likely touched:**

- `frontend/web/src/lib/search-params.ts`
- `frontend/web/src/lib/shop-catalog.ts`
- `frontend/web/src/components/shop/filter-sidebar.tsx`
- `frontend/web/src/components/shop/shop-product-card.tsx`
- `frontend/web/src/components/shop/shop-catalog-client.tsx`
- `frontend/web/src/app/shop/page.tsx`
- `frontend/web/test/shop-page.spec.tsx`

**Estimated scope:** Medium (7 files)

---

### Task 4.2b: Build Mobile `vaul` Filter Drawer & `/shop` catalog grid page

**Description:** Build mobile bottom-sheet filter drawer (`vaul`) and `/shop` responsive product grid with WebP/AVIF images, concentration badge, and BDT pricing.

**Acceptance criteria:**

- [x] Bottom sheet filter drawer (`vaul`) works on mobile.
- [x] Product grid renders responsive cards (`grid-cols-2` mobile → `lg:grid-cols-3` → `xl:grid-cols-4`) with WebP images, concentration/size metadata, and price in BDT, with a clean single-row mobile utility bar (`Filters` + `Sort`).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies `vaul` filter drawer trigger, mobile utility bar, `nuqs` filtering ("Woody" + "EDP"), and 2-column mobile grid.
- [x] Build succeeds: Next.js page build completes cleanly.

**Dependencies:** Task 4.2a  
**Files likely touched:**

- `frontend/web/src/components/shop/filter-sidebar.tsx`
- `frontend/web/src/components/shop/filter-drawer.tsx`
- `frontend/web/src/components/shop/shop-catalog-client.tsx`
- `frontend/web/src/components/shop/shop-product-card.tsx`
- `frontend/web/src/app/shop/page.tsx`
- `frontend/web/test/shop-page.spec.tsx`

**Estimated scope:** Small (6 files)

---

### Page 3: Product Detail Page (`/product/[slug]`)

### Task 4.3a: Build RSC Fragrance Note Pyramid & Image Gallery components

**Description:** Create server-rendered Fragrance Note Pyramid visualizer (top, heart, base notes with category badges) and responsive product image gallery matching `ruvlora-design/product-page.jpg` and `ruvlora-design/product-details.jpg`.

**Acceptance criteria:**

- [ ] Visual fragrance note pyramid clearly displays top, heart, and base notes with category badges.
- [ ] Image gallery displays perfume photography with WebP/AVIF support and matches owner design references (`ruvlora-design/product-page.jpg` & `ruvlora-design/product-details.jpg`).

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.2b  
**Files likely touched:**

- `frontend/web/src/components/product/note-pyramid.tsx`
- `frontend/web/src/components/product/image-gallery.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.3b: Build Variant Picker & RSC Product Detail Page (`/product/[slug]`)

**Description:** Create interactive bottle variant picker (ml, BDT price, stock availability) and 100% RSC `/product/[slug]` page matching `ruvlora-design/product-page.jpg` and `ruvlora-design/product-details.jpg` with zero client JS hydration for static description.

**Acceptance criteria:**

- [ ] Server-rendered product detail page with zero client JS hydration for static description.
- [ ] Variant selector switches bottle sizes (e.g. 50ml, 100ml) and dynamically updates BDT price and stock availability, matching `ruvlora-design/product-page.jpg` and `ruvlora-design/product-details.jpg`.

**Verification:**

- [ ] Manual check: Inspect page source in browser; verify note pyramid is pre-rendered in HTML.
- [ ] Build succeeds: Next.js RSC compilation succeeds.

**Dependencies:** Task 4.3a  
**Files likely touched:**

- `frontend/web/src/components/product/variant-picker.tsx`
- `frontend/web/src/app/product/[slug]/page.tsx`

**Estimated scope:** Small (2 files)

---

### Add-to-Cart Sidebar & Cart State

### Task 4.4a: Build Persistent Zustand 5.1 Cart Store with stock cap, sidebar state & Vitest tests

**Description:** Implement Zustand 5.1 cart store persisted to `localStorage` with add, remove, quantity update, stock cap enforcement, BDT subtotal calculation, and Add-to-Cart sidebar open/close state (`isOpen`, `openCart`, `closeCart`, auto-opening on `addItem`).

**Acceptance criteria:**

- [ ] Supports quantity adjustments, variant removal, and stock cap enforcement.
- [ ] Cart items persist across page reloads while UI sidebar state (`isOpen`) opens automatically on `addItem` (or manual header cart click) and stays closed on fresh reload.

**Verification:**

- [ ] Tests pass: Vitest test verifies Zustand cart actions (add, remove, cap at stock, and `isOpen` auto-open behavior).

**Dependencies:** Task 4.3b  
**Files likely touched:**

- `frontend/web/src/stores/cart-store.ts`
- `frontend/web/test/cart-store.spec.ts`

**Estimated scope:** Small (2 files)

---

### Task 4.4b: Build Auto-Opening Add-to-Cart Sliding Sidebar (`vaul`) & Header Cart Wiring

**Description:** Build mobile-friendly sliding Add-to-Cart sidebar (`CartSidebar` / `CartDrawer` via `vaul` with `data-lenis-prevent`), sliding from right on desktop and bottom on mobile, automatically appearing when an item is added from product cards or `/product/[slug]`, displaying the added items summary, quantity controls, BDT subtotal, and navigation to View Cart (`/cart`) & Checkout (`/checkout`), plus wiring `StorefrontHeader` cart count badge and trigger.

**Acceptance criteria:**

- [ ] Sidebar opens automatically whenever an item is added to cart and slides smoothly from right on desktop and bottom on mobile (`data-lenis-prevent` on scrollable list).
- [ ] Displays added items summary (thumbnail, title, bottle size/variant, unit/line price in BDT), quantity steppers, item removal, BDT subtotal, `View Cart` link (`/cart`), and `Proceed to Checkout` CTA (`/checkout`).
- [ ] Header cart button reflects live cart count and opens the sidebar on click.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/web test` verifies auto-open on `addItem`, added items summary rendering, quantity controls, and links to `/cart` and `/checkout`.
- [ ] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.4a  
**Files likely touched:**

- `frontend/web/src/components/cart/cart-drawer.tsx`
- `frontend/web/src/components/cart/cart-item.tsx`
- `frontend/web/src/components/layout/header.tsx`
- `frontend/web/src/components/product/product-card.tsx`
- `frontend/web/test/cart-drawer.spec.tsx`

**Estimated scope:** Medium (5 files)

---

### Page 4: View Cart Page (`/cart`)

### Task 4.5a: Build View Cart Page (`/cart`) — Line Items, Order Summary & Empty State (Desktop + GSAP)

**Description:** Build the dedicated full-page View Cart route (`/cart`) displaying all cart line items, bottle variant details, stock-capped quantity steppers, item removal, empty-cart recovery CTA (`/shop`), BDT order summary card with `Proceed to Checkout` CTA (`/checkout`), and restrained GSAP entrance animation.

**Acceptance criteria:**

- [ ] Dedicated `/cart` page renders full line-item table/list (product thumbnail, link to `/product/[slug]`, bottle size/ml, stock-capped `+`/`-` quantity controls, remove button, line subtotal in BDT) and empty state with link to `/shop`.
- [ ] Order summary panel calculates live BDT subtotal, displays delivery fee estimate notice (calculated by delivery zone at checkout), and provides `Proceed to Checkout` (`/checkout`) and `Continue Shopping` (`/shop`) actions.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/web test` verifies `/cart` item list, quantity steppers, removal, empty state, and BDT subtotal calculations.
- [ ] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.4b  
**Files likely touched:**

- `frontend/web/src/components/cart/cart-page-client.tsx`
- `frontend/web/src/components/cart/cart-summary.tsx`
- `frontend/web/src/app/cart/page.tsx`
- `frontend/web/test/cart-page.spec.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 4.5b: Responsive Conversion — View Cart Page (`/cart`) (Tailwind Breakpoints)

**Description:** Convert the `/cart` View Cart page across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, stacked mobile cards (`< lg`), `≥ 44px` touch targets, sticky/accessible mobile checkout bar, and zero horizontal overflow.

**Acceptance criteria:**

- [ ] Cart line items and order summary stack cleanly on mobile/tablet (`< lg`) and align side-by-side on desktop (`lg+`) with unified storefront container gutters and zero horizontal overflow.
- [ ] Quantity steppers, remove buttons, and checkout CTAs meet `≥ 44px` touch target dimensions on mobile (`320px+`).

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive layout classes and accessible controls.
- [ ] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.5a  
**Files likely touched:**

- `frontend/web/src/components/cart/cart-page-client.tsx`
- `frontend/web/src/components/cart/cart-summary.tsx`
- `frontend/web/test/cart-page.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Page 5: Guest COD Checkout (`/checkout` & `/order-success/[orderNumber]`)

### Task 4.6a: Build Cloudflare Turnstile widget & COD Checkout Form

**Description:** Build Cloudflare Turnstile widget wrapper and COD checkout form collecting customer details, `+880` phone validation, and dynamic delivery zone fee calculation.

**Acceptance criteria:**

- [ ] Validates Bangladeshi phone format (`+8801XXXXXXXXX`).
- [ ] Delivery zone selector dynamically recalculates total BDT amount (Inside Dhaka 80 BDT, Sub-Dhaka 120 BDT, Outside Dhaka 150 BDT).
- [ ] Cloudflare Turnstile widget verifies user interaction.

**Verification:**

- [ ] Tests pass: Component test verifies form validation on malformed phone number.

**Dependencies:** Task 4.5b  
**Files likely touched:**

- `frontend/web/src/components/checkout/turnstile-widget.tsx`
- `frontend/web/src/components/checkout/checkout-form.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.6b: Build `/checkout` page & `/order-success/[orderNumber]` confirmation page

**Description:** Assemble `/checkout` page calling `POST /checkout/cod` and redirecting to `/order-success/[orderNumber]` confirmation page.

**Acceptance criteria:**

- [ ] Single-page checkout with guest default calls `POST /checkout/cod` and redirects to `/order-success/[orderNumber]`.

**Verification:**

- [ ] Manual check: Place test COD order and verify redirect to success page.
- [ ] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.6a  
**Files likely touched:**

- `frontend/web/src/app/checkout/page.tsx`
- `frontend/web/src/app/order-success/[orderNumber]/page.tsx`

**Estimated scope:** Small (2 files)

---

### Storefront SEO & Discovery

### Task 4.7a: Build JSON-LD schemas & SEO metadata helper

**Description:** Build JSON-LD structured data components (`Product`, `Offer`, `BreadcrumbList`, `Organization`) with BDT currency and Open Graph / Twitter card metadata helper.

**Acceptance criteria:**

- [ ] Product pages output valid `Product` and `Offer` JSON-LD schemas with BDT currency.
- [ ] Open Graph and Twitter card meta tags injected cleanly.

**Verification:**

- [ ] Tests pass: Rich Results test schema validation passes on generated JSON-LD.

**Dependencies:** Task 4.6b  
**Files likely touched:**

- `frontend/web/src/components/seo/json-ld.tsx`
- `frontend/web/src/lib/seo-metadata.ts`

**Estimated scope:** Small (2 files)

---

### Task 4.7b: Implement DB-driven `sitemap.ts` & `robots.ts`

**Description:** Configure dynamic `sitemap.ts` querying active products, brands, and CMS pages, plus `robots.ts`.

**Acceptance criteria:**

- [ ] `/sitemap.xml` dynamically queries active products, brands, and CMS pages.
- [ ] `/robots.txt` configured cleanly.

**Verification:**

- [ ] Manual check: Inspect `http://localhost:3000/sitemap.xml` and verify valid XML structure.
- [ ] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.7a  
**Files likely touched:**

- `frontend/web/src/app/sitemap.ts`
- `frontend/web/src/app/robots.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Storefront Verified (Phase 4)

- [ ] Storefront home, shop, product, cart (`/cart`), and checkout (`/checkout`) pages render cleanly.
- [ ] Fragrance note pyramid pre-renders on server via RSC.
- [ ] Filtering, auto-opening Add-to-Cart sidebar, `/cart` view, and Turnstile COD checkout function smoothly.
- [ ] Dynamic sitemap and JSON-LD schemas validate.

---

## Phase 5: Admin Management Panel (`frontend/admin`)

> Page-level spec: [spec/SPEC-admin-pages.md](../spec/SPEC-admin-pages.md) (decisions D1–D4 resolved 2026-11-23).
> Missing API endpoints get their own `api` sub-task, placed just before the page that uses them (D4).
> Admin tests: `pnpm --filter @ruvlora/admin test` (Vitest). API tests: `pnpm --filter @ruvlora/api exec jest test/<spec>.spec.ts`.

### Task 5.1a: Scaffold Admin shell, Tailwind CSS 4, shadcn/ui & TanStack Query provider

**Description:** Bootstrap `frontend/admin` with Next.js 16, Tailwind CSS 4, shadcn/ui base setup, and TanStack Query client configured with automatic token refresh. Establish the admin visual direction (Impeccable new-work, Operate mode) and record it in `DESIGN.md`.

**Acceptance criteria:**

- [x] `frontend/admin` initialized with Next.js 16, Tailwind CSS 4, and shadcn/ui utilities.
- [x] TanStack Query client configured with automatic token refresh (single retry after silent refresh on 401).
- [x] Admin design tokens (colour, type, spacing, radius, states) defined and documented in `DESIGN.md`.

**Verification:**

- [x] Build succeeds: `pnpm --filter @ruvlora/admin build` completes cleanly.

**Dependencies:** Task 3.4  
**Files likely touched:**

- `frontend/admin/package.json`
- `frontend/admin/src/app/layout.tsx`
- `frontend/admin/src/lib/query-client.tsx`
- `frontend/admin/src/app/globals.css`, `DESIGN.md`

**Estimated scope:** Medium (4-5 files)

---

### Task 5.1b: API — `GET /admin/auth/me` & owner-only settings guards

**Description:** Add an endpoint returning the current admin's id, email, role, and MFA status. Restrict settings, delivery-zone, and redirect admin endpoints to `owner` only (D1).

**Acceptance criteria:**

- [ ] `GET /admin/auth/me` returns `{ id, email, role, mfaVerified }` for any authenticated admin.
- [ ] `settings/admin*`, delivery-zone, and redirect admin routes return 403 for `manager` and `staff`.

**Verification:**

- [ ] Tests pass: auth-me and settings RBAC specs via focused Jest.

**Dependencies:** Task 5.1a  
**Files likely touched:**

- `backend/api/src/modules/auth/auth.controller.ts`
- `backend/api/src/modules/settings/settings.controller.ts`
- `backend/api/test/auth-me.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.1c: Supabase TOTP MFA login, enrolment & middleware auth guard

**Description:** Implement the Supabase client, Next.js middleware route protection, the email/password login page, the mandatory TOTP verify step, and first-login MFA enrolment (QR + manual secret).

**Acceptance criteria:**

- [ ] Login → TOTP step → redirect to `next`. Admins without MFA enrolled are forced through enrolment.
- [ ] Middleware sends unauthenticated sessions to `/login` and sessions that aren't MFA-verified to `/login/mfa`.
- [ ] Generic error messages; wrong code, rate-limited, and network-error states shown.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/admin test` covers auth and MFA state transitions.

**Dependencies:** Task 5.1b  
**Files likely touched:**

- `frontend/admin/src/lib/supabase-client.ts`
- `frontend/admin/src/middleware.ts`
- `frontend/admin/src/app/(auth)/login/page.tsx`
- `frontend/admin/src/app/(auth)/login/mfa/page.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 5.1d: RBAC dashboard layout, role-based navigation, system pages & Account

**Description:** Create the `(dashboard)` shell: a sidebar on desktop and a bottom bar on mobile, with nav items hidden by role (`owner`, `manager`, `staff`), plus 403/404/error pages and the `/account` page (profile, role, MFA status, sign out).

**Acceptance criteria:**

- [ ] Navigation matches the role matrix in SPEC-admin-pages §2.
- [ ] Forbidden routes render a 403 page (no silent redirect); 404 and error boundary with Retry exist.
- [ ] `/account` shows name, email, role, and MFA status, and signs out.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/admin test` verifies role-based nav visibility.
- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.1c  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/layout.tsx`
- `frontend/admin/src/components/layout/admin-nav.tsx`
- `frontend/admin/src/app/(dashboard)/account/page.tsx`
- `frontend/admin/src/app/forbidden/page.tsx`

**Estimated scope:** Medium (4-5 files)

---

## Checkpoint: Admin Foundation (5.1)

- [ ] An admin can sign in with MFA and sees only role-permitted navigation.
- [ ] Build and tests green; `DESIGN.md` reviewed with the user.

---

### Task 5.2a: API — order search/filters, notes endpoint & per-phone history

**Description:** Extend `GET /admin/orders` with search (order no., phone, name), status/date/zone/duplicate filters and status counts. Add `POST /admin/orders/:id/notes` (admin/courier notes) and a per-phone order history summary.

**Acceptance criteria:**

- [ ] List supports `q`, `status`, `from`, `to`, `zoneId`, `flag`, pagination, and returns per-status counts.
- [ ] Notes endpoint updates `admin_notes` / `courier_notes` (all roles).
- [ ] Order detail includes the phone's history: delivered / returned / cancelled counts.

**Verification:**

- [ ] Tests pass: focused Jest spec for orders admin filters and notes.

**Dependencies:** Checkpoint 5.1  
**Files likely touched:**

- `backend/api/src/modules/orders/orders-admin.controller.ts`
- `backend/api/src/modules/orders/orders-admin.service.ts`
- `packages/shared/src/schemas/order.ts`
- `backend/api/test/orders-admin.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.2b: Orders list page with status tabs, search & tap-to-call

**Description:** Build `/orders`: status tabs with counts, search, filters (date, zone, duplicate flag), status badges (text + icon), `tel:` action, URL-synced state. Uses a table on desktop and a card list on mobile.

**Acceptance criteria:**

- [ ] Tabs, search, and filters work and are kept in the URL.
- [ ] Mobile card layout is fully usable at 360px width.
- [ ] Skeleton, empty-per-tab, no-results, and error states.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.
- [ ] Manual check: filter by Pending on a 360px viewport and call a customer via `tel:`.

**Dependencies:** Task 5.2a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/orders/page.tsx`
- `frontend/admin/src/components/orders/orders-table.tsx`
- `frontend/admin/src/components/orders/status-badge.tsx`

**Estimated scope:** Small (3 files)

---

### Task 5.2c: Order detail page & status transition dialog

**Description:** Build the full page `/orders/[id]` (D2): customer block, items, BDT totals, zone, status timeline, notes, fraud panel (Turnstile, IP, duplicate flag, phone history), and a transition dialog offering only valid next states, with a required note/reason.

**Acceptance criteria:**

- [ ] Shows the full item breakdown, BDT pricing, delivery zone, and status history.
- [ ] Transition dialog offers only valid next states; reason required for cancel/return; role-limited (staff can't cancel or return).
- [ ] Admin and courier notes are editable.

**Verification:**

- [ ] Manual check: advance an order PENDING → CONFIRMED and verify the history entry.
- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.2b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/orders/[id]/page.tsx`
- `frontend/admin/src/components/orders/status-dialog.tsx`
- `frontend/admin/src/components/orders/order-timeline.tsx`

**Estimated scope:** Small (3 files)

---

### Task 5.2d: DB + API — call attempt tracking for COD verification

**Description:** Add `orders.call_attempts int not null default 0` and `orders.last_call_attempt_at timestamptz` (D3, schema change approved 2026-11-23) via a Drizzle migration. Add `POST /admin/orders/:id/call-attempts`, which increments the count and appends a note to the status history.

**Acceptance criteria:**

- [ ] Migration generated and applies cleanly; shared order schema updated.
- [ ] Endpoint increments attempts atomically for `pending` orders only (409 otherwise).

**Verification:**

- [ ] Tests pass: focused Jest spec for call attempts.
- [ ] `pnpm --filter @ruvlora/api db:check` passes.

**Dependencies:** Task 5.2c  
**Files likely touched:**

- `backend/api/src/database/schema/orders.ts`
- `backend/api/drizzle/<migration>.sql`
- `backend/api/src/modules/orders/orders-admin.controller.ts`
- `backend/api/test/order-call-attempts.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.2e: Call queue page (`/orders/queue`)

**Description:** Focused, oldest-first view of pending orders: big tap-to-call button, address, items, total, flags, and phone history. Outcome actions: Confirmed, No answer, Cancel (reason), and Block & cancel (owner/manager). Keyboard shortcuts on desktop; overdue (>24h) highlight.

**Acceptance criteria:**

- [ ] Outcomes call the status / call-attempt endpoints and move to the next order.
- [ ] A concurrent change by another admin shows a refresh notice instead of failing silently.
- [ ] Fully usable on a 360px phone; shortcuts C / N / X / J / K on desktop.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/admin test` covers the queue outcome reducer.
- [ ] Manual check: work 3 pending orders end to end on a phone viewport.

**Dependencies:** Task 5.2d  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/orders/queue/page.tsx`
- `frontend/admin/src/components/orders/call-queue.tsx`
- `frontend/admin/test/call-queue.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.2f: Realtime new-order notice

**Description:** Subscribe to Supabase Realtime order inserts. Show a non-blocking "N new orders" notice on Orders and the Queue, plus a badge on the Orders nav item.

**Acceptance criteria:**

- [ ] New orders appear as a notice without disrupting the current view; clicking refreshes the list.

**Verification:**

- [ ] Manual check: place a test COD order and see the notice within seconds.

**Dependencies:** Task 5.2e  
**Files likely touched:**

- `frontend/admin/src/lib/realtime-orders.ts`
- `frontend/admin/src/components/orders/new-orders-notice.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.2g: Dual-layout print CSS (A4 & 80mm thermal) & layout toggle

**Description:** Create `@media print` CSS for Standard A4 and 80mm POS thermal receipts, plus a layout toggle remembered per device.

**Acceptance criteria:**

- [ ] Toggle between "Standard A4 Invoice" and "80mm Thermal Receipt".
- [ ] Each layout prints without clipping or horizontal overflow.

**Verification:**

- [ ] Tests pass: print CSS validates without syntax errors.

**Dependencies:** Task 5.2c  
**Files likely touched:**

- `frontend/admin/src/styles/print-invoice.css`
- `frontend/admin/src/components/orders/print-layout-toggle.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.2h: Print invoice & packing slip page (single + bulk)

**Description:** Build `/orders/[id]/print` and bulk `/orders/print?ids=` showing the store header (from settings), order number, customer phone/address, items, BDT total, and "Cash on Delivery: collect ৳X".

**Acceptance criteria:**

- [ ] Single and bulk print previews render all required fields.

**Verification:**

- [ ] Manual check: A4 fits on one page; 80mm fits the receipt width.
- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.2g  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/orders/[id]/print/page.tsx`
- `frontend/admin/src/app/(dashboard)/orders/print/page.tsx`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Order Operations (5.2)

- [ ] Pending → confirmed → shipped flow works end to end from list, queue, and detail, including on a phone.
- [ ] Call attempts persist; print layouts verified in browser print preview.

---

### Task 5.3a: API — admin product list, product update/delete & variant CRUD

**Description:** Add an admin product list (includes inactive, stock totals, filters), `PATCH/DELETE` for products, and variant create/update/deactivate. Mutations trigger storefront cache revalidation.

**Acceptance criteria:**

- [ ] Admin list returns inactive products with aggregate stock and low/out flags.
- [ ] Product and variant updates are validated by shared Zod schemas; delete is blocked or soft when orders reference the product.

**Verification:**

- [ ] Tests pass: focused Jest spec for product admin endpoints.

**Dependencies:** Checkpoint 5.2  
**Files likely touched:**

- `backend/api/src/modules/catalog/products.controller.ts`
- `backend/api/src/modules/catalog/products.service.ts`
- `packages/shared/src/schemas/product.ts`
- `backend/api/test/products-admin.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.3b: API — brands & notes update/delete

**Description:** Add `PATCH/DELETE` for brands and fragrance notes, with delete blocked while they are in use.

**Acceptance criteria:**

- [ ] Update works for owner/manager; deleting an in-use brand or note returns 409 with a clear message.

**Verification:**

- [ ] Tests pass: focused Jest spec.

**Dependencies:** Task 5.3a  
**Files likely touched:**

- `backend/api/src/modules/catalog/brands.controller.ts`
- `backend/api/src/modules/catalog/notes.controller.ts`
- `backend/api/test/brands-notes-admin.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.3c: Products listing page

**Description:** Build `/products` with `@tanstack/react-table`: search (name/brand/SKU), filters (brand, concentration, gender, active, featured, stock), variant sizes, price range ৳, stock badges, and active toggle. Staff get a read-only view.

**Acceptance criteria:**

- [ ] Pagination, sorting, search, filters, and stock badges work; state is kept in the URL.
- [ ] First-run empty state guides "add a brand, then a product".

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.3b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/products/page.tsx`
- `frontend/admin/src/components/products/products-table.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.3d: Brands & Notes management pages

**Description:** Build `/catalog/brands` (list + side-sheet editor with logo upload and SEO fields) and `/catalog/notes` (grouped by category, inline create/edit, usage count).

**Acceptance criteria:**

- [ ] Brands and notes can be created, edited, and (when unused) deleted; staff view only.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.3c  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/catalog/brands/page.tsx`
- `frontend/admin/src/app/(dashboard)/catalog/notes/page.tsx`
- `frontend/admin/src/components/catalog/brand-sheet.tsx`

**Estimated scope:** Small (3 files)

---

### Task 5.3e: Tiptap ProseMirror JSON schema & toolbar

**Description:** Configure a restricted Tiptap schema (headings, bold, italic, lists, blockquote; no scripts or arbitrary attributes) and build the formatting toolbar.

**Acceptance criteria:**

- [ ] Supports headings, bold, italic, bullet/ordered lists, and blockquotes.
- [ ] Schema rejects script tags and arbitrary attributes.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.3d  
**Files likely touched:**

- `frontend/admin/src/components/editor/schema-config.ts`
- `frontend/admin/src/components/editor/editor-toolbar.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.3f: Tiptap JSON editor component & Vitest verification

**Description:** Assemble the editor reading and emitting pure ProseMirror JSON, with unit tests.

**Acceptance criteria:**

- [ ] Reads and outputs pure ProseMirror JSON with no raw HTML path.

**Verification:**

- [ ] Tests pass: Vitest confirms the editor parses and outputs valid JSON.

**Dependencies:** Task 5.3e  
**Files likely touched:**

- `frontend/admin/src/components/editor/tiptap-editor.tsx`
- `frontend/admin/test/tiptap-editor.spec.ts`

**Estimated scope:** Small (2 files)

---

### Task 5.3g: Variant editor & image uploader

**Description:** Variant rows (ml, auto-suggested SKU, price ৳, compare-at ৳, initial stock, low-stock threshold, active) and an image uploader (preview, reorder, primary, alt text, optional variant link) via `/admin/media/upload`.

**Acceptance criteria:**

- [ ] Variants can be added and edited with inline Zod validation; stock is editable only on create.
- [ ] Images upload with preview, reorder, and set primary.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.3f  
**Files likely touched:**

- `frontend/admin/src/components/products/variant-form.tsx`
- `frontend/admin/src/components/products/image-upload.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.3h: Notes pyramid selector & product editor page

**Description:** Build the top/heart/base note selector and the `/products/new` and `/products/[id]` editor (Basics, Description, Notes, Variants, Images, SEO with search preview), with a sticky save bar and an unsaved-changes guard.

**Acceptance criteria:**

- [ ] Notes grouped into top, heart, and base, with search and inline create.
- [ ] Creating or editing a perfume with 3 bottle sizes saves and shows accurately in the products table.
- [ ] Server validation errors map to fields; navigating away with unsaved changes warns.

**Verification:**

- [ ] Manual check: create a perfume with 3 sizes and verify stock in the table.
- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.3g  
**Files likely touched:**

- `frontend/admin/src/components/products/notes-selector.tsx`
- `frontend/admin/src/app/(dashboard)/products/[id]/page.tsx`
- `frontend/admin/src/components/products/product-form.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint: Catalog Management (5.3)

- [ ] Full perfume CRUD (brands, notes, variants, images, Tiptap description, SEO) works and is role-limited.

---

### Task 5.4a: API — inventory stock list & dashboard summary

**Description:** Add `GET /admin/inventory` (variant stock with low/out status and filters) and `GET /admin/dashboard/summary?range=` (order counts, pending age, low-stock count, cancel/return rate; revenue only for owner/manager).

**Acceptance criteria:**

- [ ] Both endpoints are role-guarded; staff responses omit revenue fields.

**Verification:**

- [ ] Tests pass: focused Jest specs.

**Dependencies:** Checkpoint 5.3  
**Files likely touched:**

- `backend/api/src/modules/inventory/inventory.controller.ts`
- `backend/api/src/modules/dashboard/dashboard.controller.ts`
- `backend/api/src/modules/dashboard/dashboard.service.ts`
- `backend/api/test/dashboard-inventory.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.4b: Inventory stock page & adjust dialog

**Description:** Build `/inventory`: per-variant stock list defaulting to low/out, with an Adjust dialog (+/- quantity, type, required note). Staff view only.

**Acceptance criteria:**

- [ ] Adjustments go through `POST /admin/inventory/adjust` and update the list; the note is required.

**Verification:**

- [ ] Manual check: restock a variant and see the new log entry.

**Dependencies:** Task 5.4a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/inventory/page.tsx`
- `frontend/admin/src/components/inventory/adjust-dialog.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.4c: Inventory audit log page (`/inventory/logs`)

**Description:** Log table showing time, SKU, change type, change, previous → new stock, a linked reference (order/admin), and note, with filters.

**Acceptance criteria:**

- [ ] Every stock increment and decrement is shown with its reference ID linked.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.4b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/inventory/logs/page.tsx`

**Estimated scope:** XS (1 file)

---

### Task 5.4d: Dashboard (action strip, KPIs & lazy charts)

**Description:** Build `/`: action strip (pending to call + oldest age, confirmed awaiting shipment, low stock), KPIs by range, lazy-loaded Recharts (orders/revenue over time, status mix), and recent orders. Staff see no revenue.

**Acceptance criteria:**

- [ ] Action strip links to Queue, Orders, and Inventory; first-run state explains the order flow.
- [ ] Charts bundle is split and lazy-loaded.

**Verification:**

- [ ] Build succeeds; chart chunk loads separately.

**Dependencies:** Task 5.4c  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/page.tsx`
- `frontend/admin/src/components/dashboard/action-strip.tsx`
- `frontend/admin/src/components/dashboard/sales-chart.tsx`

**Estimated scope:** Small (3 files)

---

### Task 5.5a: API — customers directory & blocklist CRUD

**Description:** Add customer list/detail (order outcomes, total spent) with block/unblock, plus blocklist CRUD (`phone` | `ip`) with normalized phones. Owner/manager only.

**Acceptance criteria:**

- [ ] Customer search by phone/name; detail includes order history outcomes.
- [ ] Blocklist add/remove records `blocked_by` and reason; duplicates rejected.

**Verification:**

- [ ] Tests pass: focused Jest spec.

**Dependencies:** Task 5.4d  
**Files likely touched:**

- `backend/api/src/modules/customers/customers.controller.ts`
- `backend/api/src/modules/customers/customers.service.ts`
- `backend/api/src/modules/customers/blocklist.controller.ts`
- `backend/api/test/customers-blocklist.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.5b: Customers directory & detail pages

**Description:** Build `/customers` (search, outcomes columns) and `/customers/[id]` (profile, order history, block/unblock with reason).

**Acceptance criteria:**

- [ ] Return/cancel history is visible at a glance; block action requires a reason.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.5a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/customers/page.tsx`
- `frontend/admin/src/app/(dashboard)/customers/[id]/page.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.5c: Phone/IP fraud blocklist page

**Description:** Build `/customers/blocklist` with Phone / IP tabs, add (validated + normalized), remove with confirmation, and search.

**Acceptance criteria:**

- [ ] Phone numbers and IPs can be added and removed from the COD blocklist.

**Verification:**

- [ ] Manual check: add a test phone; checkout with it is rejected.

**Dependencies:** Task 5.5b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/customers/blocklist/page.tsx`

**Estimated scope:** XS (1 file)

---

### Task 5.6a: API — banners CRUD & reorder

**Description:** Add banners CRUD, bulk reorder, and active/schedule fields; mutations revalidate `site-settings`.

**Acceptance criteria:**

- [ ] Reorder persists `sort_order` atomically per display location.

**Verification:**

- [ ] Tests pass: focused Jest spec.

**Dependencies:** Task 5.5c  
**Files likely touched:**

- `backend/api/src/modules/marketing/banners.controller.ts`
- `backend/api/src/modules/marketing/banners.service.ts`
- `backend/api/test/banners.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.6b: Banners page with drag-and-drop (`@dnd-kit`)

**Description:** Build `/banners` grouped by location, with keyboard-accessible drag reorder, active toggle, schedule status (Scheduled/Live/Expired), and a sheet editor with desktop + mobile images.

**Acceptance criteria:**

- [ ] Banners can be reordered (mouse and keyboard) and activated or deactivated.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.6a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/banners/page.tsx`
- `frontend/admin/src/components/banners/banner-sheet.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.6c: Settings page — General, SEO & Delivery zones (owner)

**Description:** Build `/settings` tabs: General (store name, logo, contact, invoice address), SEO (title template, default meta, OG image, GA4/GTM), and Delivery zones (3 tiers: charge ৳, coverage, days, active).

**Acceptance criteria:**

- [ ] Owner can edit delivery charges for Inside Dhaka, Sub-Dhaka, and Outside Dhaka.
- [ ] Owner can update branding, title templates, and tracking IDs.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.6b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/settings/page.tsx`
- `frontend/admin/src/components/settings/delivery-zones-form.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.6d: Settings — 301 Redirects tab

**Description:** Redirects list (source → target, 301/302, active, hit count) with add/edit/delete and validation (source starts with `/`, no loops).

**Acceptance criteria:**

- [ ] Redirects can be created, edited, toggled, and deleted; loops are rejected.

**Verification:**

- [ ] Manual check: create a redirect and confirm `GET /settings/redirects/resolve` returns it.

**Dependencies:** Task 5.6c  
**Files likely touched:**

- `frontend/admin/src/components/settings/redirects-table.tsx`

**Estimated scope:** XS (1 file)

---

## Checkpoint: Admin Panel Ready (Phase 5)

- [ ] Admin authentication with TOTP MFA functional.
- [ ] Orders list, call queue, detail, status transitions, and dual print verified (including on a phone).
- [ ] Catalog CRUD, Tiptap JSON editor, and image uploads operational.
- [ ] Inventory stock and logs, dashboard, customers, blocklist, banners, settings, and redirects manageable.

### Deferred: v1.1 Admin Backlog

- Coupons & promotions · Reviews moderation · CMS pages (Tiptap) · Homepage sections · Audit-log viewer · Admin users & invitations

---

## Phase 6: System Verification, E2E Testing & Dokploy Production Packaging

### Task 6.1a: Configure Playwright 1.65 & E2E test environment

**Description:** Set up `frontend/web/playwright.config.ts` and test environment configuration for headless E2E execution.

**Acceptance criteria:**

- [ ] Playwright 1.65 configured for headless execution against staging/preview environment.

**Verification:**

- [ ] `pnpm --filter @ruvlora/web exec playwright --version` executes cleanly.

**Dependencies:** Task 4.7b, Task 5.6b  
**Files likely touched:**

- `frontend/web/playwright.config.ts`

**Estimated scope:** XS (1 file)

---

### Task 6.1b: Implement full COD fulfillment E2E test (`cod-fulfillment-flow.spec.ts`)

**Description:** Build Playwright E2E test simulating: browse catalog → add variant to cart → COD checkout → admin MFA login → confirm order → print invoice → stock ledger verified.

**Acceptance criteria:**

- [ ] Validates that stock decrements by exactly the purchased quantity after checkout.
- [ ] Verifies order status transition in admin and invoice print view.

**Verification:**

- [ ] Tests pass: Run `pnpm --filter @ruvlora/web exec playwright test` with all specs green.

**Dependencies:** Task 6.1a  
**Files likely touched:**

- `frontend/web/e2e/cod-fulfillment-flow.spec.ts`

**Estimated scope:** XS (1 file)

---

### Task 6.2: Execute Lighthouse mobile performance audit

**Description:** Audit storefront homepage and product detail page against the performance budget using mobile simulation (Lighthouse score ≥ 95, LCP < 2.0s, CLS < 0.05).

**Acceptance criteria:**

- [ ] Mobile Lighthouse score is ≥ 95.
- [ ] Largest Contentful Paint (LCP) is < 2.0 seconds on throttled 4G.
- [ ] Cumulative Layout Shift (CLS) is < 0.05.

**Verification:**

- [ ] Manual check: Run Lighthouse audit on production build and confirm green metrics.

**Dependencies:** Task 6.1b  
**Files likely touched:**

- `frontend/web/next.config.ts`

**Estimated scope:** XS (1 file)

---

### Task 6.3a: Verify multi-stage Dockerfiles (`web`, `admin`, `api`)

**Description:** Verify multi-stage Dockerfiles for `frontend/web`, `frontend/admin`, and `backend/api` using `turbo prune`, ensuring image sizes < 150MB each.

**Acceptance criteria:**

- [ ] Multi-stage Docker builds pass for all 3 apps with image sizes < 150MB each.

**Verification:**

- [ ] Build succeeds for all 3 Dockerfiles without layer caching errors.

**Dependencies:** Task 6.2  
**Files likely touched:**

- `frontend/web/Dockerfile`
- `frontend/admin/Dockerfile`
- `backend/api/Dockerfile`

**Estimated scope:** Small (3 files)

---

### Task 6.3b: Verify `docker-compose.prod.yml` orchestration & Dokploy deployment docs

**Description:** Test container orchestration via `docker-compose.prod.yml` on `dokploy-network` and verify `docs/docker-dokploy-deployment-guide.md` accuracy.

**Acceptance criteria:**

- [ ] `docker compose -f docker-compose.prod.yml up` starts all 3 services cleanly on `dokploy-network`.
- [ ] API healthcheck and frontend pages respond through container ports.

**Verification:**

- [ ] Tests pass: `docker compose -f docker-compose.prod.yml build` succeeds.
- [ ] Manual check: Dokploy deployment documentation in `docs/docker-dokploy-deployment-guide.md` matches compose configuration.

**Dependencies:** Task 6.3a  
**Files likely touched:**

- `docker-compose.prod.yml`
- `docs/docker-dokploy-deployment-guide.md`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Production Launch Ready (Phase 6)

- [ ] Playwright E2E test passes end-to-end.
- [ ] Mobile Lighthouse score is ≥ 95 with LCP < 2.0s.
- [ ] Docker Compose containers build cleanly and are ready for Dokploy VPS deployment.
- [ ] Review final checklist with human before cutover.
