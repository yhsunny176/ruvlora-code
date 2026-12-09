# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-09):**
  - **R4.3 Product Reviews moderation.** `/content/product-reviews` (static route over the `[page]` placeholder): Pending/Approved/Rejected count cards + tabs with counts (1-row list calls), table per `all-products.jpg` (checkbox, product, stars + number, excerpt, name/city, Verified + Source chips "Website"/"Added by <admin>", date), row approve/reject/delete (delete confirms), floating bulk bar Approve/Reject. "Add review" `Modal`: customer + product **dropdown comboboxes** (open on focus, type to filter, arrows/Enter; customers = those with orders, sorted by order count, first 50; products = published, first 50; city prefilled from latest-order district; API also 400s "This customer has no orders"), 1–5 stars, city, comment; helper "Only for feedback a real customer gave you." Files: `lib/admin-reviews-client.ts`, `components/reviews/{reviews-table,add-review-dialog}.tsx`, test `admin-reviews.spec.tsx`. API: `/admin/reviews` now **owner/manager only** (was any role); create/status/delete POST storefront `/api/revalidate?tag=reviews`. Admin 484 / API 507 tests. **Live verified** on :4100 via a throwaway Playwright run: submit -> pending row -> approve -> visible on PDP; manual add -> Approved "Added by …"; test rows deleted. Stars use `btn-yellow` (admin `gold` token is white); the running admin `next dev` served stale CSS without the new star utilities, restart it to see yellow stars.
  - **R4.2 Storefront reviews wiring** and **R4.1 Reviews API** done (migration `0017`; **prod needs `db:migrate` before merge**).
  - **R3.6b popup** done; homepage Perf ~70 is JS weight; white-on-gold buttons remain in checkout, PDP, cart drawer.
  - **Before merging to `main`:** run migration 0017 on prod; create the 3 hero banners + 1 promotion banner in prod admin.
- **Admin content editor pattern** (footer/menu/badges): shared `DEFAULT_*` + `*SettingsSchema`; admin client `fetch*` reads `/settings/public`, saves `PUT /settings/admin/<key>` (revalidates `site-settings`); web reads via `fetchSiteContent()`.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** Checkout's 403 shows the admin's block reason — keep? Coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports exports the selected tab's orders.
- **Note:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg`. Many `[ ]` boxes in `tasks/todo.md` are stale; check code/git first. `frontend/web/public/logo/Ruvlora-Logo-2.png` is an untracked owner file, left alone.

## Next Task

All remaining work is **Phase R** in `tasks/plan.md` and `tasks/todo.md` (top of file).

1. **[ ] Next:** R4.4 Featured Reviews (`/content/reviews` picks up to 6 approved reviews -> homepage testimonials strip; needs a `featured_reviews` store: ask owner before any schema change, or keep it in `site_settings` like the other CMS keys), then Checkpoint R4.
2. Checkpoints R2 (owner walkthrough) and R3 (owner fills policy `[CONFIRM]` markers, publishes) open. Owner answers Q1–Q7 in `plan.md` R.9.
3. **[ ] Owner:** Sales Report + fraud-check Checkpoint C; prod banners + migration 0017 before `main`; live save checks for footer/menu/badges/homepage.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; R4.4: `/agent-skills:frontend-ui-engineering`, `/agent-skills:test-driven-development`, `/agent-skills:incremental-implementation`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after. A long-running admin `next dev` can serve stale SSR modules; restart it.
- Tailwind v4: never `[var(--...)]`; sorts `min-[…]:` before `sm:`; use container queries inside a column. Tiptap needs `immediatelyRender: false`.
- Git Bash rewrites `/path` args for node; prefix with `MSYS_NO_PATHCONV=1`. Python `open(..., 'w')` writes CRLF; run prettier after scripted edits. commitlint rejects a sentence-case subject.
- Ad-hoc dev-DB scripts: the Supabase session pooler (:5432) hits max clients while API/dev servers run; use :6543 (transaction mode). Playwright browsers aren't installed; launch with `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
