# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A5b`):** Wired Admin Auth/MFA UI (`frontend/admin`: `/login`, `/login/mfa` live enrollment & 6-digit TOTP verify, `/forgot-password`, `/reset-password`, `/account` & sidebar Logout/Revoke All controls) to `backend/api` via `auth-client.ts`, wired `query-client.tsx` for BFF cookie single-retry silent `/admin/auth/refresh` on `401` and `/login/mfa` redirect on `403 MFA_REQUIRED`, and added `/api/v1/:path*` same-origin proxy + Cloudflare Turnstile CSP in `frontend/admin/next.config.ts` (`26/26` `@ruvlora/admin` tests passing).
- **Owner Decisions Recorded:** Deploy `backend/api` as 3rd Vercel project (`ruvlora-api`) + same-origin `/api/v1` proxy for live pre-VPS production testing; support Brevo (`BREVO_API_KEY`) + Resend (`RESEND_API_KEY`).
- **Active Workstreams:**
  - **Auth (Next — Final Phase 5 Task):** `tasks/plan-auth.md` & `tasks/todo-auth.md` (`Task A5c` Security & End-to-End Verification Suite closing Checkpoint A4 next).
  - **Vercel CI/CD:** Tasks `V1`–`V9` + runbook complete; `ruvlora-api` Vercel serverless adapter ready.
  - **Storefront UI:** Landing Sections 1–13 complete; `Task 4.2a` (`/shop`) queued in `tasks/todo.md`.

## Next Task

1. **[ ] Next (`Task A5c` / Checkpoint A4):** Add Security & End-to-End Verification Suite covering brute-force lockout, Turnstile rejection, refresh token replay family revocation, CSRF origin rejection, open-redirect blocking, Remember Me cookie TTLs, cross-app cookie isolation, and zero `localStorage`/`sessionStorage` token invariant (`tasks/todo-auth.md` L508–L541).

- **Files Likely Touched Next (`A5c`):** `backend/api/test/auth-security-e2e.spec.ts`, `frontend/web/test/auth-e2e-security.spec.tsx`, `frontend/admin/test/auth-e2e-security.spec.tsx`.
- **Skills to Use:** `ruvlora-workflow`, `security-and-hardening`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
