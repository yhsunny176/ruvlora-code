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

**Description:** Define Drizzle ORM 0.45.4 schema models in `apps/api/src/database` covering catalog, inventory logs, orders, coupons, delivery zones, site settings, redirects, and blocked entities with trigram (`pg_trgm`) and FTS indexes.

**Acceptance criteria:**

- [x] Drizzle models created for all entities with foreign key constraints and `on delete` cascades.
- [x] Trigram indexes defined on `products.name`, `brands.name`, and `fragrance_notes.name`.
- [x] Migration generation configured with `drizzle-kit`.

**Verification:**

- [x] Schema models defined: `catalog.ts`, `orders.ts`, and `system.ts` created with proper foreign keys and cascade rules.
- [x] Trigram & B-tree indexes: Created for names, slugs, order numbers, phone numbers, and status columns.
- [x] Database client: `apps/api/src/database/index.ts` instantiates connection pool and Drizzle client.
- [x] Configuration: `apps/api/drizzle.config.ts` configured for PostgreSQL dialect and migrations directory.

---

## Checkpoint: Foundation (Phase 1)

- [x] `package.json`, `pnpm-workspace.yaml`, and `turbo.json` configured for Turborepo 2.11.13 and Node 26 LTS.
- [x] `packages/typescript-config` and `packages/eslint-config` provide strict TS 6.0.3 and ESLint 10 configs.
- [x] `packages/shared` exports domain Zod schemas, inferred types, and Vitest test suite.
- [x] `apps/api` contains complete Drizzle ORM models covering all tables from the architectural spec.
- [x] Foundation reviewed and verified. Ready to advance to Phase 2 (NestJS Fastify API Core & Security).

---

## Phase 2: NestJS Fastify API Core, Security & Media Engine

### Task 2.1: Bootstrap NestJS 12 with Fastify platform, Helmet & Healthcheck

**Description:** Initialize `apps/api` using `@nestjs/platform-fastify`, configure `@fastify/helmet` for strict CSP headers, setup CORS for Storefront and Admin domains, and register `@nestjs/terminus` healthcheck.

**Acceptance criteria:**

- [x] NestJS application boots on Fastify engine with custom JSON logger.
- [x] `@fastify/helmet` applies security headers (`X-Frame-Options: DENY`, strict CSP).
- [x] `/health` endpoint checks database connectivity and returns 200 OK.

**Verification:**

- [x] Fastify bootstrap: `apps/api/src/main.ts` configures `FastifyAdapter`, helmet CSP, and CORS for Storefront and Admin.
- [x] Healthcheck: `apps/api/src/modules/health/health.controller.ts` integrates `@nestjs/terminus` with DB probe.
- [x] App configuration: `apps/api/src/config/app.config.ts` handles typed environment settings.
- [x] Test suite: `apps/api/test/health.controller.spec.ts` verifies health controller behavior.

**Dependencies:** Task 1.4  
**Files likely touched:**

- `apps/api/package.json`
- `apps/api/src/main.ts`
- `apps/api/src/app.module.ts`
- `apps/api/src/modules/health/health.controller.ts`
- `apps/api/src/config/app.config.ts`

**Estimated scope:** Medium (5 files)

---

### Task 2.2: Implement global Zod validation pipe and Fastify throttler

**Description:** Implement custom NestJS `ZodValidationPipe` to strictly validate request bodies against `packages/shared` schemas and strip unknown keys; configure `@nestjs/throttler` for rate-limiting.

**Acceptance criteria:**

- [x] `ZodValidationPipe` catches invalid inputs and formats errors into a consistent JSON response.
- [x] Rate limits defined: 3 orders / 15 mins for checkout; 5 attempts / 15 mins for login; 100 req/min for public API.
- [x] Global exception filter logs errors and suppresses stack traces in production.

**Verification:**

- [x] Zod pipe: `apps/api/src/common/pipes/zod-validation.pipe.ts` parses schemas and strips unknown fields.
- [x] Throttler: `apps/api/src/modules/throttler/` configures `default`, `checkout`, and `auth` limits with Cloudflare proxy IP tracker.
- [x] Global exception filter: `apps/api/src/common/filters/http-exception.filter.ts` standardizes error responses and redacts stack traces in production.
- [x] Unit tests: `apps/api/test/zod-validation.pipe.spec.ts` verifies valid parsing, stripping, and error reporting.

**Dependencies:** Task 2.1  
**Files likely touched:**

- `apps/api/src/common/pipes/zod-validation.pipe.ts`
- `apps/api/src/common/filters/http-exception.filter.ts`
- `apps/api/src/modules/throttler/throttler.module.ts`

**Estimated scope:** Small (3 files)

---

### Task 2.3: Implement Supabase Auth JWKS verification & RBAC guards

**Description:** Implement JWT authentication guard using `jose` to verify Supabase Auth tokens via in-memory cached JWKS public keys, and implement `RolesGuard` to enforce `owner`, `manager`, and `staff` permissions.

**Acceptance criteria:**

- [x] `AuthGuard` extracts Bearer token, validates against Supabase JWKS, and injects user profile into Fastify request.
- [x] `@Roles('owner', 'manager')` decorator restricts sensitive endpoints.
- [x] Unauthorized or expired tokens return 401 Unauthorized; insufficient role returns 403 Forbidden.

**Verification:**

- [x] JWKS auth service: `apps/api/src/modules/auth/auth.service.ts` caches keys with 1-hour TTL and verifies claims.
- [x] Auth guard: `apps/api/src/modules/auth/auth.guard.ts` extracts bearer token and handles `@Public()` exemptions.
- [x] RBAC guard & decorators: `apps/api/src/modules/auth/roles.guard.ts` enforces role hierarchy (`owner` > `manager` > `staff`).
- [x] Unit test suites: `test/auth.guard.spec.ts` and `test/roles.guard.spec.ts` pass token validation and permission checks.

**Dependencies:** Task 2.2  
**Files likely touched:**

- `apps/api/src/modules/auth/auth.guard.ts`
- `apps/api/src/modules/auth/roles.guard.ts`
- `apps/api/src/modules/auth/roles.decorator.ts`
- `apps/api/src/modules/auth/auth.service.ts`

**Estimated scope:** Medium (4 files)

---

### Task 2.4: Implement Sharp media processor and Cloudflare R2 client

**Description:** Build multipart image upload endpoint using `@fastify/multipart`, process images via Sharp 0.35.5 into 3 responsive sizes (150w thumbnail, 600w card, 1200w full in WebP/AVIF), and stream to Cloudflare R2 via `aws4fetch`.

**Acceptance criteria:**

- [x] Validates image MIME type (JPEG, PNG, WebP) and restricts file size to ≤ 10MB.
- [x] Generates thumbnail, card, and full sizes in WebP and AVIF formats with optimal compression.
- [x] Uploads processed buffers to Cloudflare R2 bucket and returns public CDN URLs.

**Verification:**

- [x] R2 Client: `apps/api/src/modules/media/r2-storage.client.ts` uses zero-dependency `aws4fetch`.
- [x] Sharp processor: `apps/api/src/modules/media/media.service.ts` converts to WebP in 3 responsive widths (150w, 600w, 1200w).
- [x] Multipart endpoint: `apps/api/src/modules/media/media.controller.ts` protected with `@Roles('owner', 'manager')`.
- [x] Unit test: `apps/api/test/media.service.spec.ts` verifies 3 sizes generated and uploaded.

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

- [x] Products Service: `apps/api/src/modules/catalog/products.service.ts` supports fuzzy search, filtering by notes/concentration/price, and revalidation dispatch.
- [x] Endpoints: `products.controller.ts`, `brands.controller.ts`, and `notes.controller.ts` provide public views and `@Roles('owner', 'manager')` admin CRUD.
- [x] Module integration: `apps/api/src/modules/catalog/catalog.module.ts` registered in root application.
- [x] Unit test: `apps/api/test/products.service.spec.ts` verifies pagination and listing logic.

**Dependencies:** Task 2.4  
**Files likely touched:**

- `apps/api/src/modules/catalog/products.controller.ts`
- `apps/api/src/modules/catalog/products.service.ts`
- `apps/api/src/modules/catalog/brands.controller.ts`
- `apps/api/src/modules/catalog/notes.controller.ts`
- `apps/api/src/modules/catalog/catalog.module.ts`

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

- [x] Anti-fraud service: `apps/api/src/modules/orders/anti-fraud.service.ts` validates Turnstile token and enforces blocklist.
- [x] Atomic transactions: `apps/api/src/modules/orders/orders.repository.ts` uses `FOR UPDATE` row-locking, stock checks, and inventory logging.
- [x] Checkout controller: `apps/api/src/modules/orders/checkout.controller.ts` rate-limited to 3 orders / 15m.
- [x] Unit test suite: `apps/api/test/checkout.service.spec.ts` verifies Turnstile failure, blocklist rejection, stock conflict (409), and order completion.

**Dependencies:** Task 3.1  
**Files likely touched:**

- `apps/api/src/modules/orders/checkout.controller.ts`
- `apps/api/src/modules/orders/checkout.service.ts`
- `apps/api/src/modules/orders/anti-fraud.service.ts`
- `apps/api/src/modules/orders/orders.repository.ts`
- `apps/api/src/modules/orders/orders.module.ts`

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

- [x] Tests pass: Unit/transaction tests in `apps/api/test/orders.service.spec.ts` and `apps/api/test/inventory.service.spec.ts` verify state machine, stock restock, inventory logs, and status history with admin user ID.

**Dependencies:** Task 3.2  
**Files likely touched:**

- `apps/api/src/modules/orders/orders.service.ts`
- `apps/api/src/modules/orders/orders-admin.controller.ts`
- `apps/api/src/modules/inventory/inventory.service.ts`
- `apps/api/src/modules/inventory/inventory.controller.ts`

**Estimated scope:** Medium (4 files)

---

### Task 3.4: Implement Delivery Zones, 301 Redirects & Site Settings

**Description:** Build admin and public endpoints for managing 3 delivery zones (Inside Dhaka, Sub-Dhaka, Outside Dhaka), site settings (meta, tracking IDs), and 301 URL redirect manager.

**Acceptance criteria:**

- [ ] `GET /settings/delivery-zones` returns active delivery zones with charges.
- [ ] `GET /settings/public` returns store branding, title templates, and validated tracking IDs.
- [ ] 301 redirect engine matches requested paths and returns target URL and HTTP status.

**Verification:**

- [ ] Tests pass: Integration tests for delivery zone update and redirect lookup.
- [ ] Build succeeds: API builds cleanly.

**Dependencies:** Task 3.3  
**Files likely touched:**

- `apps/api/src/modules/settings/delivery-zones.service.ts`
- `apps/api/src/modules/settings/settings.service.ts`
- `apps/api/src/modules/settings/settings.controller.ts`
- `apps/api/src/modules/settings/redirects.service.ts`

**Estimated scope:** Medium (4 files)

---

## Checkpoint: Catalog & Order Concurrency (Phase 3)

- [ ] Catalog CRUD and FTS search operational.
- [ ] Atomic COD checkout passes concurrency stress test without race conditions or overselling.
- [ ] State transitions update inventory ledger accurately on cancel/return.
- [ ] 3 delivery zones, site settings, and 301 redirects active.

---

## Phase 4: Admin Management Panel (`apps/admin`)

### Task 4.1: Scaffold Admin shell, Supabase TOTP MFA login & RBAC layout

**Description:** Bootstrap `apps/admin` with Next.js 16, Tailwind CSS 4, shadcn/ui, Supabase TOTP MFA authentication flow, and role-based route protection.

**Acceptance criteria:**

- [ ] Admin login interface with mandatory TOTP MFA verification code step.
- [ ] Sidebar navigation dynamic based on role (`owner`, `manager`, `staff`).
- [ ] TanStack Query client configured with automatic token refresh.

**Verification:**

- [ ] Tests pass: `pnpm --filter admin test` verifies auth state transitions.
- [ ] Build succeeds: `pnpm --filter admin build` completes cleanly.

**Dependencies:** Task 3.4  
**Files likely touched:**

- `apps/admin/package.json`
- `apps/admin/src/app/(auth)/login/page.tsx`
- `apps/admin/src/app/(dashboard)/layout.tsx`
- `apps/admin/src/lib/supabase-client.ts`
- `apps/admin/src/middleware.ts`

**Estimated scope:** Medium (5 files)

---

### Task 4.2: Build Products and Fragrance Notes management UI

**Description:** Create data tables (`@tanstack/react-table`) for products and brands, with variant modal (ml, stock, SKU, price BDT), note pyramid selector, and image uploader.

**Acceptance criteria:**

- [ ] Products table with pagination, sorting, search, and stock level badges.
- [ ] Variant editor allows adding/editing bottle sizes and stock counts.
- [ ] Fragrance note selector groups notes into top, heart, and base categories.

**Verification:**

- [ ] Manual check: Create perfume with 3 bottle sizes and verify table displays accurate stock.
- [ ] Build succeeds: Next.js admin build compiles cleanly.

**Dependencies:** Task 4.1  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/products/page.tsx`
- `apps/admin/src/app/(dashboard)/products/[id]/page.tsx`
- `apps/admin/src/components/products/variant-form.tsx`
- `apps/admin/src/components/products/notes-selector.tsx`
- `apps/admin/src/components/products/image-upload.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 4.3: Build Tiptap structured JSON description editor

**Description:** Integrate Tiptap 3.35 rich-text editor for product descriptions, storing structured JSON documents without raw HTML injection risks.

**Acceptance criteria:**

- [ ] Supports headings, bold, italic, bullet lists, ordered lists, and blockquotes.
- [ ] Outputs and reads pure ProseMirror JSON structure.
- [ ] Custom schema prevents script tags and arbitrary attribute injection.

**Verification:**

- [ ] Tests pass: Vitest test confirms editor parses and outputs valid JSON.
- [ ] Manual check: Format description in admin and verify stored JSON structure.

**Dependencies:** Task 4.2  
**Files likely touched:**

- `apps/admin/src/components/editor/tiptap-editor.tsx`
- `apps/admin/src/components/editor/editor-toolbar.tsx`
- `apps/admin/src/components/editor/schema-config.ts`

**Estimated scope:** Small (3 files)

---

### Task 4.4: Build Orders Management table and status transition modal

**Description:** Build orders administration table with status filtering (`pending`, `confirmed`, `shipped`, `delivered`), customer search, order drawer, and confirmation/cancellation dialog.

**Acceptance criteria:**

- [ ] Real-time order listing with status badges and quick phone call action.
- [ ] Status transition modal allows advancing order state with mandatory note/reason.
- [ ] Shows complete order item breakdown, BDT pricing, and delivery zone.

**Verification:**

- [ ] Manual check: Advance order from `PENDING` to `CONFIRMED` and verify history log entry.
- [ ] Build succeeds: Admin compilation passes.

**Dependencies:** Task 4.3  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/orders/page.tsx`
- `apps/admin/src/components/orders/order-detail-sheet.tsx`
- `apps/admin/src/components/orders/status-badge.tsx`
- `apps/admin/src/components/orders/status-dialog.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 4.5: Implement Dual-Layout Print Invoice & Packing Slip (A4 & 80mm Thermal)

**Description:** Implement dedicated print view with a layout toggle supporting both **Standard A4** format and **80mm POS Thermal Receipt** format using pure print CSS (`@media print`).

**Acceptance criteria:**

- [ ] Print preview page displays store header, order number, customer phone/address, item list, and BDT total.
- [ ] Toggle switch between "Standard A4 Invoice" and "80mm Thermal Receipt".
- [ ] `@media print` CSS formats each layout accurately without page clipping or horizontal scrollbars.

**Verification:**

- [ ] Manual check: Open print dialog in browser; verify A4 fits single page and 80mm formats into receipt width.
- [ ] Tests pass: CSS print styles validate without syntax errors.

**Dependencies:** Task 4.4  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/orders/[id]/print/page.tsx`
- `apps/admin/src/styles/print-invoice.css`
- `apps/admin/src/components/orders/print-layout-toggle.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.6: Build Dashboard Analytics widgets & Inventory Audit log

**Description:** Build dashboard with lazy-loaded Recharts widgets for sales trends, orders by status, low-stock warnings, and inventory change log table.

**Acceptance criteria:**

- [ ] Summary cards: Total Sales (BDT), Pending Orders, Low Stock Alerts.
- [ ] Recharts line chart of sales over time and status distribution pie chart (lazy-loaded).
- [ ] Inventory logs table displays every stock increment/decrement with reference ID.

**Verification:**

- [ ] Build succeeds: Charts bundle is split and lazy-loaded.
- [ ] Manual check: Dashboard loads smoothly and displays accurate figures.

**Dependencies:** Task 4.5  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/page.tsx`
- `apps/admin/src/components/dashboard/sales-chart.tsx`
- `apps/admin/src/components/dashboard/low-stock-alert.tsx`
- `apps/admin/src/app/(dashboard)/inventory/logs/page.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 4.7: Build Site Settings, Homepage Banners & Fraud Blocklist UI

**Description:** Build management pages for store settings, delivery zones/charges (3 tiers), drag-and-drop homepage banners (`@dnd-kit`), and customer phone/IP blocklist.

**Acceptance criteria:**

- [ ] Admin can edit delivery charges for Inside Dhaka, Sub-Dhaka, and Outside Dhaka.
- [ ] Banners can be reordered using drag-and-drop and activated/deactivated.
- [ ] Phone numbers and IPs can be added/removed from the COD blocklist.

**Verification:**

- [ ] Manual check: Add test phone to blocklist; verify entry appears in table.
- [ ] Build succeeds: Full admin build completes without errors.

**Dependencies:** Task 4.6  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/settings/page.tsx`
- `apps/admin/src/app/(dashboard)/banners/page.tsx`
- `apps/admin/src/app/(dashboard)/customers/blocklist/page.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint: Admin Panel Ready (Phase 4)

- [ ] Admin authentication with TOTP MFA functional.
- [ ] Catalog CRUD, Tiptap JSON editor, and image uploads operational.
- [ ] Orders table and status transitions working.
- [ ] Dual print invoice (A4 and 80mm thermal) verified in print preview.
- [ ] Blocklist and delivery zone configurations fully manageable.

---

## Phase 5: Customer Storefront Application (`apps/web`)

### Task 5.1: Scaffold Storefront shell, layout & Next.js 16 RSC setup

**Description:** Initialize `apps/web` on Next.js 16 App Router with Tailwind CSS 4, Google Font optimization, header with mini-cart trigger, and footer with BDT currency indicator.

**Acceptance criteria:**

- [ ] Root layout with optimized font subsets (`display: swap`).
- [ ] Header includes search trigger, brand logo, and cart drawer icon with item count badge.
- [ ] Footer contains delivery terms, customer service phone, and copyright.

**Verification:**

- [ ] Tests pass: `pnpm --filter web test` passes component tests.
- [ ] Build succeeds: `pnpm --filter web build` compiles cleanly.

**Dependencies:** Task 3.4  
**Files likely touched:**

- `apps/web/package.json`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/app/page.tsx`
- `apps/web/src/components/layout/header.tsx`
- `apps/web/src/components/layout/footer.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 5.2: Build RSC Product Detail Page with Fragrance Note Pyramid

**Description:** Create 100% React Server Component for `/product/[slug]` displaying perfume photography, brand details, concentration badge, fragrance note pyramid visualizer (top/heart/base), and variant picker.

**Acceptance criteria:**

- [ ] Server-rendered product detail page with zero client JS hydration for static description.
- [ ] Visual fragrance note pyramid clearly displays top, heart, and base notes with category badges.
- [ ] Variant selector switches bottle sizes (e.g. 50ml, 100ml) and dynamically updates BDT price and stock availability.

**Verification:**

- [ ] Manual check: Inspect page source in browser; verify note pyramid is pre-rendered in HTML.
- [ ] Build succeeds: Next.js RSC compilation succeeds.

**Dependencies:** Task 5.1  
**Files likely touched:**

- `apps/web/src/app/product/[slug]/page.tsx`
- `apps/web/src/components/product/note-pyramid.tsx`
- `apps/web/src/components/product/variant-picker.tsx`
- `apps/web/src/components/product/image-gallery.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 5.3: Build Shop catalog browsing & multi-attribute filters with `nuqs`

**Description:** Build `/shop` catalog page with multi-attribute filtering (brand, concentration, fragrance notes, gender, price range) synchronized with URL search params via `nuqs`.

**Acceptance criteria:**

- [ ] Multi-filter sidebar (desktop) and bottom sheet filter drawer (`vaul` on mobile).
- [ ] Filter selections update URL query parameters seamlessly via `nuqs`.
- [ ] Product grid renders responsive cards with WebP/AVIF images, concentration badge, and price in BDT.

**Verification:**

- [ ] Manual check: Filter by "Woody" notes and "EDP"; verify URL reflects params and products update.
- [ ] Build succeeds: Next.js page build completes cleanly.

**Dependencies:** Task 5.2  
**Files likely touched:**

- `apps/web/src/app/shop/page.tsx`
- `apps/web/src/components/shop/filter-sidebar.tsx`
- `apps/web/src/components/shop/filter-drawer.tsx`
- `apps/web/src/lib/search-params.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.4: Build Persistent Zustand Cart sliding drawer with `vaul`

**Description:** Build mobile-friendly sliding cart drawer using `vaul` and Zustand 5.1, persisting cart state to `localStorage` with quantity controls and BDT subtotal.

**Acceptance criteria:**

- [ ] Drawer slides smoothly from bottom on mobile and from right on desktop.
- [ ] Supports quantity adjustments, variant removal, and stock cap enforcement.
- [ ] Cart state persists across page reloads.

**Verification:**

- [ ] Tests pass: Vitest test verifies Zustand cart actions (add, remove, cap at stock).
- [ ] Manual check: Add 100ml perfume to cart, refresh page, confirm cart retains item.

**Dependencies:** Task 5.3  
**Files likely touched:**

- `apps/web/src/stores/cart-store.ts`
- `apps/web/src/components/cart/cart-drawer.tsx`
- `apps/web/src/components/cart/cart-item.tsx`

**Estimated scope:** Small (3 files)

---

### Task 5.5: Build Streamlined COD Checkout page with Cloudflare Turnstile

**Description:** Build `/checkout` page collecting customer details, phone number (+880 format), city, delivery zone (updating delivery fee), Cloudflare Turnstile widget, and placing atomic COD order.

**Acceptance criteria:**

- [ ] Single-page checkout with guest default; validates phone format (`+8801XXXXXXXXX`).
- [ ] Delivery zone selector dynamically recalculates total BDT amount (Inside Dhaka 80 BDT, Sub-Dhaka 120 BDT, Outside Dhaka 150 BDT).
- [ ] Cloudflare Turnstile widget verifies user interaction; calls `POST /checkout/cod` and redirects to `/order-success/[orderNumber]`.

**Verification:**

- [ ] Tests pass: Component test verifies form validation on malformed phone number.
- [ ] Manual check: Place test COD order and verify redirect to success page.

**Dependencies:** Task 5.4  
**Files likely touched:**

- `apps/web/src/app/checkout/page.tsx`
- `apps/web/src/components/checkout/checkout-form.tsx`
- `apps/web/src/components/checkout/turnstile-widget.tsx`
- `apps/web/src/app/order-success/[orderNumber]/page.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 5.6: Implement Dynamic SEO metadata, JSON-LD schemas, sitemap.ts & robots.ts

**Description:** Configure dynamic SEO metadata, Open Graph images, JSON-LD structured data (`Product`, `Offer`, `BreadcrumbList`, `Organization`), and DB-driven `sitemap.ts` and `robots.ts`.

**Acceptance criteria:**

- [ ] Product pages output valid `Product` and `Offer` JSON-LD schemas with BDT currency.
- [ ] `/sitemap.xml` dynamically queries active products, brands, and CMS pages.
- [ ] Open Graph and Twitter card meta tags injected cleanly.

**Verification:**

- [ ] Tests pass: Rich Results test schema validation passes on generated JSON-LD.
- [ ] Manual check: Inspect `http://localhost:3000/sitemap.xml` and verify valid XML structure.

**Dependencies:** Task 5.5  
**Files likely touched:**

- `apps/web/src/app/sitemap.ts`
- `apps/web/src/app/robots.ts`
- `apps/web/src/components/seo/json-ld.tsx`
- `apps/web/src/lib/seo-metadata.ts`

**Estimated scope:** Medium (4 files)

---

## Checkpoint: Storefront Verified (Phase 5)

- [ ] Storefront home, shop, and product pages render cleanly.
- [ ] Fragrance note pyramid pre-renders on server via RSC.
- [ ] Filtering, cart drawer, and Turnstile COD checkout function smoothly.
- [ ] Dynamic sitemap and JSON-LD schemas validate.

---

## Phase 6: System Verification, E2E Testing & Dokploy Production Packaging

### Task 6.1: Implement Playwright E2E full fulfillment test suite

**Description:** Build automated E2E test suite with Playwright 1.65 simulating the end-to-end customer and admin journey: browse catalog → add variant to cart → COD checkout → admin logs in with MFA → admin confirms order → admin prints invoice → stock ledger verified.

**Acceptance criteria:**

- [ ] Playwright test suite executes headless against staging/preview environment.
- [ ] Validates that stock decrements by exactly the purchased quantity after checkout.
- [ ] Verifies order status transition in admin and invoice print view.

**Verification:**

- [ ] Tests pass: Run `pnpm --filter web exec playwright test` with all specs green.

**Dependencies:** Task 4.7, Task 5.6  
**Files likely touched:**

- `apps/web/e2e/cod-fulfillment-flow.spec.ts`
- `apps/web/playwright.config.ts`

**Estimated scope:** Small (2 files)

---

### Task 6.2: Execute Lighthouse mobile performance audit

**Description:** Audit storefront homepage and product detail page against the performance budget using mobile simulation (Lighthouse score ≥ 95, LCP < 2.0s, CLS < 0.05).

**Acceptance criteria:**

- [ ] Mobile Lighthouse score is ≥ 95.
- [ ] Largest Contentful Paint (LCP) is < 2.0 seconds on throttled 4G.
- [ ] Cumulative Layout Shift (CLS) is < 0.05.

**Verification:**

- [ ] Manual check: Run Lighthouse audit on production build and confirm green metrics.

**Dependencies:** Task 6.1  
**Files likely touched:**

- `apps/web/next.config.ts`

**Estimated scope:** XS (1 file)

---

### Task 6.3: Build and verify production Docker containers via `docker-compose.prod.yml`

**Description:** Verify multi-stage Dockerfiles for `apps/web`, `apps/admin`, and `apps/api` using `turbo prune`, and test container orchestration via `docker-compose.prod.yml` for Dokploy VPS deployment.

**Acceptance criteria:**

- [ ] Multi-stage Docker builds pass for all 3 apps with image sizes < 150MB each.
- [ ] `docker compose -f docker-compose.prod.yml up` starts all 3 services cleanly on `dokploy-network`.
- [ ] API healthcheck and frontend pages respond through container ports.

**Verification:**

- [ ] Tests pass: `docker compose -f docker-compose.prod.yml build` succeeds without layer caching errors.
- [ ] Manual check: Dokploy deployment documentation in `docs/docker-dokploy-deployment-guide.md` matches compose configuration.

**Dependencies:** Task 6.2  
**Files likely touched:**

- `apps/web/Dockerfile`
- `apps/admin/Dockerfile`
- `apps/api/Dockerfile`
- `docker-compose.prod.yml`

**Estimated scope:** Medium (4 files)

---

## Checkpoint: Production Launch Ready (Phase 6)

- [ ] Playwright E2E test passes end-to-end.
- [ ] Mobile Lighthouse score is ≥ 95 with LCP < 2.0s.
- [ ] Docker Compose containers build cleanly and are ready for Dokploy VPS deployment.
- [ ] Review final checklist with human before cutover.
