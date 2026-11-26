# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task 4.1m-r` Responsive Conversion):** Converted Section 12 `PromotionBannerSection` (`frontend/web/src/components/home/promotion-banner-section.tsx`) cleanly across `320px–1440px` using unified storefront gutters (`px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`), stacked `aspect-[16/10]` / `sm:aspect-[16/9]` image-above-copy layout on `< lg` and side-by-side split on `lg+`, adaptive gold seam (`h-px w-full` → `lg:h-full lg:w-px`), `min-h-[44px]` mobile CTA tap target, and `gsap.matchMedia()` scoping full-width zoom-out strictly to `min-width: 1024px` (no zoom-out on mobile).
- **Progress:** Phases 1–3 complete; Phase 4 Landing Page Sections 1–11 + Section 12 Desktop & Responsive (`Task 4.1a`–`4.1m-r`) complete.

## Next Task

1. **[ ] Next (`Task 4.1n`):** Build Section 13 — Women Collection (`Her Signature Scent`, Desktop + GSAP), `tasks/todo.md` L1016–L1045 — 4-column desktop grid matching `ruvlora-design/her-signature-scent.jpg` using shared `ProductCard` (`৳` BDT pricing + mandatory quick-action animations).
2. **Queued:** `Task 4.1n-r` (`tasks/todo.md` L1047–L1070), `Task 4.1o`–`4.1o-r`.

- **Files Likely Touched Next (`4.1n`):** `DESIGN.md`, `frontend/web/src/components/home/women-collection-section.tsx`, `frontend/web/src/app/page.tsx`, `frontend/web/test/women-collection-section.spec.tsx`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Paired Desktop → Responsive (`-r`) rule applies. Reuse shared `ProductCard` (`aspect-[302/360]`, Add to Favourite micro-bloom, solid mobile / hover-reveal desktop Add to Cart).
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `gsap-react`, `gsap-scrolltrigger`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (matches `engines` `>=26.0.0` / `>=12.21.0`).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task to confirm zero uncommitted project files and `dev` synced with `origin/dev`.
