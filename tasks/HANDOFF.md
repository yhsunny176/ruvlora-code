# Session Handoff — Ruvlora

- **Branch:** `dev` (synced with `main`)
- **Last Completed:** Tasks 4.1a & 4.1b — Established Storefront UI design system in `DESIGN.md` from `ruvlora-design/menu.jpg`, scaffolded `frontend/web` (`@ruvlora/web`, Next.js 16 App Router, Tailwind CSS 4, `Plus Jakarta Sans`), and built `StorefrontHeader` & `StorefrontFooter` with Vitest verification.
- **Progress:** Phases 1–3 complete (`backend/api` + `packages/shared`); Phase 4 Tasks 4.1a & 4.1b complete.

## Next Task

- **Task 4.2a:** Build RSC Fragrance Note Pyramid & Image Gallery components (`tasks/todo.md` L421–L441)
- **Prerequisite:** Owner to provide Storefront design screenshots for the next section/page (or confirm visual reference) per `ruvlora-workflow`.
- **Files Likely Touched:** `frontend/web/src/components/product/note-pyramid.tsx`, `frontend/web/src/components/product/image-gallery.tsx`
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`

## Resolved Decisions & Brand Assets

- Official logo placed at `assets/logo/ruvlora-logo-primary.svg`, `frontend/web/public/logo/ruvlora-logo-primary.svg`, and `frontend/admin/public/logo/ruvlora-logo-primary.svg` (`#26150E`).
- Storefront Header built to exact pixel measurements from `ruvlora-design/menu.jpg` (`1440×91` @ 1x, `#FDFDFD` canvas, `#EEEDE9` bottom hairline, `384×42` search box with `#A1A09C` border and `Try Searching “liquid brun”`, `3 Items` + folded-top shopping bag, wishlist heart, user profile icon).
- Build order: **Customer Storefront (`frontend/web`) first** (Phase 4) → **Admin Panel (`frontend/admin`) second** (Phase 5).

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `23.5.0` (warnings about `>=26.0.0` are expected).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
