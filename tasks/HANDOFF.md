# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Task 3.3 — Order Lifecycle transitions & stock restoration (`8c1e3a5`)
- **Progress:** Phase 1 & 2 complete; Phase 3 is 3/4 complete (Tasks 3.1, 3.2, 3.3 done)

## Next Task

- **Task 3.4:** Implement Delivery Zones, 301 Redirects & Site Settings
- **Spec / Acceptance Criteria:** Read `tasks/todo.md` lines `292-311` only.
- **Files Likely Touched:**
  - `apps/api/src/modules/settings/delivery-zones.service.ts`
  - `apps/api/src/modules/settings/settings.service.ts`
  - `apps/api/src/modules/settings/settings.controller.ts`
  - `apps/api/src/modules/settings/redirects.service.ts`
  - `apps/api/src/modules/settings/settings.module.ts` & `apps/api/src/app.module.ts`
- **Skills to Use:** `ruvlora-workflow`, `test-driven-development`, `incremental-implementation`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node is `23.5.0` (warnings about `>=26.0.0` are expected).
- `apps/api/jest.config.js` + `apps/api/jest-esm-transformer.cjs` are already configured for NestJS 12 ESM in Jest.
- Run focused API tests with: `pnpm --filter @ruvlora/api exec jest test/<spec>.spec.ts`
- Run API typecheck with: `pnpm --filter @ruvlora/api exec tsc --noEmit` (1 pre-existing `TS2375` error in `src/modules/auth/auth.service.ts:55` is unrelated).
- Rebuild `@ruvlora/shared` if shared schemas change: `pnpm --filter @ruvlora/shared build`.
- PowerShell 5.1 is the shell: chain commands with `; if ($?) { ... }`, not `&&`.

## End-of-Task Checklist

1. Verify tests & `tsc --noEmit` on new/modified files.
2. Check off Task 3.4 (and Phase 3 Checkpoint if ready) in `tasks/todo.md`.
3. Overwrite this `tasks/HANDOFF.md` for the next task (**Task 4.1**, after checking `ruvlora-workflow` UI screenshot rule).
4. Commit with Conventional Commits (`feat(api): ...`) and push to `dev`.
