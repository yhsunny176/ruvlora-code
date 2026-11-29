# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** **Task 5.7.1a** public catalog read endpoints (2026-11-29).
  - `GET /catalog/products`: Zod-validated (`PublicProductListQuerySchema`), filters for brand/note slug, gender, concentration, scentFamily, min/max price (on the lowest active variant price), `bestSeller`/`newArrival`/`featured` flags. Sorts are `popular` (units sold, then featured, then sort order), `newest`, `price_asc`, `price_desc`. Max 50 per page.
  - `GET /catalog/products/:slug`: active products only (draft returns 404). Includes variants, images, note pyramid, active FAQs and up to 8 active related products.
  - No cost, SKU or raw stock in public payloads, only `stockState` (same rule as admin). Mapping lives in `backend/api/src/modules/catalog/public-catalog.ts`.
  - `GET /catalog/brands/published`: active brands with ≥1 published product plus `productCount`. Plain `/catalog/brands` is unchanged because the admin brand picker uses it.
  - Verified against the dev DB: `rayhaan-lion` was briefly set active, payloads parsed with the shared schemas, then set back to draft.
- **Open decision (owner):** the web shop `category` filter (middle-eastern / designer / niche) has no DB column. It needs a schema change on brands or products, or the filter gets dropped. Decide before 5.7.1c.
- **Known issue (pre-existing):** hydration warning on admin `/products` (`useAdminSession` role differs server vs client).
- **Active Workstreams:** Storefront go-live `5.7` ACTIVE. After it: 5.3a–5.3d, then 5.7.3. SEO `4.7a–b` and Auth Phase 6 deferred.

## Next Task

1. **[ ] Next:** **Task 5.7.1b** — web catalog data layer (`frontend/web/src/lib/catalog-api.ts`, mappers, Vitest). Use the `Public*` schemas and types from `@ruvlora/shared`. Image `url` values are already absolute R2 URLs in the dev data.
2. Dev DB has only one product, and it is a draft. Publish one in admin to see the live shop.
3. Schema changes for `5.3d`, `5.7.3b/c/d` are APPROVED (2026-11-28).

- **Skills to Use:** `ruvlora-workflow`, `test-driven-development`, `frontend-ui-engineering`

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`.
- `pnpm add` rewrites `pnpm-lock.yaml`; run `pnpm exec prettier --write pnpm-lock.yaml` afterwards.
- Tailwind v4: never `[var(--...)]`; use `@theme` utilities. Tiptap needs `immediatelyRender: false`.
- R2 `CLOUDFLARE_R2_PUBLIC_DOMAIN` hostname-only in api `.env`; `NEXT_PUBLIC_MEDIA_URL` with `https://` in frontends.
- API dev server on :4000 (watch mode). Rebuild `packages/shared` before it picks up schema changes.
- Playwright is not in the repo. For admin screenshots use `playwright-core` from a scratch dir (`channel: 'msedge'`, fake `ruvlora_admin_at` cookie, `page.route('**/api/v1/**')` mocks).
