# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task 4.3a` + `Task 4.3b` Distilled):** Simplified `/product/[slug]` Product Detail Page (`ImageGallery`, `VariantPicker`, `VariantPurchaseActions`, 100% RSC `NotePyramid` & `ProductDetailsAccordion`, `ProductReviews`, `SimilarProducts`) to a minimal, sales-focused hierarchy matching `ruvlora-design/product-details.jpg`.
- **Active Workstreams:**
  - **Storefront UI:** Landing Sections 1–13, `/shop` (`4.2a` + `4.2b`), and `/product/[slug]` (`4.3a` + `4.3b`) complete; **`Task 4.4a`** (Zustand 5.1 Cart Store) is next in `tasks/todo.md`.
  - **Auth (`tasks/plan-auth.md`):** Phases 1–5b complete; Phase 6 (`Task A6`: Bangladesh SMS OTP) deferred.
  - **Vercel CI/CD:** `V1`–`V9` complete; `V10`–`V11` pending owner deployment actions.

## Next Task

1. **[ ] Next (`Task 4.4a` in `tasks/todo.md` lines 1197–1216):** Build persistent Zustand 5.1 cart store (`frontend/web/src/stores/cart-store.ts`) with stock cap enforcement, BDT subtotal, `isOpen` Add-to-Cart sidebar auto-open state, and Vitest tests (`frontend/web/test/cart-store.spec.ts`).

- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
