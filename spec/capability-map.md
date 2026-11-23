# Capability Map: Multi-Brand Perfume E-Commerce (Bangladesh Market)

| Module ID            | Responsibility                                                               | Depends On                                           | Consumers / Surface                                |
| -------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| `shared-contracts`   | Zod schemas, TypeScript DTOs, entity types, validation rules                 | —                                                    | `frontend/web`, `frontend/admin`, `backend/api`    |
| `database-core`      | Supabase Postgres schema, Drizzle ORM models, RLS policies, migrations       | —                                                    | `backend/api`, Supabase CLI                        |
| `media-storage`      | Sharp image processing (WebP/AVIF 3-tier sizes), Cloudflare R2 via aws4fetch | `shared-contracts`                                   | `backend/api`, Cloudflare CDN                      |
| `auth-rbac`          | Supabase Auth, TOTP MFA for admins, Fastify JWT/JWKS guards, RBAC            | `database-core`, `shared-contracts`                  | `frontend/admin`, `backend/api`                    |
| `catalog-engine`     | Brands, concentrations, notes pyramid (top/heart/base), variants (ml), FTS   | `database-core`, `shared-contracts`, `media-storage` | `frontend/web`, `frontend/admin`, `backend/api`    |
| `inventory-system`   | Atomic stock reservations, adjustment logs, low-stock alerts                 | `database-core`, `catalog-engine`                    | `backend/api`, `frontend/admin`                    |
| `order-cod-pipeline` | COD checkout, Turnstile, anti-fraud checks, atomic order transaction         | `inventory-system`, `auth-rbac`, `shared-contracts`  | `frontend/web`, `backend/api`, `frontend/admin`    |
| `marketing-cms`      | Banners (v1.0); homepage sections, Tiptap CMS pages, coupons, reviews (v1.1) | `catalog-engine`, `database-core`                    | `frontend/web`, `frontend/admin`                   |
| `settings-seo`       | Site settings (DB-driven), 301 redirects, JSON-LD, dynamic sitemap/robots    | `database-core`, `shared-contracts`                  | `frontend/web`, `frontend/admin`                   |
| `storefront-web`     | Next.js 16 RSC, Zustand cart, nuqs filters, mobile drawer, Lighthouse 95     | All core modules                                     | `frontend/web` (End Users — **Built First**)       |
| `admin-dashboard`    | TanStack Table/Query, Recharts, print-optimized invoice, order management    | All core modules                                     | `frontend/admin` (Internal Ops — **Built Second**) |
| `devops-dokploy`     | Multi-stage Dockerfiles, docker-compose, Dokploy deployment guide            | All applications                                     | Production VPS                                     |

Build order: `shared-contracts` → `database-core` → `media-storage` → `auth-rbac` → `catalog-engine` → `inventory-system` → `order-cod-pipeline` → `settings-seo` → `storefront-web` → `admin-dashboard` → `devops-dokploy`
