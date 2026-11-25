# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Updated `tasks/plan.md`, `tasks/todo.md`, and `tasks/HANDOFF.md` to add paired Landing Page tasks `4.1h` / `4.1h-r` (Expanded Brands Mega-Menu on hover) and `4.1i` / `4.1i-r` (Storefront Footer Section), and synced `4.1d`–`4.1g-r` completion status in `tasks/plan.md`.
- **Progress:** Phases 1–3 complete; Phase 4 Landing Page Sections 1–6 (`Task 4.1a`–`4.1g-r`) complete; Sections 7–8 (`Task 4.1h`–`4.1i-r`) planned.

## Next Task

1. **[ ] Next (`Task 4.1h`):** Build Section 7 — Expanded Brands Mega-Menu on Hover (Desktop + GSAP), `tasks/todo.md` L696–L720 — awaiting/confirming owner-provided images in `ruvlora-design/` (plus `ruvlora-design/expanded-navbar.jpg`).
2. **Queued:** `Task 4.1h-r` (L723–L746), `Task 4.1i` (L749–L773, `ruvlora-design/footer.jpg` + owner-provided images), `Task 4.1i-r` (L776–L798).

- **Files Likely Touched Next (`4.1h`):** `DESIGN.md`, `frontend/web/src/components/layout/menu-nav-bar.tsx`, `frontend/web/src/components/layout/brands-mega-menu.tsx`, `frontend/web/test/menu-nav-bar.spec.tsx`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Every desktop section task is followed immediately by a `-r` responsive conversion task (`320px`, `768px`, `1024px`, `1440px`).
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`, `gsap-performance`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (matches `engines` `>=26.0.0` / `>=12.21.0`).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task to confirm zero uncommitted files and `dev` synced with `origin/dev`.
