# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Admin **All Products** page redesigned to `ruvlora-design/admin-panel/all-products.jpg` (shoe reference adapted to fragrance). Stats cards (Total / In / Low / Out of stock, "N added this month"; cards double as stock filters), search + Filter panel (brand, concentration, gender), All/Drafts/Published tabs (no "Unpublished": `isActive` only, by decision), CSV/PDF/Excel export of all matching rows, table with checkbox selection, main-variant SKU, P./S. price, discount, stock chip + units, pagination, and a floating bulk bar (Export, Publish, Unpublish, Delete).
  - **API:** `GET /admin/products` now Zod-validated (`AdminProductListQuerySchema`) with `stockState` filter; stock state is **derived from active variants** (`total=0` → out, any variant `stock <= low_stock_threshold` → low), not the `products.stock_status` column. New `GET /admin/products/stats` and `PATCH /admin/products/bulk-status` (owner/manager). Bulk publish re-runs `ProductWorkspacePublishSchema` per product via `product-publish-readiness.ts` and returns `skipped` with reasons.
  - **Deps:** `exceljs`, `jspdf`, `jspdf-autotable` in `frontend/admin` (approved), loaded via dynamic import in `lib/product-export.ts`. PDF prints "Tk." because jsPDF fonts lack ৳.
  - Visually checked in Edge at 1440 and 375 with mocked API; all three exports download.
- **Known issue (pre-existing):** hydration warning on `/products`: `useAdminSession` role differs server vs client, so `!isReadOnly` blocks (Add Product link) mismatch. Same as before this change; fix belongs in the session hook.
- **Active Workstreams:**
  - **Admin Panel (`frontend/admin` — ACTIVE):** Next up is **Phase 5.3 (Order Operations & COD Call Queue)** (`tasks/todo.md` lines 1950–2156). New mutations use `toast` from `sonner`.
  - **Storefront UI (`frontend/web`):** Major pages complete; `Task 4.7a`–`4.7b` (SEO/Sitemap) deferred until after Admin Product Management.
  - **Auth (`tasks/plan-auth.md`):** Phases 1–5b complete; Phase 6 (`Task A6`: Bangladesh SMS OTP) deferred.

## Next Task

1. **[ ] Next:** **Phase 5.3 (Order Operations & COD Call Queue)**, `tasks/todo.md` lines 1950–2156.

- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- `pnpm add` rewrites `pnpm-lock.yaml` in pnpm's own style; run `pnpm exec prettier --write pnpm-lock.yaml` afterwards to keep the diff small.
- Tailwind CSS v4 rule (`GEMINI.md`): never use `[var(--...)]` bracket syntax for design tokens; use `@theme` / `@theme inline` utilities.
- Tiptap `useEditor` must pass `immediatelyRender: false` for Next.js 16 SSR compatibility.
- Cloudflare R2 (`ruvlora-media-dev`) verified live; keep `CLOUDFLARE_R2_PUBLIC_DOMAIN` hostname-only in `backend/api/.env` and `NEXT_PUBLIC_MEDIA_URL` with `https://` in `frontend/admin/.env` & `frontend/web/.env`.
- Playwright is not installed in the repo. For admin screenshots, use `playwright-core` from a scratch dir with `channel: 'msedge'`, a fake `ruvlora_admin_at` cookie (dev guard only decodes it) and `page.route('**/api/v1/**')` mocks.
