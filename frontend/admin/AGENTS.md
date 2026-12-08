<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Ruvlora Admin Panel — agent notes

Admin panel for the Ruvlora fragrance store (Next 16, port 3001). Repo-wide rules live in the root `CLAUDE.md`; read `tasks/HANDOFF.md` first. BDT only, Cash on Delivery only.

## Commands (run from this directory)

- Dev: `pnpm dev` (port 3001). Tests: `pnpm exec vitest run`. Typecheck: `pnpm exec tsc --noEmit -p .`.
- After editing `packages/shared`, rebuild it: `pnpm --filter @ruvlora/shared build`.

## Where things live

- Product editor: `src/components/products/`. Orders and manual orders: `src/components/orders/` (`manual/`), helpers in `src/lib/manual-order.ts` and `src/lib/order-edit.ts`.
- Sales reports: `src/components/reports/`, exports in `src/lib/sales-report-export.ts`.
- Shared Zod schemas and types come from `@ruvlora/shared`; validate at every API boundary.

## Rules

- Every admin table page must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components.
- Tailwind v4: never `[var(--...)]` brackets for tokens; use `@theme` utilities. Use container queries (`@container`, `@3xl:`) for layout inside a column.
- Tiptap editors need `immediatelyRender: false`. No raw unparsed HTML rendering.
- Delivery zones follow district + area via `zoneForDistrict` (Inside Dhaka / Sub Dhaka / Outside Dhaka); never let an admin pick a zone by hand.
- Logic changes are test-first; do not weaken or skip tests.

## Quirks

- Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `next-env.d.ts`; `git checkout` it afterwards.
- A long-running `next dev` can serve stale SSR modules ("x is not a function"); restart it.
- Known pre-existing lint error: `test/env.spec.ts` (type-only import).
