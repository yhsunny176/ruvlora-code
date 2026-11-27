# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A5a`):** Wired Storefront Auth UI (`frontend/web`: `/login`, `/register`, `/verify-email` auto-verify + resend, `/forgot-password`, `/reset-password`, `/account` `AccountSessionCard` Sign Out / Sign Out All Devices, and `StorefrontHeader` account routing) to `backend/api` via `auth-client.ts` (`credentials: 'include'`, single-retry silent `/auth/refresh` on `401`) and `AuthProvider`, added same-origin `/api/v1/:path*` proxy in `frontend/web/next.config.ts`, and added `backend/api/src/vercel-entry.ts` + `backend/api/vercel.json` for `ruvlora-api` Vercel serverless deployment (`82/82` `@ruvlora/web` tests passing).
- **Owner Decisions Recorded:** Deploy `backend/api` as 3rd Vercel project (`ruvlora-api`) + same-origin `/api/v1` proxy for live pre-VPS production testing; support Brevo (`BREVO_API_KEY`) + Resend (`RESEND_API_KEY`).
- **Active Workstreams:**
  - **Auth (Next — Phase 5):** `tasks/plan-auth.md` & `tasks/todo-auth.md` (`Task A5b` Wire Admin Auth/MFA UI and silent 401 refresh to `backend/api` next).
  - **Vercel CI/CD:** Tasks `V1`–`V9` + runbook complete; `ruvlora-api` Vercel serverless adapter ready.
  - **Storefront UI:** Landing Sections 1–13 complete; `Task 4.2a` (`/shop`) queued in `tasks/todo.md`.

## Next Task

1. **[ ] Next (`Task A5b`):** Wire Admin Auth/MFA UI (`frontend/admin`: `/login`, `/login/mfa`, `/forgot-password`, `/reset-password`, `/account`, dashboard Logout controls), `AdminQueryProvider` (`query-client.ts`), and `frontend/admin/next.config.ts` (`/api/v1` proxy + Turnstile CSP) to `backend/api` (`tasks/todo-auth.md` L478–L505).

- **Files Likely Touched Next (`A5b`):** `frontend/admin/src/lib/auth-client.ts`, `frontend/admin/src/lib/query-client.ts`, `frontend/admin/src/components/auth/*.tsx`, `frontend/admin/next.config.ts`, `frontend/admin/test/query-client.spec.ts`.
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `security-and-hardening`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
