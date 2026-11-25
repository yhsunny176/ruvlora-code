# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** **Task 4.1d** — Section 3 Hero Banner Carousel (`hero-banner.tsx`) with `Instrument Serif` Google Font (`layout.tsx`, `globals.css`), multi-slide copy (`/banner/banner-ruvlora.webp`, `/banner/banner-02.webp`), finger/mouse swipe, hover-only desktop arrows, and GSAP slide/copy transitions.
- **Progress:** Phases 1–3 complete (`backend/api` + `packages/shared`); Phase 4 Landing Page Sections 1–3 (`Task 4.1a`–`4.1d`) complete.

## Next Task (Landing Page — Desktop → Responsive Paired Plan)

1. **[x] Section 1 — Menu Header (`Task 4.1b` + `4.1c-r`):** Completed & responsive (`header.tsx`).
2. **[x] Section 2 — Menu Navigation Buttons (`Task 4.1c` + `4.1c-r`):** Completed with GSAP + mobile hamburger drawer (`menu-nav-bar.tsx`, `mobile-nav-drawer.tsx`).
3. **[ ] Section 3 — Banner / Hero (`Task 4.1d` [x] → NEXT: `Task 4.1d-r`, `tasks/todo.md` L510–L531):** Responsive verification & polish for `hero-banner.tsx`.
4. **[ ] Section 4 — Brand Logo Marquee (`Task 4.1e` L535–L559 → then `Task 4.1e-r` L563–L584):** `brand-logo-marquee.tsx`.

- **Files Touched in 4.1d:** `DESIGN.md`, `frontend/web/src/app/layout.tsx`, `frontend/web/src/app/globals.css`, `frontend/web/src/app/page.tsx`, `frontend/web/src/components/home/hero-banner.tsx`, `frontend/web/test/hero-banner.spec.tsx`, `frontend/web/public/banner/*`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Every desktop section task is followed immediately by a `-r` responsive conversion task (`320px`, `768px`, `1024px`, `1440px`). Use installed `.agents/skills/gsap-*` for suitable GSAP motion; NEVER hide LCP hero images at `opacity: 0`.
- **Prerequisite for 4.1e:** Owner to provide design screenshot in `ruvlora-design/` for Section 4 (Brand Logo Marquee).
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`, `gsap-performance`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (matches `engines` `>=26.0.0` / `>=12.21.0`).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task to confirm zero uncommitted files and `dev` synced with `origin/dev`.
