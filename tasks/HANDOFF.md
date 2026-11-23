# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Admin page planning: `spec/SPEC-admin-pages.md`, Phase 4 re-planned (27 subtasks), `PRODUCT.md` + `.impeccable/config.json` initialized
- **Progress:** Phase 1–3 complete; Phase 4 ready to start (0/27 subtasks)

## Next Task

- **Task 4.1a:** Scaffold Admin shell, Tailwind CSS 4, shadcn/ui, TanStack Query provider & admin design tokens
- **Spec / Acceptance Criteria:** `tasks/todo.md` lines `377-401`; page context in `spec/SPEC-admin-pages.md` §2–3
- **Files Likely Touched:** `apps/admin/package.json`, `apps/admin/src/app/layout.tsx`, `apps/admin/src/lib/query-client.tsx`, `apps/admin/src/app/globals.css`, `DESIGN.md`
- **Skills to Use:** `ruvlora-workflow`, `impeccable` (run context from `apps/admin` or with `--target apps/admin`; new-work, Operate mode; read craft-floor before UI edits), `frontend-ui-engineering`, `incremental-implementation`
- **UI Rule Reminder:** No screenshots exist. The user said **wait** for design instructions and will provide logo/brand assets. Before building visuals, ask whether to proceed with an autonomous design.

## Resolved Decisions (2026-11-23)

- Settings/zones/redirects = **owner only** (API guard fix in 4.1b) · Order detail = **full page** · Call attempts = **new DB fields** (4.2d, approved) · Missing APIs = sub-task before each page

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `23.5.0` (warnings about `>=26.0.0` are expected).
- `apps/api/jest.config.js` + `apps/api/jest-esm-transformer.cjs` are configured for NestJS 12 ESM in Jest.
- Focused API tests: `pnpm --filter @ruvlora/api exec jest test/<spec>.spec.ts`
- API typecheck: `pnpm --filter @ruvlora/api exec tsc --noEmit` (1 pre-existing `TS2375` in `src/modules/auth/auth.service.ts:55`, unrelated).
- Rebuild `@ruvlora/shared` after schema changes: `pnpm --filter @ruvlora/shared build`.
- PowerShell 5.1: chain with `; if ($?) { ... }`, not `&&`.
- Impeccable launcher on Windows: `.agent/skills/impeccable/scripts/impeccable.cmd`.
- `pnpm-lock.yaml` is untracked at repo root (pre-existing); confirm with the user before committing it.

## End-of-Task Checklist

1. Verify `pnpm --filter admin build` completes cleanly.
2. Check off Task 4.1a in `tasks/todo.md`.
3. Overwrite this file for **Task 4.1b**.
4. Commit `feat(admin): ...` and push to `dev`.
