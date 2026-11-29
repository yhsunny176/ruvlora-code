# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-11-29):** 5.7.1a public catalog API, 5.7.1b web data layer (`frontend/web/src/lib/catalog-api.ts`, `catalog-mappers.ts`), and the pre-5.7.1c follow-ups:
  - **Category on brands** (owner choice): `brands.category` (`middle-eastern` | `designer` | `niche`), migration `0008` applied to dev. Set in the admin brand form; the brands table shows it. API filter `category`. Existing brands are still **Not set**, so the owner must set them in admin.
  - **Sorts:** API `best_selling` (units sold) and `discount` (cheapest variant % off), alongside popular/newest/price.
  - **Notes:** API `notes=oud,woody` (or repeated) matches a note slug or family (any match).
  - **Shop filters in the API:** multi `brand` / `concentration`, plus `size`, `price` brackets, `sale` and `season`; Men / Women include unisex. Verified live, 18 cases.
  - **Revalidation:** web `POST /api/revalidate?tag=…` with header `x-revalidate-secret` (allowed tags `products`, `brands`, `product:<slug>`; expires immediately). The API sends the header, and brand changes also refresh `products`. Local `backend/api/.env` now has `REVALIDATE_SECRET` (copied from web `.env`). **Restart the API dev server** to load it.
- **Owner rule:** every admin page with a table must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components. The existing Brands page predates this rule (candidate for a restyle).
- **Known data issue:** product-editor notes all get category `Aromatic` (`DEFAULT_NOTE_CATEGORY`), and on `rayhaan-lion` the heart notes duplicate the base notes. Family filters (Woody, Spicy) match little until fixed. Needs its own task.
- **Known issue (pre-existing):** hydration warning on admin `/products` (`useAdminSession`).

## Next Task

1. **[ ] Next:** **Task 5.7.1c** — `/shop` on live data via `fetchCatalogProducts`. Every shop filter now has an API equivalent: `brand[]`, `concentration[]`, `size[]`, `price` (bracket ids `min-max` to `{min,max}`), `sale`, `season` (`winter` is accepted), `notes[]` (lowercase family names), `category`, `gender`, `search` (from `q`). Map sorts: `price-asc` to `price_asc`, `price-desc` to `price_desc`, `best-selling` to `best_selling`, `discount`, `newest`, `popular`. Replace the hard-coded `SHOP_BRANDS` with `fetchPublishedBrands`. Adapt `ShopProductCard` to `CatalogListItem`, then a `-r` responsive pass.
2. Dev DB has one product (`rayhaan-lion`, draft) and brand `rayhaan` (category not set).

- **Skills to Use:** `ruvlora-workflow`, `test-driven-development`, `frontend-ui-engineering`

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`.
- Web has no direct `zod` dependency; type parsers structurally or go through `@ruvlora/shared`.
- Next 16 `revalidateTag(tag, profile)` needs a profile; we use `{ expire: 0 }`.
- `pnpm add` rewrites `pnpm-lock.yaml`; run `pnpm exec prettier --write pnpm-lock.yaml` afterwards. Prettier on a whole folder can flip CRLF; fix with `git add --renormalize`.
- Tailwind v4: never `[var(--...)]`; use `@theme` utilities. Tiptap needs `immediatelyRender: false`.
- R2: `CLOUDFLARE_R2_PUBLIC_DOMAIN` hostname-only in api `.env`; `NEXT_PUBLIC_MEDIA_URL` with `https://` in frontends.
- API dev server on :4000 (watch); web on :3000. Rebuild `packages/shared` before the API picks up schema changes.
- Playwright is not in the repo. For admin screenshots use `playwright-core` from a scratch dir (`channel: 'msedge'`, fake `ruvlora_admin_at` cookie, `page.route('**/api/v1/**')` mocks).
