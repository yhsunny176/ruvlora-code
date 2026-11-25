# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** **Task 4.1c** — Built Landing Page Section 2 Menu Navigation Bar (`frontend/web/src/components/layout/menu-nav-bar.tsx`) matching `ruvlora-design/navbar.jpg`, documented §4.2 & tokens in `DESIGN.md`, integrated into `frontend/web/src/app/page.tsx`, and added Vitest suite (`frontend/web/test/menu-nav-bar.spec.tsx`).
- **Progress:** Phases 1–3 complete (`backend/api` + `packages/shared`); Phase 4 Landing Page Sections 1–2 (`Task 4.1a`, `4.1b`, `4.1c`) + GSAP/Lenis foundation complete.

## Next Task (Landing Page — First 4 Sections Plan)

1. **[x] Section 1 — Menu Header (`Task 4.1b`):** Completed (`frontend/web/src/components/layout/header.tsx`).
2. **[x] Section 2 — Menu Navigation Buttons (`Task 4.1c`):** Completed (`frontend/web/src/components/layout/menu-nav-bar.tsx`).
3. **[ ] Section 3 — Banner / Hero Section (`Task 4.1d`, NEXT):** `tasks/todo.md` L452–L476 (`frontend/web/src/components/home/hero-banner.tsx`).
4. **[ ] Section 4 — Brand Logo Marquee Section (`Task 4.1e`):** `tasks/todo.md` L479–L503 (`frontend/web/src/components/home/brand-logo-marquee.tsx`).

- **Files Likely Touched Next:** `DESIGN.md`, `frontend/web/src/components/home/hero-banner.tsx`, `frontend/web/src/app/page.tsx`, `frontend/web/test/hero-banner.spec.tsx`.
- **Motion Context (`ADR-002` & `DESIGN.md` §5):** Lenis runs globally via `SmoothScrollProvider` synced with `gsap.ticker`. Every new storefront section MUST use a suitable, restrained GSAP animation built via the installed `.agents/skills/gsap-*` skills (`y: 16 → 0`, `0.6s`, `power2.out`, `once: true`); NEVER hide LCP hero images at `opacity: 0`; add `data-lenis-prevent` to scrollable drawers/modals.
- **Prerequisite:** Owner to provide design screenshots (or visual spec) in `ruvlora-design/` for Section 3 (Banner/Hero) and Section 4 (Brand Logo Marquee) per `ruvlora-workflow`.
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`, `gsap-performance`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `23.5.0` (warnings about `>=26.0.0` are expected).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
