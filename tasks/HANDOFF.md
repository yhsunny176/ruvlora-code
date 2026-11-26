# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task 4.1n` & `4.1n-r` Women Collection):** Built Section 13 `WomenCollectionSection` (`frontend/web/src/components/home/women-collection-section.tsx`) as a hairline-ruled 8-card boutique gallery (`Her Signature Scent`) matching `MenCollectionSection` across `320px–1440px`, with scent-family tabs (`All`, `Floral & Musk`, `Sweet & Gourmand`, `Warm & Amber`), shared `ProductCard` (`৳` BDT pricing), GSAP `ScrollTrigger.batch` & filter transitions, mounted in `frontend/web/src/app/page.tsx`, and tested in `frontend/web/test/women-collection-section.spec.tsx`.
- **Progress:** Phases 1–3 complete; Phase 4 Landing Page Sections 1–13 (`Task 4.1a`–`4.1n-r`) complete.

## Next Task

1. **[ ] Next (`Task 4.2a`):** Page 2 (`/shop`) — Configure `nuqs` search params & Desktop Filter Sidebar (`tasks/todo.md` L1089–L1108).
2. **Queued:** `Task 4.2b` (`tasks/todo.md` L1112–L1132), `Task 4.3a` (`tasks/todo.md` L1138+).

- **Files Likely Touched Next (`4.2a`):** `frontend/web/src/lib/search-params.ts`, `frontend/web/src/components/shop/filter-sidebar.tsx`.
- **Responsive & Motion Context (`ruvlora-workflow` §3–4 & `DESIGN.md` §4.0, §5):** Paired Desktop → Responsive (`-r`) rule applies. Reuse shared `ProductCard` (`aspect-[302/360]`, Add to Favourite micro-bloom, solid mobile / hover-reveal desktop Add to Cart).
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (matches `engines` `>=26.0.0` / `>=12.21.0`).
- Storefront checks: `pnpm --filter @ruvlora/web lint`, `pnpm --filter @ruvlora/web typecheck`, `pnpm --filter @ruvlora/web test`, `pnpm --filter @ruvlora/web build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task to confirm zero uncommitted project files and `dev` synced with `origin/dev`.
