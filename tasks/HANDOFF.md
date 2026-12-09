# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-09):**
  - **Checkpoint R4 (live, partial).** Via API `:4100`: manual review (auto-approved, Verified) -> featured -> strip rendered on `:3000` at 320/768/1440, no overflow -> rejected -> `/reviews/featured` `[]`. **Bug fixed:** web `/api/revalidate` rejected tag `reviews` (400, silent), so moderation never cleared the storefront cache (PDP + strip stayed up to 300 s). Test review deleted, picks reset to `[]`. Still to confirm: after restarting web `next dev` (it served the old route), reject -> strip leaves immediately. Single featured card sits left under a centered title on desktop (owner call).
  - **R4.4 Featured Reviews.** Picks live in `site_settings.featured_reviews` (`{ reviewIds: uuid[] <= 6 }`, no schema change). API `GET /reviews/featured` (public) returns picks still `approved`, in saved order. Web `fetchFeaturedReviews()` (tags `reviews` + `site-settings`) -> `components/home/testimonials-section.tsx` in the homepage `reviews` slot (hidden when empty; title from the Homepage editor). Admin `/content/reviews`: approved reviews (newest 100) in `ReviewsTable` (row actions/select-all now optional), picks listed first, "n of 6 featured", Save; >6 toasts. Tests: API 511, web 296, admin 487. Live: `:4000/reviews/featured` -> `[]`; the pick -> homepage flow was **not** clicked through live.
  - **R4.3 Product Reviews moderation** done (`/content/product-reviews`, owner/manager only).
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

1. **[ ] Next:** R5 SEO (R5.1 metadata helper + JSON-LD). First, with web dev restarted, recheck reject -> strip leaves at once (closes Checkpoint R4).
2. Checkpoints R2 (owner walkthrough) and R3 (owner fills policy `[CONFIRM]` markers, publishes) open. Owner answers Q1–Q7 in `plan.md` R.9.
3. **[ ] Owner:** Sales Report + fraud-check Checkpoint C; prod banners + migration 0017 before `main`; live save checks for footer/menu/badges/homepage.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; R5: `/agent-skills:spec-driven-development`, `/agent-skills:test-driven-development`, `/agent-skills:incremental-implementation`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after. A long-running admin `next dev` can serve stale SSR modules; restart it.
- Tailwind v4: never `[var(--...)]`; sorts `min-[…]:` before `sm:`; use container queries inside a column. Tiptap needs `immediatelyRender: false`.
- Git Bash rewrites `/path` args for node; prefix with `MSYS_NO_PATHCONV=1`. Python `open(..., 'w')` writes CRLF; run prettier after scripted edits. commitlint rejects a sentence-case subject.
- Ad-hoc dev-DB scripts: the Supabase session pooler (:5432) hits max clients while API/dev servers run; use :6543 (transaction mode). Playwright browsers aren't installed; launch with `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
