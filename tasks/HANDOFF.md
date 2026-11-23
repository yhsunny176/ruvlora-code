# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Task 3.4 — Delivery Zones, 301 Redirects & Site Settings (`166a4c3`)
- **Progress:** Phase 1, 2 & 3 complete; Phase 4 ready to start (0/17 subtasks)

## Next Task

- **Task 4.1a:** Scaffold Admin shell, Tailwind CSS 4, shadcn/ui & TanStack Query provider
- **Spec / Acceptance Criteria:** Read `tasks/todo.md` lines `371-395` only.
- **Files Likely Touched:**
  - `apps/admin/package.json`
  - `apps/admin/src/app/layout.tsx`
  - `apps/admin/src/lib/query-client.tsx`
- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `incremental-implementation`
- **UI Rule Reminder:** Per `ruvlora-workflow`, check for user design screenshots first; if none exist, ask for permission to use an autonomous luxury fragrance design before building UI.

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `23.5.0` (warnings about `>=26.0.0` are expected).
- `apps/api/jest.config.js` + `apps/api/jest-esm-transformer.cjs` are configured for NestJS 12 ESM in Jest.
- Run focused API tests with: `pnpm --filter @ruvlora/api exec jest test/<spec>.spec.ts`
- Run API typecheck with: `pnpm --filter @ruvlora/api exec tsc --noEmit` (1 pre-existing `TS2375` error in `src/modules/auth/auth.service.ts:55` is unrelated).
- Rebuild `@ruvlora/shared` if shared schemas change: `pnpm --filter @ruvlora/shared build`.
- PowerShell 5.1 is the shell: chain commands with `; if ($?) { ... }`, not `&&`.

## End-of-Task Checklist

1. Verify `pnpm --filter admin build` completes cleanly.
2. Check off Task 4.1a in `tasks/todo.md`.
3. Overwrite this `tasks/HANDOFF.md` for **Task 4.1b**.
4. Commit with Conventional Commits (`feat(admin): ...`) and push to `dev`.
