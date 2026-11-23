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

- [x] `GET /settings/delivery-zones` returns active delivery zones with charges.
- [x] `GET /settings/public` returns store branding, title templates, and validated tracking IDs.
- [x] 301 redirect engine matches requested paths and returns target URL and HTTP status.

**Verification:**

- [x] Tests pass: Integration tests for delivery zone update and redirect lookup.
- [x] Build succeeds: API builds cleanly.

**Dependencies:** Task 3.3  
**Files likely touched:**

- `apps/api/src/modules/settings/delivery-zones.service.ts`
- `apps/api/src/modules/settings/settings.service.ts`
- `apps/api/src/modules/settings/settings.controller.ts`
- `apps/api/src/modules/settings/redirects.service.ts`

**Estimated scope:** Medium (4 files)

---

## Checkpoint: Catalog & Order Concurrency (Phase 3)

- [x] Catalog CRUD and FTS search operational.
- [x] Atomic COD checkout passes concurrency stress test without race conditions or overselling.
- [x] State transitions update inventory ledger accurately on cancel/return.
- [x] 3 delivery zones, site settings, and 301 redirects active.

---

## Phase 4: Admin Management Panel (`apps/admin`)

### Task 4.1a: Scaffold Admin shell, Tailwind CSS 4, shadcn/ui & TanStack Query provider

**Description:** Bootstrap `apps/admin` with Next.js 16, Tailwind CSS 4, shadcn/ui base setup, and TanStack Query client configured with automatic token refresh.

**Acceptance criteria:**

- [ ] `apps/admin` initialized with Next.js 16, Tailwind CSS 4, and shadcn/ui utilities.
- [ ] TanStack Query client configured with automatic token refresh.

**Verification:**

- [ ] Build succeeds: `pnpm --filter admin build` completes cleanly.

**Dependencies:** Task 3.4  
**Files likely touched:**

- `apps/admin/package.json`
- `apps/admin/src/app/layout.tsx`
- `apps/admin/src/lib/query-client.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1b: Implement Supabase TOTP MFA login page & middleware auth guard

**Description:** Implement Supabase client, Next.js middleware route protection, and admin login interface with mandatory TOTP MFA verification code step.

**Acceptance criteria:**

- [ ] Admin login interface with email/password + mandatory TOTP MFA verification code step.
- [ ] Middleware redirects unauthenticated or non-MFA sessions to `/login`.

**Verification:**

- [ ] Tests pass: `pnpm --filter admin test` verifies auth & MFA state transitions.

**Dependencies:** Task 4.1a  
**Files likely touched:**

- `apps/admin/src/lib/supabase-client.ts`
- `apps/admin/src/middleware.ts`
- `apps/admin/src/app/(auth)/login/page.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1c: Build RBAC dashboard layout & role-based sidebar navigation

**Description:** Create the `(dashboard)` shell layout with dynamic sidebar navigation filtered by admin role (`owner`, `manager`, `staff`).

**Acceptance criteria:**

- [ ] Sidebar navigation renders links dynamically based on role (`owner`, `manager`, `staff`).
- [ ] Unauthorized role routes are guarded cleanly.

**Verification:**

- [ ] Tests pass: `pnpm --filter admin test` verifies role-based sidebar visibility.
- [ ] Build succeeds: `pnpm --filter admin build` completes cleanly.

**Dependencies:** Task 4.1b  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/layout.tsx`
- `apps/admin/src/components/layout/admin-sidebar.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.2a: Build Products & Brands `@tanstack/react-table` listing page

**Description:** Create data tables (`@tanstack/react-table`) for products and brands with pagination, sorting, search, and stock level badges.

**Acceptance criteria:**

- [ ] Products table supports pagination, sorting, search, and stock level badges.
- [ ] Brands listing/management accessible from catalog view.

**Verification:**

- [ ] Build succeeds: `pnpm --filter admin build` compiles cleanly.

**Dependencies:** Task 4.1c  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/products/page.tsx`
- `apps/admin/src/components/products/products-table.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.2b: Build Variant editor modal & Image uploader component

**Description:** Build the bottle variant modal (ml, stock, SKU, price BDT) and R2/media image uploader component for products.

**Acceptance criteria:**

- [ ] Variant editor allows adding/editing bottle sizes (ml), SKU, BDT price, and stock counts.
- [ ] Image uploader uploads product photography via `/media/upload` with preview.

**Verification:**

- [ ] Build succeeds: `pnpm --filter admin build` compiles cleanly.

**Dependencies:** Task 4.2a  
**Files likely touched:**

- `apps/admin/src/components/products/variant-form.tsx`
- `apps/admin/src/components/products/image-upload.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.2c: Build Fragrance Note pyramid selector & Product detail/edit page

**Description:** Build the fragrance note pyramid selector (top, heart, base) and wire it with variant form and image uploader on `/products/[id]`.

**Acceptance criteria:**

- [ ] Fragrance note selector groups notes into top, heart, and base categories.
- [ ] Creating/editing a perfume with 3 bottle sizes saves and reflects accurately in the products table.

**Verification:**

- [ ] Manual check: Create perfume with 3 bottle sizes and verify table displays accurate stock.
- [ ] Build succeeds: `pnpm --filter admin build` compiles cleanly.

**Dependencies:** Task 4.2b  
**Files likely touched:**

- `apps/admin/src/components/products/notes-selector.tsx`
- `apps/admin/src/app/(dashboard)/products/[id]/page.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.3a: Configure Tiptap 3.35 ProseMirror JSON schema & toolbar

**Description:** Configure Tiptap 3.35 schema restricting allowed nodes/marks (preventing script tags and arbitrary attributes) and build the formatting toolbar.

**Acceptance criteria:**

- [ ] Supports headings, bold, italic, bullet lists, ordered lists, and blockquotes.
- [ ] Custom schema prevents script tags and arbitrary attribute injection.

**Verification:**

- [ ] Build succeeds: `pnpm --filter admin build` compiles cleanly.

**Dependencies:** Task 4.2c  
**Files likely touched:**

- `apps/admin/src/components/editor/schema-config.ts`
- `apps/admin/src/components/editor/editor-toolbar.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.3b: Build Tiptap JSON editor component & Vitest verification

**Description:** Assemble the Tiptap rich-text editor reading/emitting pure ProseMirror JSON and add Vitest unit tests.

**Acceptance criteria:**

- [ ] Outputs and reads pure ProseMirror JSON structure without raw HTML injection risks.

**Verification:**

- [ ] Tests pass: Vitest test confirms editor parses and outputs valid JSON.
- [ ] Manual check: Format description in admin and verify stored JSON structure.

**Dependencies:** Task 4.3a  
**Files likely touched:**

- `apps/admin/src/components/editor/tiptap-editor.tsx`
- `apps/admin/test/tiptap-editor.spec.ts`

**Estimated scope:** Small (2 files)

---

### Task 4.4a: Build Orders Management table with status filter & quick phone action

**Description:** Build orders administration table with status filtering (`pending`, `confirmed`, `shipped`, `delivered`, `cancelled`, `returned`), customer search, and quick phone call action.

**Acceptance criteria:**

- [ ] Real-time order listing with status badges, search, and quick `tel:` phone call action.
- [ ] Filter tabs by order status.

**Verification:**

- [ ] Build succeeds: `pnpm --filter admin build` passes.

**Dependencies:** Task 4.3b  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/orders/page.tsx`
- `apps/admin/src/components/orders/status-badge.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.4b: Build Order detail drawer & status transition dialog

**Description:** Build the order detail drawer showing item breakdown, BDT pricing, and delivery zone, plus the status transition dialog with mandatory note/reason.

**Acceptance criteria:**

- [ ] Shows complete order item breakdown, BDT pricing, and delivery zone.
- [ ] Status transition modal allows advancing order state with mandatory note/reason.

**Verification:**

- [ ] Manual check: Advance order from `PENDING` to `CONFIRMED` and verify history log entry.
- [ ] Build succeeds: `pnpm --filter admin build` passes.

**Dependencies:** Task 4.4a  
**Files likely touched:**

- `apps/admin/src/components/orders/order-detail-sheet.tsx`
- `apps/admin/src/components/orders/status-dialog.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.5a: Create Dual-Layout print CSS (`A4` & `80mm Thermal`) & layout toggle

**Description:** Create `@media print` CSS supporting Standard A4 and 80mm POS Thermal Receipt formats, plus the layout toggle component.

**Acceptance criteria:**

- [ ] Toggle switch between "Standard A4 Invoice" and "80mm Thermal Receipt".
- [ ] `@media print` CSS formats each layout accurately without page clipping or horizontal scrollbars.

**Verification:**

- [ ] Tests pass: CSS print styles validate without syntax errors.

**Dependencies:** Task 4.4b  
**Files likely touched:**

- `apps/admin/src/styles/print-invoice.css`
- `apps/admin/src/components/orders/print-layout-toggle.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.5b: Build Print Invoice & Packing Slip page (`/orders/[id]/print`)

**Description:** Build the dedicated print preview page displaying store header, order number, customer phone/address, item list, and BDT total.

**Acceptance criteria:**

- [ ] Print preview page displays store header, order number, customer phone/address, item list, and BDT total.

**Verification:**

- [ ] Manual check: Open print dialog in browser; verify A4 fits single page and 80mm formats into receipt width.
- [ ] Build succeeds: `pnpm --filter admin build` passes.

**Dependencies:** Task 4.5a  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/orders/[id]/print/page.tsx`

**Estimated scope:** XS (1 file)

---

### Task 4.6a: Build Dashboard summary cards & lazy-loaded Recharts widgets

**Description:** Build admin dashboard with summary cards (Total Sales BDT, Pending Orders, Low Stock Alerts) and lazy-loaded Recharts line/pie charts.

**Acceptance criteria:**

- [ ] Summary cards: Total Sales (BDT), Pending Orders, Low Stock Alerts.
- [ ] Recharts line chart of sales over time and status distribution pie chart (lazy-loaded).

**Verification:**

- [ ] Build succeeds: Charts bundle is split and lazy-loaded.

**Dependencies:** Task 4.5b  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/page.tsx`
- `apps/admin/src/components/dashboard/sales-chart.tsx`
- `apps/admin/src/components/dashboard/low-stock-alert.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.6b: Build Inventory Audit Log table (`/inventory/logs`)

**Description:** Build inventory change log page displaying every stock increment/decrement with variant SKU, change type, and reference ID.

**Acceptance criteria:**

- [ ] Inventory logs table displays every stock increment/decrement with reference ID.

**Verification:**

- [ ] Manual check: Dashboard and inventory logs load smoothly and display accurate figures.
- [ ] Build succeeds: `pnpm --filter admin build` passes.

**Dependencies:** Task 4.6a  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/inventory/logs/page.tsx`

**Estimated scope:** XS (1 file)

---

### Task 4.7a: Build Site Settings & 3-tier Delivery Zones admin page

**Description:** Build `/settings` page for editing store branding, SEO meta templates, tracking IDs, and 3-tier delivery zone charges (Inside Dhaka, Sub-Dhaka, Outside Dhaka).

**Acceptance criteria:**

- [ ] Admin can edit delivery charges for Inside Dhaka, Sub-Dhaka, and Outside Dhaka.
- [ ] Admin can update store branding, title templates, and tracking IDs.

**Verification:**

- [ ] Build succeeds: `pnpm --filter admin build` passes.

**Dependencies:** Task 4.6b  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/settings/page.tsx`

**Estimated scope:** XS (1 file)

---

### Task 4.7b: Build Drag-and-Drop Homepage Banners (`@dnd-kit`) page

**Description:** Build `/banners` management page with `@dnd-kit` drag-and-drop reordering and active/inactive toggles.

**Acceptance criteria:**

- [ ] Banners can be reordered using drag-and-drop and activated/deactivated.

**Verification:**

- [ ] Build succeeds: `pnpm --filter admin build` passes.

**Dependencies:** Task 4.7a  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/banners/page.tsx`

**Estimated scope:** XS (1 file)

---

### Task 4.7c: Build Customer Phone/IP Fraud Blocklist admin page

**Description:** Build `/customers/blocklist` page for adding and removing customer phone numbers and IPs from the COD fraud blocklist.

**Acceptance criteria:**

- [ ] Phone numbers and IPs can be added/removed from the COD blocklist.

**Verification:**

- [ ] Manual check: Add test phone to blocklist; verify entry appears in table.
- [ ] Build succeeds: Full admin build completes without errors.

**Dependencies:** Task 4.7b  
**Files likely touched:**

- `apps/admin/src/app/(dashboard)/customers/blocklist/page.tsx`

**Estimated scope:** XS (1 file)

---

## Checkpoint: Admin Panel Ready (Phase 4)

- [ ] Admin authentication with TOTP MFA functional.
- [ ] Catalog CRUD, Tiptap JSON editor, and image uploads operational.
- [ ] Orders table and status transitions working.
- [ ] Dual print invoice (A4 and 80mm thermal) verified in print preview.
- [ ] Blocklist and delivery zone configurations fully manageable.

---

## Phase 5: Customer Storefront Application (`apps/web`)

### Task 5.1a: Scaffold Storefront shell, Next.js 16 App Router & Google Fonts

**Description:** Initialize `apps/web` on Next.js 16 App Router with Tailwind CSS 4, Google Font optimization (`display: swap`), and homepage shell.

**Acceptance criteria:**

- [ ] Root layout with optimized font subsets (`display: swap`).
- [ ] Storefront home page renders cleanly.

**Verification:**

- [ ] Build succeeds: `pnpm --filter web build` compiles cleanly.

**Dependencies:** Task 3.4  
**Files likely touched:**

- `apps/web/package.json`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/app/page.tsx`

**Estimated scope:** Small (3 files)

---

### Task 5.1b: Build Storefront Header & Footer

**Description:** Build responsive storefront Header (search trigger, brand logo, cart drawer icon with item count badge) and Footer (delivery terms, customer service phone, BDT currency indicator, copyright).

**Acceptance criteria:**

- [ ] Header includes search trigger, brand logo, and cart drawer icon with item count badge.
- [ ] Footer contains delivery terms, customer service phone, BDT indicator, and copyright.

**Verification:**

- [ ] Tests pass: `pnpm --filter web test` passes header/footer component tests.
- [ ] Build succeeds: `pnpm --filter web build` compiles cleanly.

**Dependencies:** Task 5.1a  
**Files likely touched:**

- `apps/web/src/components/layout/header.tsx`
- `apps/web/src/components/layout/footer.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.2a: Build RSC Fragrance Note Pyramid & Image Gallery components

**Description:** Create server-rendered Fragrance Note Pyramid visualizer (top, heart, base notes with category badges) and responsive product image gallery.

**Acceptance criteria:**

- [ ] Visual fragrance note pyramid clearly displays top, heart, and base notes with category badges.
- [ ] Image gallery displays perfume photography with WebP/AVIF support.

**Verification:**

- [ ] Build succeeds: `pnpm --filter web build` compiles cleanly.

**Dependencies:** Task 5.1b  
**Files likely touched:**

- `apps/web/src/components/product/note-pyramid.tsx`
- `apps/web/src/components/product/image-gallery.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.2b: Build Variant Picker & RSC Product Detail Page (`/product/[slug]`)

**Description:** Create interactive bottle variant picker (ml, BDT price, stock availability) and 100% RSC `/product/[slug]` page with zero client JS hydration for static description.

**Acceptance criteria:**

- [ ] Server-rendered product detail page with zero client JS hydration for static description.
- [ ] Variant selector switches bottle sizes (e.g. 50ml, 100ml) and dynamically updates BDT price and stock availability.

**Verification:**

- [ ] Manual check: Inspect page source in browser; verify note pyramid is pre-rendered in HTML.
- [ ] Build succeeds: Next.js RSC compilation succeeds.

**Dependencies:** Task 5.2a  
**Files likely touched:**

- `apps/web/src/components/product/variant-picker.tsx`
- `apps/web/src/app/product/[slug]/page.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.3a: Configure `nuqs` search params & Desktop Filter Sidebar

**Description:** Define `nuqs` URL search param parsers (brand, concentration, fragrance notes, gender, price range) and build the desktop filter sidebar.

**Acceptance criteria:**

- [ ] Filter selections update URL query parameters seamlessly via `nuqs`.
- [ ] Multi-filter sidebar works on desktop viewports.

**Verification:**

- [ ] Build succeeds: `pnpm --filter web build` compiles cleanly.

**Dependencies:** Task 5.2b  
**Files likely touched:**

- `apps/web/src/lib/search-params.ts`
- `apps/web/src/components/shop/filter-sidebar.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.3b: Build Mobile `vaul` Filter Drawer & `/shop` catalog grid page

**Description:** Build mobile bottom-sheet filter drawer (`vaul`) and `/shop` responsive product grid with WebP/AVIF images, concentration badge, and BDT pricing.

**Acceptance criteria:**

- [ ] Bottom sheet filter drawer (`vaul`) works on mobile.
- [ ] Product grid renders responsive cards with WebP/AVIF images, concentration badge, and price in BDT.

**Verification:**

- [ ] Manual check: Filter by "Woody" notes and "EDP"; verify URL reflects params and products update.
- [ ] Build succeeds: Next.js page build completes cleanly.

**Dependencies:** Task 5.3a  
**Files likely touched:**

- `apps/web/src/components/shop/filter-drawer.tsx`
- `apps/web/src/app/shop/page.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.4a: Build Persistent Zustand 5.1 Cart Store with stock cap & Vitest tests

**Description:** Implement Zustand 5.1 cart store persisted to `localStorage` with add, remove, quantity update, stock cap enforcement, and BDT subtotal calculation.

**Acceptance criteria:**

- [ ] Supports quantity adjustments, variant removal, and stock cap enforcement.
- [ ] Cart state persists across page reloads.

**Verification:**

- [ ] Tests pass: Vitest test verifies Zustand cart actions (add, remove, cap at stock).

**Dependencies:** Task 5.3b  
**Files likely touched:**

- `apps/web/src/stores/cart-store.ts`
- `apps/web/test/cart-store.spec.ts`

**Estimated scope:** Small (2 files)

---

### Task 5.4b: Build `vaul` Sliding Cart Drawer & Cart Item controls

**Description:** Build mobile-friendly sliding cart drawer (`vaul`) sliding from bottom on mobile and right on desktop, wired to the Zustand cart store.

**Acceptance criteria:**

- [ ] Drawer slides smoothly from bottom on mobile and from right on desktop.
- [ ] Displays cart items, quantity controls, and BDT subtotal.

**Verification:**

- [ ] Manual check: Add 100ml perfume to cart, refresh page, confirm cart retains item.
- [ ] Build succeeds: `pnpm --filter web build` compiles cleanly.

**Dependencies:** Task 5.4a  
**Files likely touched:**

- `apps/web/src/components/cart/cart-drawer.tsx`
- `apps/web/src/components/cart/cart-item.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.5a: Build Cloudflare Turnstile widget & COD Checkout Form

**Description:** Build Cloudflare Turnstile widget wrapper and COD checkout form collecting customer details, `+880` phone validation, and dynamic delivery zone fee calculation.

**Acceptance criteria:**

- [ ] Validates Bangladeshi phone format (`+8801XXXXXXXXX`).
- [ ] Delivery zone selector dynamically recalculates total BDT amount (Inside Dhaka 80 BDT, Sub-Dhaka 120 BDT, Outside Dhaka 150 BDT).
- [ ] Cloudflare Turnstile widget verifies user interaction.

**Verification:**

- [ ] Tests pass: Component test verifies form validation on malformed phone number.

**Dependencies:** Task 5.4b  
**Files likely touched:**

- `apps/web/src/components/checkout/turnstile-widget.tsx`
- `apps/web/src/components/checkout/checkout-form.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.5b: Build `/checkout` page & `/order-success/[orderNumber]` confirmation page

**Description:** Assemble `/checkout` page calling `POST /checkout/cod` and redirecting to `/order-success/[orderNumber]` confirmation page.

**Acceptance criteria:**

- [ ] Single-page checkout with guest default calls `POST /checkout/cod` and redirects to `/order-success/[orderNumber]`.

**Verification:**

- [ ] Manual check: Place test COD order and verify redirect to success page.
- [ ] Build succeeds: `pnpm --filter web build` compiles cleanly.

**Dependencies:** Task 5.5a  
**Files likely touched:**

- `apps/web/src/app/checkout/page.tsx`
- `apps/web/src/app/order-success/[orderNumber]/page.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.6a: Build JSON-LD schemas & SEO metadata helper

**Description:** Build JSON-LD structured data components (`Product`, `Offer`, `BreadcrumbList`, `Organization`) with BDT currency and Open Graph / Twitter card metadata helper.

**Acceptance criteria:**

- [ ] Product pages output valid `Product` and `Offer` JSON-LD schemas with BDT currency.
- [ ] Open Graph and Twitter card meta tags injected cleanly.

**Verification:**

- [ ] Tests pass: Rich Results test schema validation passes on generated JSON-LD.

**Dependencies:** Task 5.5b  
**Files likely touched:**

- `apps/web/src/components/seo/json-ld.tsx`
- `apps/web/src/lib/seo-metadata.ts`

**Estimated scope:** Small (2 files)

---

### Task 5.6b: Implement DB-driven `sitemap.ts` & `robots.ts`

**Description:** Configure dynamic `sitemap.ts` querying active products, brands, and CMS pages, plus `robots.ts`.

**Acceptance criteria:**

- [ ] `/sitemap.xml` dynamically queries active products, brands, and CMS pages.
- [ ] `/robots.txt` configured cleanly.

**Verification:**

- [ ] Manual check: Inspect `http://localhost:3000/sitemap.xml` and verify valid XML structure.
- [ ] Build succeeds: `pnpm --filter web build` compiles cleanly.

**Dependencies:** Task 5.6a  
**Files likely touched:**

- `apps/web/src/app/sitemap.ts`
- `apps/web/src/app/robots.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Storefront Verified (Phase 5)

- [ ] Storefront home, shop, and product pages render cleanly.
- [ ] Fragrance note pyramid pre-renders on server via RSC.
- [ ] Filtering, cart drawer, and Turnstile COD checkout function smoothly.
- [ ] Dynamic sitemap and JSON-LD schemas validate.

---

## Phase 6: System Verification, E2E Testing & Dokploy Production Packaging

### Task 6.1a: Configure Playwright 1.65 & E2E test environment

**Description:** Set up `apps/web/playwright.config.ts` and test environment configuration for headless E2E execution.

**Acceptance criteria:**

- [ ] Playwright 1.65 configured for headless execution against staging/preview environment.

**Verification:**

- [ ] `pnpm --filter web exec playwright --version` executes cleanly.

**Dependencies:** Task 4.7c, Task 5.6b  
**Files likely touched:**

- `apps/web/playwright.config.ts`

**Estimated scope:** XS (1 file)

---

### Task 6.1b: Implement full COD fulfillment E2E test (`cod-fulfillment-flow.spec.ts`)

**Description:** Build Playwright E2E test simulating: browse catalog → add variant to cart → COD checkout → admin MFA login → confirm order → print invoice → stock ledger verified.

**Acceptance criteria:**

- [ ] Validates that stock decrements by exactly the purchased quantity after checkout.
- [ ] Verifies order status transition in admin and invoice print view.

**Verification:**

- [ ] Tests pass: Run `pnpm --filter web exec playwright test` with all specs green.

**Dependencies:** Task 6.1a  
**Files likely touched:**

- `apps/web/e2e/cod-fulfillment-flow.spec.ts`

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

- `apps/web/next.config.ts`

**Estimated scope:** XS (1 file)

---

### Task 6.3a: Verify multi-stage Dockerfiles (`web`, `admin`, `api`)

**Description:** Verify multi-stage Dockerfiles for `apps/web`, `apps/admin`, and `apps/api` using `turbo prune`, ensuring image sizes < 150MB each.

**Acceptance criteria:**

- [ ] Multi-stage Docker builds pass for all 3 apps with image sizes < 150MB each.

**Verification:**

- [ ] Build succeeds for all 3 Dockerfiles without layer caching errors.

**Dependencies:** Task 6.2  
**Files likely touched:**

- `apps/web/Dockerfile`
- `apps/admin/Dockerfile`
- `apps/api/Dockerfile`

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
