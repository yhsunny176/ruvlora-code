# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Full 6-Tab Editable Product Workspace (`Tasks 5.2.1–5.2.6` UI + unified `/admin/products/workspace` draft/publish API + `0003_dusty_richard_fisk.sql` migration) matching `screen-1.jpg`–`screen-6.jpg`: all 6 tabs unlocked & editable anytime, Save Draft works from any tab, and final `Save & Publish` blocks incomplete products with grouped tab warnings.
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
