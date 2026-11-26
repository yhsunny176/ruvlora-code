# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A1` & `Tasks A2a`–`A2c-r` / Checkpoint A1):** Added `@ruvlora/shared` auth Zod schemas (`normalizeBdPhone`, `parseLoginIdentifier`, `evaluatePasswordStrength`, `sanitizeRedirectPath`) and clean, responsive Storefront Auth UI (`frontend/web`: `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/account`, plus Header `/login` link).
- **Active Workstreams:**
  - **Auth (Next — Phase 3):** `tasks/plan-auth.md` & `tasks/todo-auth.md` (`Task A3a` & `Task A3b` Admin Auth UI next, then Phase 4 Backend Auth).
  - **Vercel CI/CD:** Tasks `V1`–`V9` + runbook complete; `V10`–`V11` pending owner GitHub actions.
  - **Storefront UI:** Landing Sections 1–13 complete; `Task 4.2a` (`/shop`) queued in `tasks/todo.md`.

## Next Task

1. **[ ] Next (`Task A3a`):** Admin `/login` (email + password + Remember Me 7d + Turnstile, no signup) & `/login/mfa` (6-digit TOTP + QR enrollment) (`tasks/todo-auth.md` L270–L301).
2. **[ ] Next (`Task A3b`):** Admin `/forgot-password`, `/reset-password`, `/account` & Logout controls (`tasks/todo-auth.md` L305–L334).

- **Files Likely Touched Next (`A3a`):** `frontend/admin/src/components/auth/admin-auth-shell.tsx`, `frontend/admin/src/components/auth/totp-input.tsx`, `frontend/admin/src/app/login/page.tsx`, `frontend/admin/src/app/login/mfa/page.tsx`, `frontend/admin/test/auth-login-mfa.spec.tsx`.
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `security-and-hardening`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
