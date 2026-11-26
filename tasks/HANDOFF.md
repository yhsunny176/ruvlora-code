# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task 4.1m` Desktop + GSAP):** Built Section 12 `PromotionBannerSection` (`frontend/web/src/components/home/promotion-banner-section.tsx`) matching `ruvlora-design/promotion-banner-section.jpg` (`1280 × 459` split banner with `/banner/couple-holding-perfumes.webp` and `--color-surface-promo` `#4A320C` editorial panel), mounted it on `frontend/web/src/app/page.tsx`, implemented pure GPU-composited full-width-to-card zoom-out choreography (`x`, `y`, `scale`, `scrub: 0.9`) with atmospheric scrim lift, vertical gold split seam draw, masked serif word rise, and CTA underline draw, verified via `promotion-banner-section.spec.tsx`.
- **Progress:** Phases 1–3 complete; Phase 4 Landing Page Sections 1–11 + Section 12 Desktop (`Task 4.1a`–`4.1m`) complete.

## Next Task

1. **[ ] Next (`Task 4.1m-r`):** Responsive Conversion — Section 12 Promotion Banner (`tasks/todo.md` L991–L1012) — stack image above copy on `< lg`, align side-by-side on `lg+`, apply unified storefront gutters (`px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`), `≥ 44px` mobile CTA tap target, and verify zero horizontal overflow across `320px–1440px`.
2. **Queued:** `Task 4.1n`–`4.1n-r` (`tasks/todo.md` L1016–L1070).

- **Files Likely Touched Next (`4.1m-r`):** `DESIGN.md`, `frontend/web/src/components/home/promotion-banner-section.tsx`, `frontend/web/test/promotion-banner-section.spec.tsx`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Paired Desktop → Responsive (`-r`) rule applies. Preserve desktop `1440px` fidelity (`py-[80px]`, `px-20`, `grid-cols-[845fr_435fr]`) while adding mobile/tablet responsive classes.
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (matches `engines` `>=26.0.0` / `>=12.21.0`).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task to confirm zero uncommitted project files and `dev` synced with `origin/dev`.
