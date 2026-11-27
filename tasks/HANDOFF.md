# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A4b`):** Built Auth security primitives in `backend/api/src/modules/auth/` (`auth-cookies.util.ts` for `__Host-ruvlora_web_*` / `__Host-ruvlora_admin_*` HttpOnly cookies, Remember Me `30d`/`7d` vs session TTLs, and Origin/Referer CSRF check; `auth-security.service.ts` for dual-key IP+identifier progressive `1m -> 5m -> 15m` lockout, atomic SHA-256 single-use tokens, scrypt constant-time password hashing, and secret-scrubbed audit logging; `auth-mailer.service.ts` for Resend HTTPS dispatch + dev logger fallback) + 10 new unit tests (`63/63` `@ruvlora/api` tests passing).
- **Active Workstreams:**
  - **Auth (Next — Phase 4):** `tasks/plan-auth.md` & `tasks/todo-auth.md` (`Task A4c` Customer Auth API next).
  - **Vercel CI/CD:** Tasks `V1`–`V9` + runbook complete; `V10`–`V11` pending owner GitHub actions.
  - **Storefront UI:** Landing Sections 1–13 complete; `Task 4.2a` (`/shop`) queued in `tasks/todo.md`.

## Next Task

1. **[ ] Next (`Task A4c`):** Implement Customer Auth API (`POST /auth/register`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`, `GET /auth/me`) and update `AuthGuard` to accept scoped HttpOnly access cookies (`tasks/todo-auth.md` L350–L377).

- **Files Likely Touched Next (`A4c`):** `backend/api/src/modules/auth/customer-auth.controller.ts`, `backend/api/src/modules/auth/customer-auth.service.ts`, `backend/api/src/modules/auth/auth.service.ts`, `backend/api/src/modules/auth/auth.guard.ts`, `backend/api/src/modules/auth/auth.module.ts`, `backend/api/test/customer-auth.spec.ts`.
- **Skills to Use:** `ruvlora-workflow`, `security-and-hardening`, `api-and-interface-design`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
