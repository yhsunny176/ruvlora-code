# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Updated primary Ruvlora SVG logo (`assets/logo/ruvlora-logo-primary.svg`, `frontend/web/public/logo/ruvlora-logo-primary.svg`, `frontend/admin/public/logo/ruvlora-logo-primary.svg`) following Tasks 4.1a & 4.1b (**Landing Page Section 1: Menu Header** `StorefrontHeader` matching `ruvlora-design/menu.jpg` + base `StorefrontFooter`).
- **Progress:** Phases 1–3 complete (`backend/api` + `packages/shared`); Phase 4 Landing Page Section 1 (`Task 4.1a` & `4.1b`) complete.

## Next Task (Landing Page — First 4 Sections Plan)

1. **[x] Section 1 — Menu Header (`Task 4.1b`):** Completed (`frontend/web/src/components/layout/header.tsx`).
2. **[ ] Section 2 — Menu Navigation Buttons (`Task 4.1c`, NEXT):** `tasks/todo.md` L425–L452 (`frontend/web/src/components/layout/menu-nav-bar.tsx`).
3. **[ ] Section 3 — Banner / Hero Section (`Task 4.1d`):** `tasks/todo.md` L456–L482 (`frontend/web/src/components/home/hero-banner.tsx`).
4. **[ ] Section 4 — Brand Logo Marquee Section (`Task 4.1e`):** `tasks/todo.md` L486–L513 (`frontend/web/src/components/home/brand-logo-marquee.tsx`).

- **Prerequisite:** Owner to provide design screenshots (or visual spec) in `ruvlora-design/` for Section 2 (Menu Navigation Buttons), Section 3 (Banner/Hero), and Section 4 (Brand Logo Marquee) per `ruvlora-workflow`.
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `23.5.0` (warnings about `>=26.0.0` are expected).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
