# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Separate Product Thumbnail vs Product Details Images (`media_assets.asset_role` + `0006_illegal_metal_master.sql` migration, `assetRole` upload/filter/update API, `/media` role-aware uploader & `Product Thumbnails` / `Product Details` filter tabs, and role-aware `MediaPickerModal` + `TabMedia`).
- **Active Workstreams:**
  - **Admin Panel (`frontend/admin` — ACTIVE):** Next up is **`Task 5.2.0d`** (Brands `/catalog/brands` & Fragrance Notes `/catalog/notes` management pages) or **Phase 5.3 (Order Operations & COD Call Queue)** (`tasks/todo.md` lines 1950–2156).
  - **Storefront UI (`frontend/web`):** Major pages complete; `Task 4.7a`–`4.7b` (SEO/Sitemap) deferred until after Admin Product Management.
  - **Auth (`tasks/plan-auth.md`):** Phases 1–5b complete; Phase 6 (`Task A6`: Bangladesh SMS OTP) deferred.

## Next Task

1. **[ ] Next (`Task 5.2.0d` in `tasks/todo.md`, lines 1598–1620):** Build `/catalog/brands` and `/catalog/notes` management pages, then move into **Phase 5.3 (Order Operations & Call Queue)**.

- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Tailwind CSS v4 rule (`GEMINI.md`): never use `[var(--...)]` bracket syntax for design tokens; use `@theme` / `@theme inline` utilities.
- Tiptap `useEditor` must pass `immediatelyRender: false` for Next.js 16 SSR compatibility.
- Cloudflare R2 (`ruvlora-media-dev`) verified live with PUT/GET/DELETE; keep `CLOUDFLARE_R2_PUBLIC_DOMAIN` hostname-only in `backend/api/.env` and `NEXT_PUBLIC_MEDIA_URL` with `https://` in `frontend/admin/.env`.
