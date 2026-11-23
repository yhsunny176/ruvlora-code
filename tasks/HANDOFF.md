# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Task 4.1a — Scaffold Admin shell (`apps/admin`), Tailwind CSS 4, shadcn/ui primitives, TanStack Query 401 silent-refresh provider, and Apothecary Formulation Dossier design system (`DESIGN.md` + `.impeccable/design.json`)
- **Progress:** Phase 1–3 complete; Phase 4 in progress (1/27 subtasks)

## Next Task

- **Task 4.1b:** API — `GET /admin/auth/me` & owner-only settings guards
- **Spec / Acceptance Criteria:** `tasks/todo.md` lines `403-425`; `spec/SPEC-admin-pages.md` §3, §4.1, §6 (D1)
- **Files Likely Touched:** `apps/api/src/modules/auth/auth.controller.ts`, `apps/api/src/modules/settings/settings.controller.ts`, `apps/api/test/auth-me.spec.ts`
- **Skills to Use:** `ruvlora-workflow`, `test-driven-development`, `incremental-implementation`, `security-and-hardening`

## Resolved Decisions & Brand Assets

- Official logo placed at `apps/admin/public/logo/ruvlora-logo-primary.svg` (copied to `assets/logo/ruvlora-logo-primary.svg`); primary ink is `#26150E`.
- Admin visual direction locked: **Apothecary Formulation Dossier** (`DESIGN.md`, `.impeccable/design.json`, `.impeccable/surfaces/apps-admin.md`).
- Settings/zones/redirects = **owner only** (D1, implement in 4.1b) · Order detail = **full page** (D2) · Call attempts = **new DB fields** (D3, 4.2d) · Missing APIs = sub-task before each page (D4).

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `23.5.0` (warnings about `>=26.0.0` are expected).
- Focused API tests: `pnpm --filter @ruvlora/api exec jest test/<spec>.spec.ts`
- Admin checks: `pnpm --filter admin test`, `pnpm --filter admin lint`, `pnpm --filter admin typecheck`, `pnpm --filter admin build`.
- API typecheck: `pnpm --filter @ruvlora/api exec tsc --noEmit` (1 pre-existing `TS2375` in `src/modules/auth/auth.service.ts:55`, unrelated).
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- `pnpm-lock.yaml` is untracked at repo root (pre-existing); confirm with the user before committing it.

## End-of-Task Checklist

1. Verify `pnpm --filter @ruvlora/api exec jest test/auth-me.spec.ts` (and settings RBAC tests) pass.
2. Check off Task 4.1b in `tasks/todo.md`.
3. Overwrite this file for **Task 4.1c**.
4. Commit `feat(api): ...` and push to `dev`.
