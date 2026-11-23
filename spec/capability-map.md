# Capability Map: Multi-Brand Perfume E-Commerce (Bangladesh Market)

| Module ID | Responsibility | Depends On | Consumers / Surface |
|---|---|---|---|
| `shared-contracts` | Zod schemas, TypeScript DTOs, entity types, validation rules | — | `apps/web`, `apps/admin`, `apps/api` |
| `database-core` | Supabase Postgres schema, Drizzle ORM models, RLS policies, migrations | — | `apps/api`, Supabase CLI |
| `media-storage` | Sharp image processing (WebP/AVIF 3-tier sizes), Cloudflare R2 via aws4fetch | `shared-contracts` | `apps/api`, Cloudflare CDN |
| `auth-rbac` | Supabase Auth, TOTP MFA for admins, Fastify JWT/JWKS guards, RBAC | `database-core`, `shared-contracts` | `apps/admin`, `apps/api` |
| `catalog-engine` | Brands, concentrations, notes pyramid (top/heart/base), variants (ml), FTS | `database-core`, `shared-contracts`, `media-storage` | `apps/web`, `apps/admin`, `apps/api` |
| `inventory-system`| Atomic stock reservations, adjustment logs, low-stock alerts | `database-core`, `catalog-engine` | `apps/api`, `apps/admin` |
| `order-cod-pipeline`| COD checkout, Turnstile, anti-fraud checks, atomic order transaction | `inventory-system`, `auth-rbac`, `shared-contracts` | `apps/web`, `apps/api`, `apps/admin` |
| `marketing-cms` | Banners, homepage sections, Tiptap CMS pages, coupons, reviews | `catalog-engine`, `database-core` | `apps/web`, `apps/admin` |
| `settings-seo` | Site settings (DB-driven), 301 redirects, JSON-LD, dynamic sitemap/robots | `database-core`, `shared-contracts` | `apps/web`, `apps/admin` |
| `admin-dashboard` | TanStack Table/Query, Recharts, print-optimized invoice, order management | All above modules | `apps/admin` |
| `storefront-web` | Next.js 16 RSC, Zustand cart, nuqs filters, mobile drawer, Lighthouse 95 | All above modules | `apps/web` (End Users) |
| `devops-dokploy` | Multi-stage Dockerfiles, docker-compose, Dokploy deployment guide | All applications | Production VPS |

Build order: `shared-contracts` → `database-core` → `media-storage` → `auth-rbac` → `catalog-engine` → `inventory-system` → `order-cod-pipeline` → `marketing-cms` → `settings-seo` → `admin-dashboard` → `storefront-web` → `devops-dokploy`
