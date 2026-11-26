# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task 4.1l-r`):** Removed the `8 Curated Fragrances` count label from `MenCollectionSection` (`frontend/web/src/components/home/men-collection-section.tsx`) and converted the Editorial Lookbook Split across `320px`–`1440px` with unified storefront gutters, stacked feature panel → horizontal 8-card strip (`< lg`) / 12-col split (`lg+`), responsive card widths (`248px` → `264px`), `≥ 44px` controls & mobile Add to Cart buttons, and `invalidateOnRefresh: true` on GSAP `ScrollTrigger`.
- **Progress:** Phases 1–3 complete; Phase 4 Landing Page Sections 1–11 (`Task 4.1a`–`4.1l-r`) complete; Sections 12–13 (`Task 4.1m`–`4.1n-r`) queued.

## Next Task

1. **[ ] Next (`Task 4.1m`):** Build Section 12 — Promotion Banner Section (`Scent for Everyone`, Desktop + GSAP), `tasks/todo.md` L963–L985 — build `PromotionBannerSection` matching `ruvlora-design/promotion-banner-section.jpg` using `frontend/web/public/banner/couple-holding-perfumes.webp` and mount it on `frontend/web/src/app/page.tsx`.
2. **Queued:** `Task 4.1m-r`–`4.1n-r` (`tasks/todo.md` L987–L1065).

- **Files Likely Touched Next (`4.1m`):** `DESIGN.md`, `frontend/web/src/app/globals.css`, `frontend/web/src/components/home/promotion-banner-section.tsx`, `frontend/web/src/app/page.tsx`, `frontend/web/test/promotion-banner-section.spec.tsx`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Every desktop section task is followed immediately by a `-r` responsive conversion task (`320px`, `768px`, `1024px`, `1440px`). Note: untracked `frontend/web/public/banner/couple-holding-perfumes.webp` is ready for `Task 4.1m`.
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (matches `engines` `>=26.0.0` / `>=12.21.0`).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task to confirm zero uncommitted project files and `dev` synced with `origin/dev`.
