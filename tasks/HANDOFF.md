# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A4d`):** Implemented Password Recovery API (`POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /admin/auth/forgot-password`, `POST /admin/auth/reset-password`) with Turnstile + `3/15m` rate limiting, timing-equalized `200` responses, `30m` SHA-256 single-use tokens, atomic password update + global `auth_sessions` revocation, `Cache-Control: no-store`, and additive `admin_users` table/migration (`0001_reflective_ink.sql`) (`69/69` `@ruvlora/api` tests passing).
- **Owner Decisions Recorded:** Deploy `backend/api` as 3rd Vercel project (`ruvlora-api`) + same-origin `/api/v1` proxy in Phase 5 for live pre-VPS production testing; support Brevo (`BREVO_API_KEY`) + Resend (`RESEND_API_KEY`).
- **Active Workstreams:**
  - **Auth (Next — Phase 4):** `tasks/plan-auth.md` & `tasks/todo-auth.md` (`Task A4e` Admin Auth + TOTP MFA API & Next.js Route Guards next).
  - **Vercel CI/CD:** Tasks `V1`–`V9` + runbook complete; `ruvlora-api` Vercel serverless adapter queued alongside Phase 5 cutover.
  - **Storefront UI:** Landing Sections 1–13 complete; `Task 4.2a` (`/shop`) queued in `tasks/todo.md`.

## Next Task

1. **[ ] Next (`Task A4e` / Checkpoint A3):** Implement Admin Auth + TOTP MFA API (`/admin/auth/login`, `/admin/auth/mfa/enroll`, `/admin/auth/mfa/verify` issuing `aal2` cookies, `/admin/auth/refresh`, `/admin/auth/logout`, `/admin/auth/logout-all`, `/admin/auth/me`) + Owner bootstrap seeding + Next.js Route Middleware (`frontend/web/src/middleware.ts` & `frontend/admin/src/middleware.ts`) (`tasks/todo-auth.md` L409–L443).

- **Files Likely Touched Next (`A4e`):** `backend/api/src/modules/auth/admin-auth.controller.ts`, `backend/api/src/modules/auth/admin-auth.service.ts`, `backend/api/src/modules/auth/totp.util.ts`, `frontend/web/src/middleware.ts`, `frontend/admin/src/middleware.ts`, `backend/api/test/admin-auth.spec.ts`.
- **Skills to Use:** `ruvlora-workflow`, `security-and-hardening`, `api-and-interface-design`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
