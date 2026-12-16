# Spec: Multi-Brand Perfume E-Commerce Platform — V1 (Architecture & System Design)

## 1. Objective & Vision

Build a lean, secure, ultra-fast (Lighthouse 95+, mobile LCP < 2s) multi-brand fragrance e-commerce platform tailored for the Bangladesh market.

- **Currency:** Bangladeshi Taka (BDT).
- **Payment:** Cash on Delivery (COD) only (no payment gateway overhead at launch).
- **Checkout:** Streamlined guest checkout by default with optional customer account registration.
- **Admin Control:** Dedicated administrative web app (`frontend/admin`) with full control over catalog, inventory, order processing, COD fraud mitigations, media, CMS, SEO, and site configuration.
- **Delivery Workflow:** Manual courier booking and status transitions by admin staff at launch (no third-party courier APIs for MVP).
- **Deployment Target:** Dokploy on self-hosted Linux VPS via multi-stage Docker Compose containers.

---

## 2. Architecture Overview & Traffic Flow

The architecture decouples the customer-facing storefront from the back-office administration and centralizes business logic, atomic stock mutations, and security controls inside a high-throughput NestJS Fastify API.

```mermaid
flowchart TD
    subgraph Clients["Clients & Edge Tier"]
        Storefront["Storefront (Next.js 16 RSC)<br/>frontend/web - yourperfume.com"]
        AdminApp["Admin Panel (Next.js 16)<br/>frontend/admin - admin.yourperfume.com"]
        CFEdge["Cloudflare Edge & Turnstile<br/>(DDoS, WAF, SSL, Bot Mitigation)"]
    end

    subgraph CDNStorage["Media & Assets"]
        R2["Cloudflare R2 Bucket<br/>(Zero egress fees)"]
        CustomCDN["Custom Domain CDN<br/>(WebP/AVIF cached images)"]
    end

    subgraph AppCluster["Application Tier (Dokploy / Docker)"]
        NestAPI["NestJS 12 + Fastify Engine<br/>backend/api - api.yourperfume.com"]
        ZodPipe["Zod Strict Validation Pipe"]
        RBAC["Jose JWKS + RBAC Guards"]
        Throttler["Fastify Rate Limiter / Throttler"]
        SharpWorker["Sharp Media Processor<br/>(Thumbnail / Card / Full)"]
        CronRunner["@nestjs/schedule Cron<br/>(Background DB Jobs)"]
    end

    subgraph DataTier["Data Tier (Supabase Singapore)"]
        Postgres[(PostgreSQL 15+ Engine)]
        Drizzle["Drizzle ORM 0.45.4<br/>(Atomic Transactions & Queries)"]
        RLS["Postgres Row Level Security (RLS)"]
        FTS["Postgres FTS + pg_trgm + unaccent"]
        Realtime["Supabase Realtime Channel<br/>(New order alerts to Admin)"]
    end

    CFEdge --> Storefront
    CFEdge --> AdminApp
    Storefront -- "RSC Server Fetch & Cart Checkout" --> NestAPI
    AdminApp -- "TanStack Query + JWT Auth" --> NestAPI
    NestAPI --> ZodPipe --> RBAC --> Throttler
    NestAPI --> Drizzle --> Postgres
    NestAPI --> SharpWorker --> R2
    R2 --> CustomCDN --> Storefront
    Postgres --> RLS
    Postgres --> FTS
    Postgres -.-> Realtime -.-> AdminApp
    CronRunner --> Postgres
```

---

## 3. Monorepo Structure

Managed with **Turborepo 2.11.13**, **pnpm 12.21.0**, and **Node.js 26 LTS**:

```
ruvlora-code/
├── .github/
│   └── workflows/
│       └── ci.yml                 # Lint, Typecheck, Test, Build pipeline
├── .husky/
│   ├── pre-commit                 # lint-staged (eslint, prettier)
│   └── commit-msg                 # commitlint --edit $1
├── frontend/
│   ├── web/│   └── admin/├── backend/
│   └── api/                       # NestJS 12.6.0 on Fastify (@nestjs/platform-fastify)
│       ├── src/
│       │   ├── modules/           # auth, products, orders, inventory, media, cms
│       │   ├── common/            # guards (RBAC), pipes (Zod), filters (GlitchTip error tracking)
│       │   ├── database/          # Drizzle schema, connection pool, migrations
│       │   └── main.ts
│       ├── test/                  # Jest + Supertest integration tests
│       ├── Dockerfile
│       └── package.json
├── packages/
│   ├── shared/                    # Shared contracts and utilities
│   │   ├── src/
│   │   │   ├── schemas/           # Zod schemas (order, product, auth, settings)
│   │   │   ├── types/             # Inferred TypeScript types and interfaces
│   │   │   └── constants/         # Order statuses, concentrations, note tiers
│   │   └── package.json
│   ├── eslint-config/             # Shared ESLint 10 + typescript-eslint rules
│   └── typescript-config/         # tsconfig.base.json (TypeScript 6.0.3)
├── docs/
│   └── docker-dokploy-deployment-guide.md
├── spec/
│   ├── capability-map.md
│   └── SPEC-architecture.md
├── docker-compose.prod.yml
├── turbo.json
├── pnpm-workspace.yaml
├── .commitlintrc.json
└── package.json
```

---

## 4. Database Schema (PostgreSQL on Supabase)

### 4.1 Tables & Key Columns

#### Catalog & Perfume Specifics

- `brands`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `name`: `varchar(150) not null`
  - `slug`: `varchar(150) not null unique`
  - `logo_url`: `text`
  - `description`: `text`
  - `country_of_origin`: `varchar(100)`
  - `is_active`: `boolean default true`
  - `meta_title`: `varchar(255)`, `meta_description`: `text`
  - `created_at`, `updated_at`: `timestamptz not null default now()`

- `fragrance_notes`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `name`: `varchar(100) not null unique` (e.g. "Bergamot", "Oud", "Vanilla")
  - `slug`: `varchar(100) not null unique`
  - `category`: `varchar(50)` (Citrus, Floral, Woody, Oriental, Fresh, Gourmand)
  - `icon_url`: `text`

- `products`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `brand_id`: `uuid not null references brands(id) on delete restrict`
  - `name`: `varchar(255) not null`
  - `slug`: `varchar(255) not null unique`
  - `description_json`: `jsonb not null` (Structured Tiptap document, no raw HTML)
  - `concentration`: `varchar(50) not null` (`EDT`, `EDP`, `Parfum`, `Extrait de Parfum`, `EDC`, `Attar`)
  - `gender`: `varchar(20) not null default 'unisex'` (`unisex`, `male`, `female`)
  - `is_active`: `boolean not null default true`
  - `is_featured`: `boolean not null default false`
  - `base_price`: `numeric(10, 2) not null` (Lowest variant price in BDT for listing)
  - `sort_order`: `int not null default 0`
  - `search_vector`: `tsvector` (Auto-updated via DB trigger for FTS)
  - `meta_title`: `varchar(255)`, `meta_description`: `text`, `og_image_url`: `text`
  - `canonical_url`: `text`, `noindex`: `boolean default false`
  - `created_at`, `updated_at`: `timestamptz not null default now()`

- `product_notes`
  - `product_id`: `uuid references products(id) on delete cascade`
  - `note_id`: `uuid references fragrance_notes(id) on delete cascade`
  - `note_type`: `varchar(20) not null` (`top`, `heart`, `base`)
  - _Primary Key:_ `(product_id, note_id, note_type)`

- `product_variants`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `product_id`: `uuid not null references products(id) on delete cascade`
  - `sku`: `varchar(100) not null unique` (e.g., `DIOR-SAV-EDP-100`)
  - `volume_ml`: `int not null` (30, 50, 100, 200, etc.)
  - `price`: `numeric(10, 2) not null` (Sale price in BDT)
  - `compare_at_price`: `numeric(10, 2)` (Original/Strike-through price)
  - `stock_quantity`: `int not null default 0 check (stock_quantity >= 0)`
  - `low_stock_threshold`: `int not null default 5`
  - `is_active`: `boolean not null default true`
  - `created_at`, `updated_at`: `timestamptz not null default now()`

- `product_images`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `product_id`: `uuid not null references products(id) on delete cascade`
  - `variant_id`: `uuid references product_variants(id) on delete set null`
  - `image_url`: `text not null`
  - `alt_text`: `varchar(255)`
  - `sort_order`: `int not null default 0`
  - `is_primary`: `boolean not null default false`

- `collections` & `collection_products`
  - `collections`: `id`, `slug`, `name`, `description`, `is_gift_set` (boolean), `banner_url`, `is_active`, `sort_order`
  - `collection_products`: `collection_id`, `product_id`, `sort_order`

#### Customers, Delivery & Checkout

- `customers`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `auth_user_id`: `uuid references auth.users(id) on delete set null` (null for guests)
  - `phone`: `varchar(20) not null unique` (normalized format: e.g. `+8801XXXXXXXXX`)
  - `full_name`: `varchar(150) not null`
  - `email`: `varchar(255)`
  - `default_address`: `text`
  - `default_city`: `varchar(100)`
  - `is_blocked`: `boolean not null default false`
  - `blocked_reason`: `text`
  - `total_orders_count`: `int not null default 0`
  - `total_spent`: `numeric(12, 2) not null default 0.00`
  - `created_at`, `updated_at`: `timestamptz not null default now()`

- `delivery_zones`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `name`: `varchar(100) not null` ("Inside Dhaka", "Sub-Dhaka / Suburban Metro" [e.g. Savar, Gazipur, Keraniganj], "Outside Dhaka")
  - `charge`: `numeric(10, 2) not null` (e.g. 80.00 BDT, 120.00 BDT, 150.00 BDT)
  - `coverage_areas`: `text` (Comma-separated or notes on covered areas / sub-districts)
  - `estimated_delivery_days`: `varchar(50) not null` ("1-2 Days", "2-3 Days", "3-5 Days")
  - `is_active`: `boolean not null default true`

- `coupons`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `code`: `varchar(50) not null unique` (stored uppercase)
  - `discount_type`: `varchar(20) not null` (`percentage`, `fixed_amount`)
  - `discount_value`: `numeric(10, 2) not null`
  - `min_order_amount`: `numeric(10, 2) default 0.00`
  - `max_discount_amount`: `numeric(10, 2)` (cap for percentage discounts)
  - `usage_limit`: `int` (null = unlimited)
  - `usage_count`: `int not null default 0`
  - `valid_from`, `valid_until`: `timestamptz`
  - `is_active`: `boolean not null default true`

#### Orders & COD Management

- `orders`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `order_number`: `varchar(50) not null unique` (Format: `RL-YYYYMMDD-XXXX`)
  - `customer_id`: `uuid references customers(id) on delete restrict`
  - `customer_name`: `varchar(150) not null`
  - `customer_phone`: `varchar(20) not null`
  - `customer_email`: `varchar(255)`
  - `delivery_address`: `text not null`
  - `delivery_city`: `varchar(100) not null`
  - `delivery_zone_id`: `uuid references delivery_zones(id)`
  - `delivery_charge`: `numeric(10, 2) not null`
  - `subtotal_amount`: `numeric(10, 2) not null`
  - `discount_amount`: `numeric(10, 2) not null default 0.00`
  - `coupon_id`: `uuid references coupons(id)`
  - `total_amount`: `numeric(10, 2) not null`
  - `payment_method`: `varchar(20) not null default 'COD'`
  - `status`: `varchar(30) not null default 'pending'` (`pending`, `confirmed`, `shipped`, `delivered`, `returned`, `cancelled`)
  - `cancel_reason`: `text`
  - `admin_notes`: `text`
  - `courier_notes`: `text` (Manual courier tracking number, consignment slip notes)
  - `ip_address`: `varchar(45)`
  - `user_agent`: `text`
  - `turnstile_verified`: `boolean not null default false`
  - `created_at`, `updated_at`: `timestamptz not null default now()`

- `order_items`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `order_id`: `uuid not null references orders(id) on delete cascade`
  - `variant_id`: `uuid not null references product_variants(id) on delete restrict`
  - `product_name`: `varchar(255) not null`
  - `variant_volume_ml`: `int not null`
  - `sku`: `varchar(100) not null`
  - `unit_price`: `numeric(10, 2) not null`
  - `quantity`: `int not null check (quantity > 0)`
  - `total_price`: `numeric(10, 2) not null`

- `order_status_history`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `order_id`: `uuid not null references orders(id) on delete cascade`
  - `from_status`: `varchar(30) not null`
  - `to_status`: `varchar(30) not null`
  - `changed_by_admin_id`: `uuid references auth.users(id)` (null if system triggered)
  - `note`: `text`
  - `created_at`: `timestamptz not null default now()`

- `inventory_logs`
  - `id`: `uuid primary key default gen_random_uuid()`
  - `variant_id`: `uuid not null references product_variants(id)`
  - `change_type`: `varchar(50) not null` (`order_reserved`, `order_cancelled_restock`, `order_returned_restock`, `admin_adjustment`, `manual_restock`)
  - `quantity_change`: `int not null` (positive or negative)
  - `previous_stock`: `int not null`
  - `new_stock`: `int not null`
  - `reference_id`: `uuid` (Order ID or Admin ID)
  - `note`: `text`
  - `created_at`: `timestamptz not null default now()`

#### Marketing, Content, Settings & System

- `reviews`: `id`, `product_id`, `customer_name`, `customer_phone`, `rating` (1-5), `comment`, `is_verified_purchase`, `status` (`pending`, `approved`, `rejected`), `created_at`
- `wishlist`: `id`, `customer_id`, `product_id`, `created_at`
- `banners`: `id`, `title`, `subtitle`, `link_url`, `desktop_image_url`, `mobile_image_url`, `button_text`, `display_location` (`hero`, `promo`, `mid_page`), `sort_order`, `is_active`, `valid_from`, `valid_until`
- `homepage_sections`: `id`, `title`, `section_type` (`featured_products`, `new_arrivals`, `top_sellers`, `brand_spotlight`), `config_json`, `sort_order`, `is_active`
- `cms_pages`: `id`, `title`, `slug`, `content_json` (Tiptap format), `is_published`, `meta_title`, `meta_description`, `updated_at`
- `site_settings`: `id`, `key` (varchar unique), `value_json` (jsonb), `updated_by`, `updated_at`
- `redirects`: `id`, `source_path`, `target_path`, `status_code` (301 or 302), `is_active`, `hit_count`, `created_at`
- `audit_logs`: `id`, `admin_id`, `action`, `entity`, `entity_id`, `diff_json`, `ip_address`, `created_at`
- `blocked_entities`: `id`, `type` (`phone` | `ip`), `value` (varchar unique), `reason`, `blocked_by`, `created_at`
- `jobs`: `id`, `job_type`, `payload_json`, `status` (`pending`, `processing`, `completed`, `failed`), `attempts`, `error_message`, `scheduled_at`, `created_at`

### 4.2 Indexes & Extensions

- Extensions enabled: `pg_trgm`, `unaccent`.
- Trigram Indexes:
  - `CREATE INDEX idx_products_name_trgm ON products USING gin (name gin_trgm_ops);`
  - `CREATE INDEX idx_brands_name_trgm ON brands USING gin (name gin_trgm_ops);`
  - `CREATE INDEX idx_notes_name_trgm ON fragrance_notes USING gin (name gin_trgm_ops);`
- Full-Text Search (FTS):
  - `CREATE INDEX idx_products_search_vector ON products USING gin (search_vector);`
- Operational B-Trees:
  - `CREATE INDEX idx_orders_customer_phone ON orders(customer_phone);`
  - `CREATE INDEX idx_orders_status_created ON orders(status, created_at desc);`
  - `CREATE INDEX idx_variants_product_id ON product_variants(product_id);`
  - `CREATE INDEX idx_variants_sku ON product_variants(sku);`
  - `CREATE INDEX idx_blocked_entities_val ON blocked_entities(type, value);`

### 4.3 Row Level Security (RLS) Approach

1. **Catalog (Products, Brands, Notes, Banners, CMS, Zones):**
   - Public read policy enabled where `is_active = true` (or `is_published = true`).
   - Mutations strictly disabled for public role.
2. **Orders & Inventory:**
   - Public insert directly on Postgres tables is **DISABLED**.
   - All checkouts and stock decrements are routed through the NestJS Fastify API using Drizzle ORM under an isolated database role with transactional rollback capabilities.
   - Customers can query their own order status via API using a secure hash token (`order_number` + salt).
3. **Admin Actions:**
   - Supabase Auth claims contain the role: `owner`, `manager`, or `staff`. Fastify guards verify this before any mutation.

---

## 5. API & Admin Module Maps

### 5.1 NestJS API Modules (`backend/api`)

| Module Name       | Public Endpoints                                                                                    | Admin Endpoints                                                                       | Security & Middleware                                                           |
| ----------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `AuthModule`      | —                                                                                                   | `/admin/auth/login`, `/admin/auth/mfa/verify`, `/admin/auth/me`                       | Supabase JWKS, TOTP MFA validation, `jose`                                      |
| `CatalogModule`   | `GET /catalog/products`, `GET /catalog/products/:slug`, `GET /catalog/brands`, `GET /catalog/notes` | `POST/PATCH/DELETE` for products, brands, notes, variants                             | Public cached with Next.js tags; Admin mutations emit `revalidateTag`           |
| `OrdersModule`    | `POST /checkout/cod` (Create atomic COD order)                                                      | `GET /admin/orders`, `PATCH /admin/orders/:id/status`, `POST /admin/orders/:id/notes` | Strict Zod pipe, Turnstile verify, phone/IP blocklist check, rate limiter       |
| `InventoryModule` | —                                                                                                   | `GET /admin/inventory`, `PATCH /admin/inventory/adjust`, `GET /admin/inventory/logs`  | Requires `manager` or `owner` role, writes `inventory_logs`                     |
| `MediaModule`     | —                                                                                                   | `POST /admin/media/upload` (Multipart)                                                | Sharp image re-encoding (WebP/AVIF, 3 sizes), aws4fetch upload to Cloudflare R2 |
| `MarketingModule` | `POST /coupons/validate`                                                                            | CRUD `/admin/coupons`, `/admin/banners`, `/admin/homepage-sections`                   | Throttled coupon validator; admin drag-and-drop sort order                      |
| `SettingsModule`  | `GET /settings/public`, `GET /settings/redirects`                                                   | CRUD `/admin/settings`, `/admin/redirects`, `/admin/delivery-zones`                   | Cached site settings; restricted to `owner`                                     |
| `AuditModule`     | —                                                                                                   | `GET /admin/audit-logs`                                                               | Restricted to `owner`, auto-logs mutations                                      |
| `JobsModule`      | —                                                                                                   | Internal `@nestjs/schedule` cron workers                                              | Cleans expired reservations, checks orphaned uploads                            |
| `HealthModule`    | `GET /health`                                                                                       | —                                                                                     | `@nestjs/terminus` DB ping, memory check                                        |

### 5.2 Admin Module & Permissions

Access is decided by permission keys, not a fixed matrix ([ADR-006](../docs/decisions/ADR-006-admin-permissions.md)). The owner sets the keys for the Manager and Staff roles, plus per-person exceptions, on **System → Roles & Permissions** (`/permissions`). Owner always has every key.

- **Catalog:** `PERMISSIONS` in `packages/shared/src/schemas/permissions.ts` (key, label, `requires`, default roles, `ownerOnly`).
- **API:** admin routes use `@Roles('owner','manager','staff')` + `@Can(key)` with `AuthGuard, RolesGuard, PermissionsGuard`; owner-only routes use `@Roles('owner')`. No role hierarchy. `test/admin-route-coverage.spec.ts` fails CI on an admin route without either.
- **Field level:** purchase prices (`products.costPrice`) and revenue (`dashboard.revenue`) are stripped from responses and ignored on writes when the key is missing.
- **Admin UI:** `/admin/auth/me` returns `permissions`; `useCan(key)` filters nav and controls.

Defaults (used until the owner saves the page; ✅ on, ❌ off, 🔒 owner only, never grantable):

| Group     | Key                        | What it allows                            | Manager | Staff |
| --------- | -------------------------- | ----------------------------------------- | :-----: | :---: |
| Dashboard | `dashboard.view`           | View dashboard                            |   ✅    |  ✅   |
| Dashboard | `dashboard.revenue`        | See revenue on dashboard                  |   ✅    |  ❌   |
| Orders    | `orders.view`              | View orders                               |   ✅    |  ✅   |
| Orders    | `orders.create`            | Create manual orders                      |   ✅    |  ✅   |
| Orders    | `orders.edit`              | Edit orders                               |   ✅    |  ✅   |
| Orders    | `orders.status`            | Change order status                       |   ✅    |  ✅   |
| Orders    | `orders.trash`             | Move orders to trash and restore          |   ✅    |  ✅   |
| Orders    | `orders.delete`            | Delete orders permanently                 |   ✅    |  ✅   |
| Orders    | `orders.blocklistOverride` | Place orders for blocked phones           |   🔒    |  🔒   |
| Catalog   | `products.view`            | View products and brands                  |   ✅    |  ✅   |
| Catalog   | `products.costPrice`       | See purchase price                        |   ✅    |  ❌   |
| Catalog   | `products.edit`            | Create, edit, publish and delete products |   ✅    |  ❌   |
| Catalog   | `products.import`          | Import products from CSV                  |   ✅    |  ❌   |
| Catalog   | `brands.edit`              | Create, edit and delete brands            |   ✅    |  ❌   |
| Catalog   | `inventory.view`           | View stock and stock history              |   ✅    |  ✅   |
| Catalog   | `inventory.adjust`         | Adjust stock                              |   ✅    |  ❌   |
| Catalog   | `reviews.manage`           | Manage reviews                            |   ✅    |  ❌   |
| Customers | `customers.view`           | View customers                            |   ✅    |  ❌   |
| Customers | `customers.edit`           | Edit, merge, block and delete customers   |   ✅    |  ❌   |
| Customers | `blocklist.manage`         | Manage blocklist                          |   ✅    |  ❌   |
| Customers | `fraudCheck.order`         | Run fraud check on an order               |   ✅    |  ✅   |
| Customers | `fraudCheck.lookup`        | Use Fraud Checker                         |   ✅    |  ✅   |
| Customers | `fraudCheck.settingsView`  | View fraud-check settings                 |   ✅    |  ❌   |
| Customers | `fraudCheck.settings`      | Change fraud-check API keys               |   🔒    |  🔒   |
| Marketing | `coupons.view`             | View coupons                              |   ✅    |  ✅   |
| Marketing | `coupons.edit`             | Create, edit and delete coupons           |   ✅    |  ✅   |
| Marketing | `banners.manage`           | Manage banners                            |   ✅    |  ❌   |
| Reports   | `reports.view`             | View sales report                         |   ✅    |  ✅   |
| Content   | `media.view`               | View media library                        |   ✅    |  ✅   |
| Content   | `media.edit`               | Upload, edit and delete media             |   ✅    |  ❌   |
| Content   | `pages.manage`             | Manage pages                              |   ✅    |  ❌   |
| Settings  | `deliveryZones.view`       | View delivery zones                       |   ✅    |  ✅   |
| Settings  | `deliveryZones.edit`       | Edit delivery zones                       |   ✅    |  ❌   |
| Settings  | `settings.view`            | View store settings                       |   ✅    |  ❌   |
| Settings  | `settings.edit`            | Edit store settings                       |   ✅    |  ❌   |
| Settings  | `redirects.view`           | View redirects                            |   ✅    |  ✅   |
| Settings  | `redirects.edit`           | Edit redirects                            |   ✅    |  ❌   |
| System    | `adminUsers.manage`        | Manage admin users                        |   🔒    |  🔒   |
| System    | `permissions.manage`       | Manage roles and permissions              |   🔒    |  🔒   |

------------------------------------------------- | :---: | :-----: | :--------------------------------: |
| View Dashboard (Sales, Orders, Revenue) | ✅ | ✅ | ⚠️ (Orders count only, no revenue) |
| Order Processing (Pending → Confirmed → Shipped) | ✅ | ✅ | ✅ |
| Order Cancellation / Return Processing | ✅ | ✅ | ❌ |
| Print Packing Slip / Invoice CSS | ✅ | ✅ | ✅ |
| Catalog Management (Products, Brands, Notes) | ✅ | ✅ | ❌ (View only) |
| Inventory Adjustment (Manual restock, stock edit) | ✅ | ✅ | ❌ (View stock levels only) |
| Banner & Homepage Section Drag-and-Drop | ✅ | ✅ | ❌ |
| Customer Directory & Blocklist Toggle | ✅ | ✅ | ❌ |
| Coupon & Promotion Creation | ✅ | ❌ | ❌ |
| Delivery Zones & Charges Configuration | ✅ | ❌ | ❌ |
| Site Settings, SEO Defaults & 301 Redirects | ✅ | ❌ | ❌ |
| View Audit Logs | ✅ | ❌ | ❌ |
| Manage Admin Users & Roles | ✅ | ❌ | ❌ |

---

## 6. COD Order Lifecycle & Stock Rules

### 6.1 State Machine Diagram

```mermaid
stateDiagram-v2
    [*] --> PENDING: Customer checks out (COD)
    note right of PENDING
        - Turnstile & Rate Limit passed
        - Phone & IP blocklist checked
        - Atomic stock decrement (Reserved)
        - inventory_logs recorded
    end note

    PENDING --> CONFIRMED: Admin calls customer to verify
    PENDING --> CANCELLED: Fake/unreachable within 24h

    CONFIRMED --> SHIPPED: Packed & handed to courier (notes updated)
    CONFIRMED --> CANCELLED: Customer requests cancellation before dispatch

    SHIPPED --> DELIVERED: Cash collected at doorstep by courier
    SHIPPED --> RETURNED: Customer rejected / delivery failed

    CANCELLED --> [*]: Stock RESTORED atomically
    RETURNED --> [*]: Stock RESTORED atomically (upon return inspection)
    DELIVERED --> [*]: Stock PERMANENTLY consumed
```

### 6.2 Atomic Concurrency & Stock Reservation

In high-demand fragrance releases, overselling must be physically prevented at the database engine level.

1. **Transaction Isolation:** NestJS executes checkout via Drizzle ORM inside a PostgreSQL `SERIALIZABLE` or `READ COMMITTED` transaction using row locks:
   ```sql
   SELECT id, stock_quantity FROM product_variants
   WHERE id = ANY($variant_ids)
   FOR UPDATE;
   ```
2. **Stock Validation:**
   - If `stock_quantity < requested_quantity`, abort immediately with `409 Conflict: Insufficient stock for [Product Name]`.
3. **Atomic Decrement:**
   ```sql
   UPDATE product_variants
   SET stock_quantity = stock_quantity - $requested_qty,
       updated_at = NOW()
   WHERE id = $variant_id;
   ```
4. **Order Insertion:** Insert `orders` and `order_items`.
5. **Inventory Log:** Insert into `inventory_logs` with `change_type: 'order_reserved'`.
6. **Commit:** All operations succeed together or roll back cleanly.

### 6.3 Restoration Rules

- If status transitions to `CANCELLED` or `RETURNED`:
  - A transaction increments `product_variants.stock_quantity` by the returned quantities.
  - An entry is appended to `inventory_logs` with `change_type: 'order_cancelled_restock'` or `'order_returned_restock'`.

---

## 7. Auth, RBAC & Security Checklist

### 7.1 Authentication Architecture

- **Storefront Customers:** Guest checkout requires no password. Email/phone accounts are optional; login uses Supabase magic link or OTP.
- **Admin Users:** Stored in Supabase Auth with **TOTP MFA on by default**; each admin may turn it off for their own account (password re-check, audit-logged) or remember a browser for 30 days ([ADR-005](../docs/decisions/ADR-005-optional-admin-two-factor.md)). Direct signup is disabled; admin accounts are invited solely by the `owner`.
- **API JWT Verification:** Fastify handles token verification locally using `jose` against Supabase JWKS (`https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`), caching public keys in memory for high performance.

### 7.2 Anti-Fraud & COD Security Controls

1. **Cloudflare Turnstile:** Embedded on checkout form and admin login. The backend verifies the token with Cloudflare's API (`https://challenges.cloudflare.com/turnstile/v0/siteverify`) before processing.
2. **Rate Limiting (`@nestjs/throttler` on Fastify):**
   - Checkout: Max 3 orders per 15 minutes per IP and phone number.
   - Admin Login: Max 5 failed attempts per 15 minutes per IP.
   - Public API endpoints: Max 100 requests per minute.
3. **Blocklist Enforcement:** Checkout evaluates `customer_phone` and client IP against `blocked_entities`. Matches are rejected with a generic failure message.
4. **Duplicate Order Detection:** If an identical phone places an order for identical items within 10 minutes, the order is flagged as `Duplicate Suspicion` in admin notes.
5. **Fastify Helmet & CSP:**
   - Strict `Content-Security-Policy`: Scripts restricted to self, Cloudflare Turnstile, GA4/GTM.
   - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`.
6. **Zero Secrets in Client Code:** Only public keys (`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`) reside in frontend builds. The `SUPABASE_SERVICE_ROLE_KEY` and R2 credentials exist only inside `backend/api`.

---

## 8. Performance Budget & Caching Strategy

### 8.1 Performance Budget

- **Lighthouse Performance Score:** ≥ 95 on mobile (Moto G Power / 4G throttled simulation).
- **Core Web Vitals:**
  - Largest Contentful Paint (LCP): < 2.0s
  - Cumulative Layout Shift (CLS): < 0.05
  - Interaction to Next Paint (INP): < 150ms
- **Bundle Size Budget:**
  - First-load JS on homepage & product pages: < 80 KB gzipped.
  - Zero heavy third-party tracking scripts loaded synchronously.

### 8.2 Frontend Architectural Levers (Next.js 16)

- **100% React Server Components (RSC):** Product detail pages, category listings, and homepage render completely on the server. No client-side React hydration cost for static content.
- **Client Islands (`'use client'`):** Restricted to interactive leaf components:
  - Smooth scroll & restrained editorial motion (`lenis` + `gsap` / `@gsap/react` via `SmoothScrollProvider` — see `DESIGN.md` §5 and `ADR-002`; strictly no scroll-jacking or LCP hero opacity blocking)
  - Mini-cart drawer (`vaul` + `zustand`, with `data-lenis-prevent`)
  - Filter drawer & URL sync (`nuqs`, with `data-lenis-prevent`)
  - Image gallery modal (`shadcn Dialog` replacing heavy lightbox libraries)
  - Search trigger dialog
- **Font Optimization:** `next/font/google` for system-like fallback display (`display: swap`).

### 8.3 Caching & Revalidation Flow

- **Next.js Cache Tags:**
  - Tag `products`: Invalidated when any product is added/edited/deleted.
  - Tag `product-[slug]`: Invalidated on single product update.
  - Tag `site-settings`: Invalidated when admin updates store metadata, delivery charges, or banners.
- **Admin Revalidation Webhook:**
  When an admin modifies catalog data via `frontend/admin`, the NestJS API triggers:
  `POST https://yourperfume.com/api/revalidate?tag=[tag]&secret=[REVALIDATE_SECRET]`.
- **Media CDN:** Cloudflare R2 images served behind a custom domain with `Cache-Control: public, max-age=31536000, immutable`. Images are converted to WebP/AVIF in 3 sizes (150px thumbnail, 600px card, 1200px zoom) via Sharp in `backend/api`.

---

## 9. Phased Roadmap (MVP → v1.1)

| Phase                                       | Scope & Modules                                                                                                      | Deliverables                                                     |     Est. Timeline     |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | :-------------------: |
| **Phase 1: Foundation & Data**              | Monorepo scaffolding, Supabase Postgres schema, Drizzle ORM, Zod shared contracts, Dockerfiles                       | Monorepo builds cleanly; DB migrations run; test harnesses green |       1.5 Weeks       |
| **Phase 2: Core API & Media**               | NestJS Fastify core, Auth JWKS + MFA, Sharp R2 media upload, Product & Brand CRUD endpoints                          | Admin can authenticate with MFA and upload perfume photos        |       2.0 Weeks       |
| **Phase 3: Admin Management App**           | Admin UI (`frontend/admin`), TanStack Table for products/brands/notes, Tiptap description editor, order table        | Admin can manage catalog, view orders, and toggle blocklists     |       2.0 Weeks       |
| **Phase 4: Storefront Catalog**             | Next.js 16 RSC storefront (`frontend/web`), category & product pages, perfume note pyramid visualizer, search FTS    | Ultra-fast mobile browsing, 95+ Lighthouse score verified        |       2.0 Weeks       |
| **Phase 5: Cart, COD Checkout & Invoicing** | Zustand cart, Turnstile integration, atomic checkout transaction, order status transitions, print CSS invoice        | Complete end-to-end COD checkout and admin fulfillment cycle     |       1.5 Weeks       |
| **Phase 6: Hardening & Launch**             | Playwright E2E tests, GlitchTip error tracking (self-hosted), Dokploy VPS deployment via Docker Compose, DNS cutover | **MVP Production Launch**                                        |       1.0 Week        |
| **v1.1: Automation Upgrades**               | Bangladesh Courier API integration (Steadfast/Pathao), SMS OTP Gateway (Greenweb), Decant/Sample inventory           | Automated parcel booking, SMS notifications, decants             | Backlog (Post-Launch) |

---

## 10. Top Risks & Open Questions

### 10.1 Key Risks & Mitigation

| #   | Risk                                             | Impact                                                             | Concrete Architectural Mitigation                                                                                                                                              |
| --- | ------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | **High Return-to-Origin (RTO) in BD COD**        | Financial loss on courier fees when customers refuse deliveries    | Mandatory phone call verification gate: Order stays in `PENDING` until admin speaks to customer and manually advances to `CONFIRMED`. Blocklist engine flags repeat offenders. |
| 2   | **Flash Sale Concurrency Overbooking**           | Two customers buy the last bottle at the same millisecond          | Row-level locking (`SELECT ... FOR UPDATE`) in PostgreSQL inside atomic Drizzle transactions.                                                                                  |
| 3   | **Image Bloat / Mobile Performance Degradation** | Slow LCP on Bangladeshi 4G networks due to perfume bottle photos   | Sharp pipeline generates AVIF/WebP in 3 responsive sizes at upload time; `next/image` with strict sizes attribute and high compression.                                        |
| 4   | **Admin Credential Hijacking**                   | Malicious access to customer addresses, phone numbers, and pricing | TOTP MFA on by default for admin accounts (owner-approved per-admin opt-out, see ADR-005); JWT short expiration (1h) + refresh token rotation; immutable audit logs.           |

### 10.2 Resolved Architectural Decisions

1. **Tiered Delivery Zones (Resolved):**
   - 3 default tiers configured in `delivery_zones`: Inside Dhaka (80 BDT), Sub-Dhaka / Suburban Metro (Savar, Gazipur, Keraniganj at 120 BDT), and Outside Dhaka (150 BDT). The admin panel allows modifying these charges, names, and coverage notes dynamically.
2. **Dual Print Layout (Resolved):**
   - The print system provides a dual-layout switch: Standard A4 Invoice/Packing Slip for standard office printers, and an 80mm POS Thermal Receipt layout for compact receipt printers. Both use pure print CSS (`@media print`) without external PDF/binary library dependencies.
3. **Decants & Travel Sprays (Deferred to v1.1):**
   - MVP launches with standard bottle sizes (e.g. 30ml, 50ml, 100ml) as discrete SKUs. Dynamic decant volume deduction from master batch bottles is scheduled for v1.1.

---

## 11. Testing & Code Style Standards

### 11.1 Standard Commands

- **Dev:** `pnpm dev`
- **Build:** `pnpm turbo run build`
- **Lint:** `pnpm turbo run lint`
- **Test:** `pnpm turbo run test` (Vitest for web/admin/shared, Jest for API)
- **E2E:** `pnpm --filter web exec playwright test`

### 11.2 Boundaries & Conventions

- **Always:** Use Zod validation schemas at every API boundary; wrap stock changes in transactions; log status changes in `order_status_history`.
- **Ask First:** Database schema modifications, adding dependencies outside the approved stack, altering order state machine definitions.
- **Never:** Expose `SUPABASE_SERVICE_ROLE_KEY` to frontend applications; commit `.env` secrets; allow raw unparsed HTML rendering.
