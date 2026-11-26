# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task 4.1k-r`):** Converted Section 10 `OurServicesSection` (`frontend/web/src/components/home/our-services-section.tsx`) across `320px`–`1440px` with unified storefront gutters, `1 col` (`< sm`) → `2 cols` (`sm`/`md`) → `4 cols` (`lg+`) grid, adaptive horizontal mobile borders + non-orphaned vertical gold dividers, responsive badge/type scale, and `invalidateOnRefresh: true` on GSAP `ScrollTrigger`; verified via `lint`, `typecheck`, `test` (10 files / 48 tests), and `next build`.
- **Progress:** Phases 1–3 complete; Phase 4 Landing Page Sections 1–10 (`Task 4.1a`–`4.1k-r`) complete; Sections 11–13 (`Task 4.1l`–`4.1n-r`) queued.

## Next Task

1. **[ ] Next (`Task 4.1l`):** Build Section 11 — Men Collection (`The Gentleman's Collection`, Desktop + GSAP), `tasks/todo.md` L911–L938 — build `MenCollectionSection` matching `ruvlora-design/gentleman's-collection.jpg` using shared `ProductCard` and mount it on `frontend/web/src/app/page.tsx`.
2. **Queued:** `Task 4.1l-r`–`4.1n-r` (`tasks/todo.md` L942–L1065).

- **Files Likely Touched Next (`4.1l`):** `DESIGN.md`, `frontend/web/src/components/home/men-collection-section.tsx`, `frontend/web/src/app/page.tsx`, `frontend/web/test/men-collection-section.spec.tsx`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Every desktop section task is followed immediately by a `-r` responsive conversion task (`320px`, `768px`, `1024px`, `1440px`). Use shared `ProductCard` with `৳` BDT pricing and mandatory quick-action animations (`DESIGN.md` §5.1.1).
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (matches `engines` `>=26.0.0` / `>=12.21.0`).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task to confirm zero uncommitted project files and `dev` synced with `origin/dev`. Note: untracked `frontend/web/public/banner/couple-holding-perfumes.webp` is intentionally left untracked for upcoming `Task 4.1m`.
