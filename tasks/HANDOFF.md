# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-09):**
  - **R4.2 Storefront reviews wiring.** PDP server-loads `fetchProductReviews(slug)` (`lib/catalog-api.ts`, first 20, tags `reviews`, `reviews:<slug>`, 60 s revalidate); block shows whenever the call succeeds (empty state "No reviews yet" + CTA), hidden on API failure. Header shows API `average` + total; card shows first name, city, "Verified purchase", Dhaka date. Form (`product-review-form.tsx`) = name/city/1–5 stars/comment/optional phone + Turnstile, posts via `lib/reviews-client.ts` (`ReviewSubmitSchema`), then "Thanks — your review will appear after approval." No local insert; `ProductDetail.reviews` + fixture reviews removed. Web 292 tests. Live GET + 400 shape checked on :4100; full submit -> approve -> visible browser check **not yet done** (do it with R4.3).
  - **R4.1 Reviews API.** Owner approved migration `0017` (applied to dev DB; **prod needs `db:migrate` before merge**): `reviews` gets `city`, `source` (`customer|admin`, check), `customer_id` (FK set null), `created_by` (admin FK set null). Shared `schemas/reviews.ts` (`ReviewSubmitSchema` name ≤60/city ≤40/rating 1–5/comment ≤1000/optional phone -> 01…/turnstile; public + admin schemas). API `modules/reviews/`: public `GET|POST /catalog/products/:slug/reviews` (POST 202 pending, Turnstile -> 403, throttle 5/h -> 429; GET approved only, first name + city, `average`); admin `GET|POST /admin/reviews`, `PATCH /:id/status`, `DELETE /:id`, all audit-logged. Manual entry needs an existing customer (400 otherwise), saved approved with `createdBy`; list joins author name. Verified purchase computed server-side (`hasDeliveredPurchase`: delivered order with the product by customer id or any phone spelling). API 505 / shared 169 tests. Live smoke on :4100 done, test row removed.
  - **R3.6b popup** done; homepage Perf ~70 is JS weight; white-on-gold buttons remain in checkout, PDP, cart drawer.
  - **Before merging to `main`:** run migration 0017 on prod; create the 3 hero banners + 1 promotion banner in prod admin.
- **Admin content editor pattern** (footer/menu/badges): shared `DEFAULT_*` + `*SettingsSchema`; admin client `fetch*` reads `/settings/public`, saves `PUT /settings/admin/<key>` (revalidates `site-settings`); web reads via `fetchSiteContent()`.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** Checkout's 403 shows the admin's block reason — keep? Coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports exports the selected tab's orders.
- **Note:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg`. Many `[ ]` boxes in `tasks/todo.md` are stale; check code/git first. `frontend/web/public/logo/Ruvlora-Logo-2.png` is an untracked owner file, left alone.

## Next Task

All remaining work is **Phase R** in `tasks/plan.md` and `tasks/todo.md` (top of file).

1. **[ ] Next:** R4.3 admin Product Reviews moderation + manual entry (needs customer picker; table must match `all-products.jpg`), then live submit -> approve -> visible on PDP; then R4.4 featured reviews.
2. Checkpoints R2 (owner walkthrough) and R3 (owner fills policy `[CONFIRM]` markers, publishes) open. Owner answers Q1–Q7 in `plan.md` R.9.
3. **[ ] Owner:** Sales Report + fraud-check Checkpoint C; prod banners + migration 0017 before `main`; live save checks for footer/menu/badges/homepage.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; R4.3: `/agent-skills:frontend-ui-engineering`, `/agent-skills:test-driven-development`, `/agent-skills:incremental-implementation`; R4.4: `/agent-skills:frontend-ui-engineering`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after. A long-running admin `next dev` can serve stale SSR modules; restart it.
- Tailwind v4: never `[var(--...)]`; sorts `min-[…]:` before `sm:`; use container queries inside a column. Tiptap needs `immediatelyRender: false`.
- Git Bash rewrites `/path` args for node; prefix with `MSYS_NO_PATHCONV=1`. Python `open(..., 'w')` writes CRLF; run prettier after scripted edits. commitlint rejects a sentence-case subject.
- Ad-hoc dev-DB scripts: the Supabase session pooler (:5432) hits max clients while API/dev servers run; use :6543 (transaction mode). Playwright browsers aren't installed; launch with `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
