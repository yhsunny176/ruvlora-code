# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-09):**
  - **R1.1 Site-content schemas + settings key map + audit log.** `packages/shared/src/schemas/site-content.ts`: one Zod schema per key (`general`, `seo` (incl. GA4/GTM/Meta Pixel, OG image), `footer`, `menu`, `hero_badges`, `homepage`, `popups`, `featured_reviews`), `safeLinkSchema`/`isSafeLink` (banners now reuse it), `SITE_CONTENT_SCHEMAS`, `OWNER_ONLY_SITE_CONTENT_KEYS`, `PUBLIC_SITE_CONTENT_KEYS`. `SettingsService.upsertSetting(key, value, actor, ip)`: `fraud_check` -> 403, unknown key -> 400, manager on `general`/`seo` -> 403, whole-value parse (PUT = full replace) -> 400 field errors, then `FOR UPDATE` + upsert + `audit_logs` (`settings.update`, before/after, IP) in one transaction. `GET /settings/public` now returns `{ [key]: value }` only for allow-listed keys that parse (invalid -> omitted + warn). **Old keys `branding`/`tracking` are gone** (no frontend read them); any old `seo` row on dev that does not match the new shape is simply omitted. Tests `backend/api/test/settings.service.spec.ts`. Not smoke-tested on a live API yet (Checkpoint R1).
  - Popup `couponCode` is only format-checked; "must exist and be active" belongs to R3.6a.
  - Earlier today: Banners page/API, storefront hero from banners (5.6a/b), fraud check FC-6..12. **Before merging to `main`:** create the 3 hero banners in prod admin first or the prod hero disappears.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** Checkout's 403 shows the admin's block reason to the shopper — keep? Coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports exports the selected tab's orders.
- **Note:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg` (reuse All Products components). Many `[ ]` boxes in `tasks/todo.md` are stale; check code/git first. `frontend/web/public/logo/Ruvlora-Logo-2.png` is an untracked owner file, left alone.

## Next Task

**Re-plan 2026-12-09:** all remaining work is **Phase R** in `tasks/plan.md` (decisions, coding constraints, perf budgets, security, tests, CI/CD) and `tasks/todo.md` (36 tasks, top of file). Old 4.7a/b, 5.6c/d, 5.7.3c/d, Phase 6 are marked superseded.

1. **[ ] Next: R1.2** (`tasks/todo.md` lines 34-46): storefront `fetchSiteContent` + `site-settings` revalidation (settings service POSTs `/api/revalidate?tag=site-settings` after each write, banners pattern). Then R1.3, Checkpoint R1 (smoke `GET /settings/public` on :4000), R2 Settings page, R3.1 policy pages.
2. **Owner answered Q1–Q7 (2026-12-09)**, recorded in `plan.md` R.9: Hero Badges = Our Services pillars; Product Reviews includes manual entry for real customers (needs the R.10 `reviews` schema go-ahead at R4.1); Homepage = show/hide/reorder/rename; popups follow non-intrusive best practice; Claude designs policy pages + drafts policy text from competitor research (owner confirms facts); Vercel only; blocked checkout shows the reason or a polite general message (R1.3).
3. **[ ] Owner:** Sales Report + fraud-check Checkpoint C; prod banners before merging to `main`.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; R1.2/R1.3: `/agent-skills:test-driven-development`, `/agent-skills:incremental-implementation`; R2/R3 UI: add `/agent-skills:frontend-ui-engineering`; security-touching tasks (R4.1, R5.3): `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after. A long-running admin `next dev` can serve stale SSR modules; restart it.
- Tailwind v4: never `[var(--...)]`; sorts `min-[…]:` before `sm:`; use container queries inside a column. Tiptap needs `immediatelyRender: false`.
- Git Bash rewrites `/path` args for node; prefix with `MSYS_NO_PATHCONV=1`. Python `open(..., 'w')` writes CRLF; run prettier after scripted edits. commitlint rejects a sentence-case subject.
