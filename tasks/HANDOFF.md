# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task 4.1j-r`):** Made Section 9 `TextSection` (`frontend/web/src/components/home/text-section.tsx`) responsive across `320px`–`1440px` with fluid `Instrument Serif` scale (`24px` → `36px`), balanced measure (`max-w-[360px]` → `max-w-[840px]`), `overflow-x-clip`, unified storefront gutters, and `invalidateOnRefresh: true` on GSAP `ScrollTrigger`; verified via `lint`, `typecheck`, `test` (9 files / 43 tests), and `next build`.
- **Progress:** Phases 1–3 complete; Phase 4 Landing Page Sections 1–9 (`Task 4.1a`–`4.1j-r`) complete; Sections 10–13 (`Task 4.1k`–`4.1n-r`) queued.

## Next Task

1. **[ ] Next (`Task 4.1k`):** Build Section 10 — Our Services Section (Desktop + GSAP), `tasks/todo.md` L854–L883 — build `OurServicesSection` matching `ruvlora-design/our-services.jpg` and mount it on `frontend/web/src/app/page.tsx`.
2. **Queued:** `Task 4.1k-r`–`4.1n-r` (`tasks/todo.md` L886–L1065).

- **Files Likely Touched Next (`4.1k`):** `DESIGN.md`, `frontend/web/src/app/globals.css`, `frontend/web/src/components/home/our-services-section.tsx`, `frontend/web/src/app/page.tsx`, `frontend/web/test/our-services-section.spec.tsx`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Every desktop section task is followed immediately by a `-r` responsive conversion task (`320px`, `768px`, `1024px`, `1440px`).
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`, `gsap-performance`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (matches `engines` `>=26.0.0` / `>=12.21.0`).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task to confirm zero uncommitted project files and `dev` synced with `origin/dev`. Note: untracked `frontend/web/public/banner/couple-holding-perfumes.webp` is intentionally left untracked for upcoming `Task 4.1m`.
