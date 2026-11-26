# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (Auth Planning & Task Breakdown):** Created `tasks/plan-auth.md` (OWASP ASVS production auth architecture, UI-first phased order, deferred SMS OTP roadmap) and `tasks/todo-auth.md` (small S/M tasks `Task A1`–`Task A6` with checkpoints).
- **Active Workstreams:**
  - **Auth (New — Awaiting Owner UI Approval):** `tasks/plan-auth.md` & `tasks/todo-auth.md` (`Task A1` → `Task A2a` next).
  - **Vercel CI/CD:** Tasks `V1`–`V9` + `docs/vercel-cicd-runbook.md` complete; `V10`–`V11` (branch protection & `main` cutover) pending owner GitHub actions.
  - **Storefront UI:** Landing Sections 1–13 (`4.1a`–`4.1n-r`) complete; `Task 4.2a` (`/shop`) queued in `tasks/todo.md`.

## Next Task

1. **[ ] Next (`Task A1`):** Shared Auth Zod schemas, BD phone/identifier normalizer & safe redirect helper (`tasks/todo-auth.md` L11–L37).
2. **[ ] Next (`Task A2a` & `A2a-r` after owner approves autonomous UI):** Storefront `AuthShell` & `/login` (`tasks/todo-auth.md` L41–L94).

- **Files Likely Touched Next (`A1`):** `packages/shared/src/schemas/auth.ts`, `packages/shared/src/index.ts`, `packages/shared/tests/auth.test.ts`.
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`, `security-and-hardening`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
