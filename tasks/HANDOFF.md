# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Admin Sidebar Shell (`Task 5.1a–5.1b`) + Product Information Screen-1 (`Task 5.2.1a–5.2.1b`) with full PostgreSQL schema migration (`0002_special_sway.sql`), `packages/shared` contracts, NestJS `/admin/products` CRUD API, `/products` listing, `/products/new`, `/products/[id]/information`, and 6-tab `ProductEditorShell`.
- **Active Workstreams:**
  - **Admin Panel (`frontend/admin` — ACTIVE):** Next up is **Phase 5.2.2 (`Task 5.2.2a`: Pricing & SEO Screen-2 `/products/[id]/pricing-seo`)**, followed by Add Variants (`5.2.3`), Media (`5.2.4`), FAQ (`5.2.5`), and Related Products (`5.2.6`).
  - **Storefront UI (`frontend/web`):** Major pages complete; `Task 4.7a`–`4.7b` (SEO/Sitemap) deferred until after Admin Product Management.
  - **Auth (`tasks/plan-auth.md`):** Phases 1–5b complete; Phase 6 (`Task A6`: Bangladesh SMS OTP) deferred.

## Next Task

1. **[ ] Next (`Task 5.2.2a` in `tasks/todo.md`, lines 1692–1720):** Implement **Page 2 — Pricing & SEO** (`/products/[id]/pricing-seo`) matching `ruvlora-design/admin-panel/product-information/screen-2.jpg` with BDT base pricing/discount rules, On-Page SEO fields, character counters, SERP preview, and full DB persistence.

- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Tailwind CSS v4 rule (`GEMINI.md`): never use `[var(--...)]` bracket syntax for design tokens; use `@theme` / `@theme inline` utilities.
- Tiptap `useEditor` must pass `immediatelyRender: false` for Next.js 16 SSR compatibility.
