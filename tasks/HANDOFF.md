# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-09):**
  - **5.6b Banners page** `/content/banners` (sidebar "Hero Slider" renamed "Banners", owner request; static route beats the `[page]` placeholder). Owner chose `@dnd-kit` (added to admin) and the All Products/Coupons look. Hero Slider / Promotion tabs with counts, table with drag handle (mouse + keyboard; optimistic, rolls back on error), thumbnail, link, schedule, status chip, active switch, edit/delete. Editor = house `Modal` (no side-sheet component exists) with desktop + mobile images via `MediaPickerModal` folder `banners` (portaled above the dialog; dialog locked while it is open so Esc closes only the picker). Code: `lib/admin-banners-client.ts`, `components/banners/{banners-table,banner-form-dialog}.tsx`; tests `admin-banners-client.spec.ts`, `banners-table.spec.tsx`. Browser checked live on dev DB as the test manager (1440 + 375): create, validation, keyboard + mouse reorder persisted, toggle, move to Promotion, delete; test banners removed. Picker copy still says "Product Thumbnail" (shared component). Login trick: real Turnstile blocks bots, so sign in via :4100 (test secret) and reuse its cookies on :3001.
  - **5.6a Banners API** (`backend/api/src/modules/banners/`, owner + manager): `GET/POST /admin/banners`, `PUT /admin/banners/:id`, `PATCH /:id/active`, `DELETE /:id`, `PUT /admin/banners/reorder` `{ displayLocation, ids }` (the full list for one location; rows locked `FOR UPDATE` in one transaction; a missing/extra id -> 400 "list changed"). New banners and location moves go to the end. List items carry `status` live/scheduled/expired/inactive. Shared Zod in `packages/shared/src/schemas/banner-admin.ts`: locations `hero | promotion`; link must be a `/path` or `https://`; end date after start. Existing `banners` table, no migration. Tests `test/banners.spec.ts`; live :4100 routes mapped, 401 unauthenticated (authed calls not run).
  - **Storefront hero reads banners** (owner: the three hero slides ARE the banners). Public `GET /banners?location=hero` (live = active + inside dates, in order; `altText` from the desktop image's media row). `frontend/web/src/lib/hero-banners.ts` `fetchHeroSlides()` (tag `banners`, 300 s): `null` (API down) -> `HeroBanner` keeps built-in `HERO_BANNER_SLIDES`; `[]` -> hero hidden; no button/link -> "Shop Now" -> `/shop`. Every banner change POSTs `/api/revalidate?tag=banners` (now allowed). **Dev DB seeded:** the 6 images in `frontend/web/public/banner/` uploaded via `/admin/media/upload` (folder `banners`, full res 1920x720 / 1792x2400, R2) + 3 hero banners. Verified on a fresh `next start` build: 3 slides from R2 at 1440 + 375; switching one off + revalidate -> 2 slides, back on -> 3.
  - **Before merging to `main`:** the prod DB has no banners, so the prod hero would disappear. Create the 3 banners in prod admin first (upload the 6 images on the Banners page). The local `next dev` on :3000 (running since 09:42) serves stale modules: restart it to see the change.
  - Earlier today: Save keeps published products live, Pricing/SEO tabs split, sidebar CMS items, FC-6..FC-12 fraud check (see git log, `tasks/todo-fraud-check.md`). Prod admin deploys from `main`; these are on `dev` only.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** Checkout's 403 shows the admin's block reason to the shopper — keep? Coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports exports the selected tab's orders.
- **Note:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg` (reuse All Products components). Many `[ ]` boxes in `tasks/todo.md` are stale; check code/git first. `frontend/web/public/logo/Ruvlora-Logo-2.png` is an untracked owner file, left alone.

## Next Task

1. **[ ] Next:** 5.6c Settings, 5.6d Redirects (`tasks/todo.md` 2800-2850).
2. **[ ] Owner:** Checkpoint C on Sales Report; fraud-check Checkpoint C (`/fraud-checker` thresholds re-label badges).
3. Later: 5.7.3c Carts, 5.7.3d Wishlist, 4.7a/b SEO before Phase 6. Owner: 5.3f notice check; real CSV upload + publish switch on dev DB; converter Checkpoint C; O-13.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; 5.6c: `/agent-skills:frontend-ui-engineering`, `/agent-skills:api-and-interface-design`, `/agent-skills:test-driven-development`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after. A long-running admin `next dev` can serve stale SSR modules; restart it.
- Tailwind v4: never `[var(--...)]`; sorts `min-[…]:` before `sm:`; use container queries inside a column. Tiptap needs `immediatelyRender: false`.
- Git Bash rewrites `/path` args for node; prefix with `MSYS_NO_PATHCONV=1`. Python `open(..., 'w')` writes CRLF; run prettier after scripted edits. commitlint rejects a sentence-case subject.
