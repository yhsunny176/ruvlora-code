# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** **Task 4.1c-r** — Converted existing storefront (`StorefrontHeader`, `MenuNavBar`, `StorefrontFooter`, `StorefrontHomePage`) into responsive design across all Tailwind CSS breakpoints (`320px`, `sm`, `md`, `lg`, `xl`, `1440px`) and codified the **Desktop → Responsive (`-r`) Paired Task Rule** in `ruvlora-workflow`, `DESIGN.md`, `SKILLS.md`, `tasks/plan.md`, and `tasks/todo.md`.
- **Progress:** Phases 1–3 complete (`backend/api` + `packages/shared`); Phase 4 Landing Page Sections 1–2 (`Task 4.1a`, `4.1b`, `4.1c`, `4.1c-r`) complete.

## Next Task (Landing Page — Desktop → Responsive Paired Plan)

1. **[x] Section 1 — Menu Header (`Task 4.1b` + `4.1c-r`):** Completed & responsive (`header.tsx`).
2. **[x] Section 2 — Menu Navigation Buttons (`Task 4.1c` + `4.1c-r`):** Completed with GSAP + responsive (`menu-nav-bar.tsx`).
3. **[ ] Section 3 — Banner / Hero (`Task 4.1d`, NEXT → then `Task 4.1d-r` Responsive):** `tasks/todo.md` (`hero-banner.tsx`).
4. **[ ] Section 4 — Brand Logo Marquee (`Task 4.1e` → then `Task 4.1e-r` Responsive):** `tasks/todo.md` (`brand-logo-marquee.tsx`).

- **Files Likely Touched Next:** `DESIGN.md`, `frontend/web/src/components/home/hero-banner.tsx`, `frontend/web/src/app/page.tsx`, `frontend/web/test/hero-banner.spec.tsx`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Every desktop section task is followed immediately by a `-r` responsive conversion task (`320px`, `768px`, `1024px`, `1440px`). Use installed `.agents/skills/gsap-*` for suitable GSAP motion (`y: 16 → 0`, `0.6s`, `power2.out`, `once: true`); NEVER hide LCP hero images at `opacity: 0`; add `data-lenis-prevent` to scrollable overlays.
- **Prerequisite:** Owner to provide design screenshots in `ruvlora-design/` for Section 3 (Hero) and Section 4 (Marquee).
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`, `gsap-performance`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `23.5.0` (warnings about `>=26.0.0` are expected).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
