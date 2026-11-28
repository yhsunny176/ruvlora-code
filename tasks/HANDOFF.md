# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Unslop pass on add-product tabs: removed subtitles/helper text, text-[11px] -> text-xs, shorter placeholders/empty states, Variants tab simplified (format cards show ml range, Main row placeholder with Set up link when no bottle size). Not yet visually checked in browser. Before: Variants redesign slice (a): saving with blank Bottle Size no longer silent (notice shown, incl. on load); clearing size of a persisted main variant is blocked. Remaining plan: (b) Variants tab layout, always-visible main row w/ jump-to-Information CTA, add-variant cards Tester/Decant/Other with ml chips, blank price default; (c) Media upload default option "All variants" (variantId null). Dev DB product 'Rayhaan Lion' has no variants (saved without size). Before: Product editor unsaved-changes prompt fix: `isDirty` is now derived (state vs saved baseline) and Tiptap only reports focused user edits. Root cause not confirmed in browser; if the tab-switch prompt still appears, ask which tab/flow. Before that: Main variant: Product Information tab now has Bottle Size/Stock/SKU; saving creates a locked "Main" Full Presentation variant (price from Pricing tab) via new `product_variants.is_main` column (migration `0007`, run `pnpm db:migrate` in `backend/api`). Variants tab lists it first, read-only; extra variants sit beside it. Before that: comma-separated fragrance notes, brands management.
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
