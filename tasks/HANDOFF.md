# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A4c`):** Implemented Customer Auth API (`POST /auth/register`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/login`, `POST /auth/refresh` with replay `family_id` revocation, `POST /auth/logout`, `POST /auth/logout-all`, `GET /auth/me`), real `jose` HS256 BFF JWT signing/verification in `AuthService`, scoped HttpOnly cookie + cross-app isolation in `AuthGuard`, and dual Brevo + Resend mailer support (`66/66` `@ruvlora/api` tests passing).
- **Owner Decisions Recorded:** Deploy `backend/api` as 3rd Vercel project (`ruvlora-api`) + same-origin `/api/v1` proxy in Phase 5 for live pre-VPS production testing; support Brevo (`BREVO_API_KEY`) + Resend (`RESEND_API_KEY`).
- **Active Workstreams:**
  - **Auth (Next — Phase 4):** `tasks/plan-auth.md` & `tasks/todo-auth.md` (`Task A4d` Password Recovery API next).
  - **Vercel CI/CD:** Tasks `V1`–`V9` + runbook complete; `ruvlora-api` Vercel serverless adapter queued alongside Phase 5 cutover.
  - **Storefront UI:** Landing Sections 1–13 complete; `Task 4.2a` (`/shop`) queued in `tasks/todo.md`.

## Next Task

1. **[ ] Next (`Task A4d`):** Implement Password Recovery API (`POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /admin/auth/forgot-password`, `POST /admin/auth/reset-password`) with enumeration-safe timing-equalized responses, `30m` SHA-256 single-use tokens, strict password policy, and mandatory revocation of all active `auth_sessions` (`tasks/todo-auth.md` L380–L406).

- **Files Likely Touched Next (`A4d`):** `backend/api/src/modules/auth/password-recovery.controller.ts`, `backend/api/src/modules/auth/password-recovery.service.ts`, `backend/api/src/modules/auth/auth.module.ts`, `backend/api/test/password-recovery.spec.ts`.
- **Skills to Use:** `ruvlora-workflow`, `security-and-hardening`, `api-and-interface-design`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
