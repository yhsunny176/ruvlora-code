# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** **Task 4.1d-r** — Responsive Conversion & WCAG Polish for Section 3 Hero Banner Carousel (`hero-banner.tsx`, `hero-banner.spec.tsx`, `DESIGN.md`), completing Section 3 (`4.1d` + `4.1d-r`).
- **Progress:** Phases 1–3 complete (`backend/api` + `packages/shared`); Phase 4 Landing Page Sections 1–3 (`Task 4.1a`–`4.1d-r`) complete & responsive.

## Next Task (Landing Page — Desktop → Responsive Paired Plan)

1. **[x] Section 1 — Menu Header (`Task 4.1b` + `4.1c-r`):** Completed & responsive (`header.tsx`).
2. **[x] Section 2 — Menu Navigation Buttons (`Task 4.1c` + `4.1c-r`):** Completed with GSAP + mobile hamburger drawer (`menu-nav-bar.tsx`, `mobile-nav-drawer.tsx`).
3. **[x] Section 3 — Banner / Hero (`Task 4.1d` + `4.1d-r`):** Completed & responsive (`hero-banner.tsx`, `hero-banner.spec.tsx`).
4. **[ ] Section 4 — Brand Logo Marquee (NEXT: `Task 4.1e`, `tasks/todo.md` L535–L559 → then `Task 4.1e-r` L563–L584):** `brand-logo-marquee.tsx`.

- **Files Touched in 4.1d-r:** `DESIGN.md`, `frontend/web/src/components/home/hero-banner.tsx`, `frontend/web/test/hero-banner.spec.tsx`, `tasks/todo.md`, `tasks/HANDOFF.md`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Every desktop section task is followed immediately by a `-r` responsive conversion task (`320px`, `768px`, `1024px`, `1440px`). Use installed `.agents/skills/gsap-*` for suitable GSAP motion; NEVER hide LCP hero images at `opacity: 0`.
- **Prerequisite for 4.1e:** Owner to provide design screenshot in `ruvlora-design/` for Section 4 (Brand Logo Marquee).
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`, `gsap-performance`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (matches `engines` `>=26.0.0` / `>=12.21.0`).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task to confirm zero uncommitted files and `dev` synced with `origin/dev`.
