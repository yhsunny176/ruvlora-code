# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Monorepo restructure (`frontend/web`, `frontend/admin`, `backend/api`, `packages/*`), UI design system reset (`DESIGN.md`), `.gitignore` update for local agent files, and task plan reordered to build Customer Storefront first.
- **Progress:** Phases 1–3 complete (`backend/api` + `packages/shared`); Phase 4 (`frontend/web`) ready to start.

## Next Task

- **Task 4.1a:** Establish new Storefront UI design system from owner screenshots & scaffold `frontend/web` (Next.js 16 App Router, Tailwind CSS 4, Google Fonts)
- **Prerequisite:** Owner to provide Storefront design screenshots so `DESIGN.md` and `frontend/web` match the exact visual system.
- **Spec / Acceptance Criteria:** `tasks/todo.md` (Phase 4)
- **Files Likely Touched:** `DESIGN.md`, `frontend/web/package.json`, `frontend/web/src/app/layout.tsx`, `frontend/web/src/app/globals.css`, `frontend/web/src/app/page.tsx`
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `impeccable`

## Resolved Decisions & Brand Assets

- Official logo placed at `assets/logo/ruvlora-logo-primary.svg` (and `frontend/admin/public/logo/ruvlora-logo-primary.svg`); primary ink is `#26150E`.
- Build order: **Customer Storefront (`frontend/web`) first** (Phase 4) → **Admin Panel (`frontend/admin`) second** (Phase 5).
- `frontend/admin` Task 5.1a scaffold exists, but its UI/design system will be refreshed to match the new screenshot-driven design system.

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `23.5.0` (warnings about `>=26.0.0` are expected).
- Focused API tests: `pnpm --filter @ruvlora/api exec jest test/<spec>.spec.ts`
- Admin checks: `pnpm --filter @ruvlora/admin test`, `pnpm --filter @ruvlora/admin lint`, `pnpm --filter @ruvlora/admin typecheck`, `pnpm --filter @ruvlora/admin build`.
- API typecheck: `pnpm --filter @ruvlora/api exec tsc --noEmit` (1 pre-existing `TS2375` in `src/modules/auth/auth.service.ts:55`, unrelated).
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- `pnpm-lock.yaml` is untracked at repo root (pre-existing).
