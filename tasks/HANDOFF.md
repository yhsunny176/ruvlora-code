# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-11-29):** **5.7.1d PDP on live data.** `/product/[slug]` now loads `fetchCatalogProduct` (React `cache`, shared with metadata incl. SEO fields); `not_found` -> 404, other API errors throw to `error.tsx`. `lib/product-detail-view.ts` adapts `CatalogProductDetail` to the existing `ProductDetail` shape: no SKU (hidden), stock count = 10 when available / 0 when sold out (API gives only a state), empty labels hidden. **Reviews block hidden** (no reviews API yet); accordion goes full width. Similar shelf = API `related`. Product FAQs from the API are not rendered yet (store FAQ only). Checkout `?buyNow` still resolves via dummy `getProductDetailBySlug`; needs moving to live data. Guest 401s on `/auth/me` + `/auth/refresh` are the normal session probe, not a PDP bug.
- **Earlier today:** **Landing page on live data.** `lib/home-catalog.ts` fetches 8 live products each for Best Selling (`sort=best_selling`), Winter (`season=Winter`), Men (`gender=male`) and Women (`gender=female`); `page.tsx` hides a section with no products (no dummy fallback). Men/Women tabs come from `scentFamily` (mapping in `home-catalog.ts`); tabs with no products are hidden, and the tab bar too when only one family is present. `ProductCard` disables Add to Cart as **Out of Stock** when `inStock === false`. With 2 live products the Best Selling 3D carousel looks sparse/off-centre; it fills out as products are added.
- **Before that:** **5.7.1c** `/shop` on live data (server page + nuqs loader, `lib/shop-query.ts` mapping, loading/error/empty/no-results/out-of-stock states, API brand list). Earlier today: 5.7.1a public API, 5.7.1b web data layer, and these pre-5.7.1c follow-ups:
  - **Category on brands** (owner choice): `brands.category` (`middle-eastern` | `designer` | `niche`), migration `0008` applied to dev. Set in the admin brand form; the brands table shows it. API filter `category`. Existing brands are still **Not set**, so the owner must set them in admin.
  - **Sorts:** API `best_selling` (units sold) and `discount` (cheapest variant % off), alongside popular/newest/price.
  - **Notes:** API `notes=oud,woody` (or repeated) matches a note slug or family (any match).
  - **Shop filters in the API:** multi `brand` / `concentration`, plus `size`, `price` brackets, `sale` and `season`; Men / Women include unisex. Verified live, 18 cases.
  - **Revalidation:** web `POST /api/revalidate?tag=…` with header `x-revalidate-secret` (allowed tags `products`, `brands`, `product:<slug>`; expires immediately). The API sends the header, and brand changes also refresh `products`. Local `backend/api/.env` now has `REVALIDATE_SECRET` (copied from web `.env`). **Restart the API dev server** to load it.
- **Vercel staging for the API (2026-11-29):** the API deploys to Vercel as `ruvlora-api` (third matrix entry in `deploy.yml`, verified with `verify-deployment.mjs --app=api` via `/health`). DB pool from `DB_POOL_MAX` (default 20; 3 on Vercel); use the Supabase transaction pooler (port 6543) on Vercel. Owner setup steps are in `docs/vercel-cicd-runbook.md` section 7. The `api` deploy job fails until the `VERCEL_API_PROJECT_ID` secret exists.
- **API Vercel crash fixed (2026-11-29):** Vercel's launcher can't `require()` ESM, so NestJS 12 crashed the function (`ERR_REQUIRE_ESM`, 500) even on nodejs26.x. `build:vercel` now bundles the entry to `dist-vercel/` with tsup and fails the build if require(esm) is still needed (`tsup.vercel.config.ts`, runbook section 7). **Env split (2026-11-29):** `ruvlora-api` has 19 Production-only and 19 Preview-only vars; Preview uses the dev values (dev DB via pooler 6543). The Preview set had gone missing (previews hit `127.0.0.1:5432`, `/health` 503) and was recreated from `backend/api/.env` via the CLI; both `/health` report the database up. `SUPABASE_SERVICE_ROLE_KEY` is set in neither (empty locally).
- **Gitleaks gate (2026-11-29):** CI flagged placeholder values in the deleted `backend/api/.env.vercel.example` (history commit `b74b490`). Allowlisted by exact fingerprint in root `.gitleaksignore` (rule assumed `generic-api-key`; if CI still fails, copy the `Fingerprint:` lines from the log). `security-scan` job now has `pull-requests: write` so the action can comment on PRs; `deploy.yml` grants the same on its `ci-gate` call (a called workflow cannot exceed the caller).
- **Owner rule:** every admin page with a table must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components. The existing Brands page predates this rule (candidate for a restyle).
- **Known data issue:** product-editor notes all get category `Aromatic` (`DEFAULT_NOTE_CATEGORY`), and on `rayhaan-lion` the heart notes duplicate the base notes. Family filters (Woody, Spicy) match little until fixed. Needs its own task.
- **Known issue (pre-existing):** hydration warning on admin `/products` (`useAdminSession`).

## Next Task

1. **[ ] Next:** **Task 5.7.1c-r** — responsive pass for live `/shop` at 320/640/768/1024/1280/1440 (error, empty, no-results and out-of-stock states too). Then move checkout `?buyNow` off dummy data, render API product FAQs on the PDP, and PDP responsive check. Browser checks: `playwright-core` is installed in the session scratch `pw/` folder; reinstall if the scratch dir was cleared.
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
