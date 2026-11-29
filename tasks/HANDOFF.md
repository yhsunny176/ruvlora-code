# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-11-29):**
  - **5.7.1a** public catalog API: `GET /catalog/products` (Zod query, filters, sorts), `/catalog/products/:slug` (drafts 404), `/catalog/brands/published`. No cost, SKU or raw stock exposed. Logic in `backend/api/src/modules/catalog/public-catalog.ts`.
  - **5.7.1b** web data layer: `frontend/web/src/lib/catalog-api.ts` (server fetchers, typed `CatalogResult` errors, never dummy data, tag `products` on every fetch, revalidate 60s) and `catalog-mappers.ts` (`CatalogListItem`, `CatalogProductDetail`, Tiptap to plain-text paragraphs, `/products/placeholder.svg` fallback). Verified live against the dev API.
- **Owner rule (2026-11-29):** every admin page that shows a table must match `ruvlora-design/admin-panel/all-products.jpg` (stat cards, search + Filter + segmented tabs + CSV/PDF/Excel, bordered table with status pills, floating bulk bar). Reuse the All Products components. First applies at 5.3a All Orders and the 5.7.3 Sales pages.
- **Open decision (owner):** the shop `category` filter (middle-eastern / designer / niche) has no DB column. Options are a schema change or dropping the filter. Needed for 5.7.1c.
- **Known issue (pre-existing):** hydration warning on admin `/products` (`useAdminSession`).
- **Active Workstreams:** `5.7` ACTIVE, then 5.3a–5.3d, then 5.7.3. SEO `4.7a–b` and Auth Phase 6 deferred.

## Next Task

1. **[ ] Next:** **Task 5.7.1c** — `/shop` on live data via `fetchCatalogProducts`. Map shop URL state to `PublicProductListQuery`: sort `price-asc` to `price_asc`; `best-selling` and `discount` have no API sort (decide whether to map or remove them); `notes` is multi-select in the UI but the API takes one `note`. Add the `/api/revalidate` route (POST, `tag` + `secret` = `REVALIDATE_SECRET`). Adapt `ShopProductCard` to `CatalogListItem`. Then a `-r` responsive pass.
2. Dev DB has one product (`rayhaan-lion`), still a draft. Publish it in admin to see the live shop.
3. Schema changes for `5.3d`, `5.7.3b/c/d` are APPROVED (2026-11-28).

- **Skills to Use:** `ruvlora-workflow`, `test-driven-development`, `frontend-ui-engineering`

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`.
- Web has no direct `zod` dependency; type parsers structurally or go through `@ruvlora/shared`.
- `pnpm add` rewrites `pnpm-lock.yaml`; run `pnpm exec prettier --write pnpm-lock.yaml` afterwards.
- Tailwind v4: never `[var(--...)]`; use `@theme` utilities. Tiptap needs `immediatelyRender: false`.
- R2 `CLOUDFLARE_R2_PUBLIC_DOMAIN` hostname-only in api `.env`; `NEXT_PUBLIC_MEDIA_URL` with `https://` in frontends. Dev image URLs are already absolute.
- API dev server on :4000 (watch). Rebuild `packages/shared` before it picks up schema changes.
- Playwright is not in the repo. For admin screenshots use `playwright-core` from a scratch dir (`channel: 'msedge'`, fake `ruvlora_admin_at` cookie, `page.route('**/api/v1/**')` mocks).
