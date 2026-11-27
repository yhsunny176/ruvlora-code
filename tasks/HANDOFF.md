# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A4e` / Checkpoint A3):** Implemented Admin Auth + RFC 6238 TOTP MFA API (`/admin/auth/login`, `/admin/auth/mfa/enroll` with AES-256-GCM encrypted secrets, `/admin/auth/mfa/verify` issuing `aal2` cookies & invalidating pending challenges after 5 wrong attempts, `/admin/auth/refresh` with 7d ceiling & replay revocation, `/admin/auth/logout`, `/admin/auth/logout-all`, `/admin/auth/me`, Owner bootstrap provisioning), global `aal2` enforcement on `/admin/*` in `AuthGuard`, and Next.js 16 route guards (`frontend/web/src/proxy.ts` & `frontend/admin/src/proxy.ts`). Phase 4 backend auth complete.
- **Owner Decisions Recorded:** Deploy `backend/api` as 3rd Vercel project (`ruvlora-api`) + same-origin `/api/v1` proxy in Phase 5 for live pre-VPS production testing; support Brevo (`BREVO_API_KEY`) + Resend (`RESEND_API_KEY`).
- **Active Workstreams:**
  - **Auth (Next — Phase 5):** `tasks/plan-auth.md` & `tasks/todo-auth.md` (`Task A5a` Wire Storefront Auth UI, `AuthProvider`, `/api/v1` same-origin proxy & `ruvlora-api` Vercel serverless entry next).
  - **Vercel CI/CD:** Tasks `V1`–`V9` + runbook complete; `ruvlora-api` Vercel project wired in Phase 5.
  - **Storefront UI:** Landing Sections 1–13 complete; `Task 4.2a` (`/shop`) queued in `tasks/todo.md`.

## Next Task

1. **[ ] Next (`Task A5a`):** Wire Storefront Auth UI (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`), `AuthProvider` (`/auth/me` + silent refresh), Header Account dropdown, `/account` Sign Out / Sign Out All Devices, same-origin `/api/v1` Next.js rewrite proxy, and `backend/api` Vercel serverless entrypoint (`tasks/todo-auth.md` L448–L475).

- **Files Likely Touched Next (`A5a`):** `frontend/web/src/lib/auth-client.ts`, `frontend/web/src/components/providers/auth-provider.tsx`, `frontend/web/src/components/auth/*.tsx`, `frontend/web/next.config.ts`, `backend/api/api/index.ts`, `backend/api/vercel.json`.
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `security-and-hardening`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
