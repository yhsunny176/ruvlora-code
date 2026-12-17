# Ruvlora — Claude Code Guide

Multi-brand fragrance e-commerce for Bangladesh. **BDT only, Cash on Delivery only.** Read `tasks/HANDOFF.md` first every session and `CONSTRAINTS.md` before writing code (do not weaken it to make a change pass), then `PRODUCT.md`, `DESIGN.md`, `spec/SPEC-architecture.md` as needed.

## Layout (pnpm + Turbo monorepo)

| Path              | What                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------- |
| `frontend/web`    | Storefront, Next 16, port 3000                                                                |
| `frontend/admin`  | Admin panel, Next 16, port 3001                                                               |
| `backend/api`     | NestJS + Drizzle + Postgres (Supabase)                                                        |
| `packages/shared` | Zod schemas / types, built with tsup. After editing run `pnpm --filter @ruvlora/shared build` |

Where things live: DB schema `backend/api/src/database/schema`, migrations `backend/api/src/database/migrations`, shared Zod `packages/shared/src/schemas`, admin product editor `frontend/admin/src/components/products/`, ADRs `docs/decisions`, deploy docs `docs/`.

## Commands

- Root: `pnpm dev | lint | typecheck | test | build`, full gate `pnpm ci:check`.
- Tests: Vitest in web/admin/shared (`pnpm exec vitest run`), Jest in api (`pnpm test`). E2E: `pnpm --filter web exec playwright test`.
- DB (in `backend/api`): `pnpm db:generate` then `pnpm db:migrate`.

## Workflow: plan -> build -> test -> ship

1. **Plan.** Read `tasks/HANDOFF.md` and the referenced `tasks/todo.md` range. Use the `agent-skills:*` skills listed in `SKILLS.md` (spec-driven, planning, incremental, TDD, frontend-ui-engineering). Slices of at most 5 files.
   **Ask first** before: DB schema changes, new dependencies outside the approved stack, changes to the order state machine.
2. **Build.** Thin vertical slices. Zod at every API boundary. Logic changes are test-first.
3. **Test.** Typecheck, tests and prettier/eslint for every touched package must pass. Report failures honestly; do not weaken or skip tests.
4. **Ship — do it without being asked** (rules in `.claude/skills/ruvlora-workflow/SKILL.md`):
   - Overwrite `tasks/HANDOFF.md` (under 40 lines) before committing. Always include a "Skills to Use" line instructing the next session to invoke the relevant `/agent-skills:*` skills for the next task.
   - Conventional Commits `type(scope): subject`; scopes `web admin api db shared infra deps seo`.
   - Stage only the files for the task, commit, push to `dev`. Husky runs lint-staged and commitlint; never use `--no-verify`.
   - Finish with `git status -sb` clean and in sync with `origin/dev` before starting the next task.

## Automate, don't hand off

Do everything that can be done from the terminal: apply migrations to the dev DB, rebuild `packages/shared`, fix git state, push. Only ask the user for decisions or credentials.

## Hard rules

- Stock changes happen in a transaction with `SELECT ... FOR UPDATE`; order status changes are logged in `order_status_history`.
- Never commit `.env` or secrets; document new vars with dummy values in `.env.example`. Never expose the Supabase service-role key to a frontend.
- No raw unparsed HTML rendering.

## Frontend rules

- **Tailwind v4:** never `[var(--...)]` brackets for tokens; use `@theme` utilities (`GEMINI.md`).
- **Design:** if the user supplied screenshots, match them exactly. If none exist, ask before inventing a design. Tokens and motion rules are in `DESIGN.md`.
- **Storefront:** each desktop section task is followed by a `-r` responsive task (320/640/768/1024/1280, 1440 max).
- **Motion:** restrained GSAP + Lenis per `DESIGN.md` section 5 and ADR-002; honor `prefers-reduced-motion`.
- **Tiptap:** pass `immediatelyRender: false`.

## Environment quirks (Windows)

- PowerShell 5.1 has no `&&`; the Bash tool also works.
- Node 26, pnpm 12.21.
- `core.autocrlf=true` causes phantom "modified" files with no diff; fix with `git add --renormalize <files>`.
- `agent-skills/` is locally excluded via `.git/info/exclude`; do not commit it.
- R2: `CLOUDFLARE_R2_PUBLIC_DOMAIN` is hostname-only in `backend/api/.env`; `NEXT_PUBLIC_MEDIA_URL` includes `https://` in the frontends.
- Known pre-existing lint error: `frontend/admin/test/env.spec.ts` (type-only import).
