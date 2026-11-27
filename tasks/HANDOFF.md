# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A5d` — Post-Login Storefront Redirect & Profile Update API):** Added `CustomerProfileUpdateSchema` to `@ruvlora/shared`, implemented CSRF-guarded `PATCH /auth/profile` in `backend/api` (with duplicate-phone `409 PHONE_IN_USE` guard, linked `customers` sync, and `profile_updated` audit log), switched default customer post-login redirect to `/`, and added signed-in `AccountMenu` in `StorefrontHeader`. Verified via `pnpm ci:check`.
- **Active Workstreams:**
  - **Auth (`tasks/plan-auth.md`):** Phase 5b (`A5d` done; `A5e`–`A5e-r` in progress).
  - **Storefront UI (Next Queued):** `Task 4.2a` (`/shop` desktop catalog & filter page) next in `tasks/todo.md`.
  - **Vercel CI/CD:** `V1`–`V9` + `ruvlora-api` serverless adapter ready; `V10`–`V11` pending owner deployment actions.

## Next Task

1. **[ ] Next (`Task A5e` in `tasks/todo-auth.md`):** Build Storefront Customer Profile page (`/profile`) & Header Account Menu (Desktop) and protect `/profile` in `frontend/web/src/proxy.ts`.
2. **[ ] Next (`Task A5e-r` in `tasks/todo-auth.md`):** Make Storefront `/profile` page responsive (`320px–1440px`).

- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `gsap-react`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
