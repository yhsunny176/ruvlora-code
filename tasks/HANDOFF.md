# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Fragrance Notes Management (`GET/PATCH/DELETE /catalog/notes`, 409 when in use; `/catalog/notes` grouped UI with inline edit, usage counts, staff read-only; Task 5.2.0d done). Before that: Brands Management & Live Homepage Marquee (`GET /catalog/brands/admin`, `PATCH`/`DELETE /catalog/brands/:id`, safe SVG logo upload in `MediaService`, `/catalog/brands` CRUD UI + `BrandFormModal` with R2 upload/gallery picker & dark marquee preview, and `fetchMarqueeBrands()` wired into `frontend/web` homepage marquee).
- **Active Workstreams:**
  - **Admin Panel (`frontend/admin` — ACTIVE):** Next up is **Phase 5.3 (Order Operations & COD Call Queue)** (`tasks/todo.md` lines 1950–2156).
  - **Storefront UI (`frontend/web`):** Major pages complete; `Task 4.7a`–`4.7b` (SEO/Sitemap) deferred until after Admin Product Management.
  - **Auth (`tasks/plan-auth.md`):** Phases 1–5b complete; Phase 6 (`Task A6`: Bangladesh SMS OTP) deferred.

## Next Task

1. **[ ] Next:** **Phase 5.3 (Order Operations & COD Call Queue)**, `tasks/todo.md` lines 1950–2156.

- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Tailwind CSS v4 rule (`GEMINI.md`): never use `[var(--...)]` bracket syntax for design tokens; use `@theme` / `@theme inline` utilities.
- Tiptap `useEditor` must pass `immediatelyRender: false` for Next.js 16 SSR compatibility.
- Cloudflare R2 (`ruvlora-media-dev`) verified live; keep `CLOUDFLARE_R2_PUBLIC_DOMAIN` hostname-only in `backend/api/.env` and `NEXT_PUBLIC_MEDIA_URL` with `https://` in `frontend/admin/.env` & `frontend/web/.env`.
