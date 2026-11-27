# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A4a`):** Added Drizzle auth schema tables (`customer_profiles`, `auth_sessions`, `auth_tokens`, `auth_attempts`, `auth_audit_logs`) in `backend/api/src/database/schema/auth.ts`, generated/reviewed SQL migration `backend/api/src/database/migrations/0000_tranquil_sabretooth.sql` (with `pg_trgm`/`unaccent` extensions, FKs, `CHECK` constraints, and lookup indexes), and added 7 schema/migration unit tests (`53/53` `@ruvlora/api` tests passing).
- **Active Workstreams:**
  - **Auth (Next — Phase 4):** `tasks/plan-auth.md` & `tasks/todo-auth.md` (`Task A4b` Auth security primitives next).
  - **Vercel CI/CD:** Tasks `V1`–`V9` + runbook complete; `V10`–`V11` pending owner GitHub actions.
  - **Storefront UI:** Landing Sections 1–13 complete; `Task 4.2a` (`/shop`) queued in `tasks/todo.md`.

## Next Task

1. **[ ] Next (`Task A4b`):** Implement Auth security primitives (dual-key brute-force lockout tracker, SHA-256 single-use tokens, scoped `__Host-ruvlora_web_*` / `__Host-ruvlora_admin_*` HttpOnly cookies, Origin/CSRF check helper, and transactional email mailer adapter) (`tasks/todo-auth.md` L321–L347).

- **Files Likely Touched Next (`A4b`):** `backend/api/src/modules/auth/auth-security.service.ts`, `backend/api/src/modules/auth/auth-cookies.util.ts`, `backend/api/src/modules/auth/auth-mailer.service.ts`, `backend/api/test/auth-security.service.spec.ts`.
- **Skills to Use:** `ruvlora-workflow`, `security-and-hardening`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
