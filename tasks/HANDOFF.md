# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (`Task A5c` / Checkpoint A4 — Production Auth Complete):** Added OWASP ASVS Level 2 security & E2E verification suites (`backend/api/test/auth-security-e2e.spec.ts`, `frontend/web/test/auth-e2e-security.spec.tsx`, `frontend/admin/test/auth-e2e-security.spec.tsx`) proving Turnstile fail-closed, dual-key rotating-IP lockout, refresh replay family revocation, CSRF origin rejection, Remember Me TTL ceilings (`30d` web / `7d` admin), cross-app cookie isolation, open-redirect sanitization, and zero `localStorage`/`sessionStorage`/`document.cookie` token storage. All live env connections (Supabase PostgreSQL 29 tables migrated, Resend send-only key, Cloudflare Turnstile, JWT & Owner bootstrap) verified.
- **Active Workstreams:**
  - **Auth (`tasks/plan-auth.md`):** Phases 1–5 (`A1`–`A5c` / Checkpoints `A1`–`A4`) **100% COMPLETE**! Only Phase 6 (`Task A6`: Bangladesh SMS OTP) remains in deferred backlog.
  - **Storefront UI (Next Queued):** Landing Sections 1–13 complete; `Task 4.2a` (`/shop` desktop catalog & filter page) next in `tasks/todo.md`.
  - **Vercel CI/CD:** Tasks `V1`–`V9` + `ruvlora-api` serverless adapter ready; `V10`–`V11` pending owner GitHub/Vercel deployment actions.

## Next Task

1. **[ ] Next (`Task A5d` in `tasks/todo-auth.md` — awaiting approval):** Redirect customers to Storefront (`/`) after login & add `PATCH /auth/profile` API, followed by `Task A5e` / `Task A5e-r` (`/profile` page where customers can view & update their account information).
2. **[ ] Queued (`Task 4.2a` in `tasks/todo.md`):** Build Storefront `/shop` catalog & filter page (desktop) — or deploy `ruvlora-api` / `ruvlora-web` / `ruvlora-admin` to Vercel.

- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `gsap-react`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `26.13.1` with `pnpm@12.21.0` (`pnpm ci:check` runs lint/typecheck/test/build).
- Windows note: PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- Pre-Next-Task GitHub Sync Check: run `git status -sb` & `git status --short` before starting any next task.
