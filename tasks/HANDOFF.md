# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-09):**
  - **R2.3 Redirects tab.** `/settings?tab=redirects`: `components/settings/redirects-tab.tsx` (From/To/Type/Hits/Active, add/edit `Modal`, delete confirm). Shared `schemas/redirects.ts`: `RedirectInputSchema` (source starts with `/`, target `/…` or `http(s)://`, no self-loop ignoring trailing slash) + `RedirectPatchSchema` (no defaults, so PATCH never resets fields). `RedirectsService` now rejects 2-hop loops (A->B when B->A exists, inactive rules included) on create and update, loads the row on update (404 first) and maps a duplicate source to 409. Live-checked on :4100 with a seeded manager: create/loop 400/self-loop 400/resolve/toggle/delete OK. Longer chains (A->B->C->A) are not checked (`shortcut:` comment). Resolve increments `hitCount`, so R5.3's cached proxy will undercount hits.
  - **R2.2 Delivery Zones tab.** `/settings?tab=delivery`: `components/settings/delivery-zones-tab.tsx` (table: charge, coverage, days, active switch; edit `Modal` for charge/coverage/days). Name is read-only on purpose (`zoneKindForZoneName` matches addresses by it). `DeliveryZonesService.updateZone` now runs in a transaction and returns 400 when deactivating the last active zone (`FOR UPDATE` on active rows). Client helpers + tests in `admin-settings-client`. Owner live check not done.
  - **R2.1 Settings shell + General tab.** `/settings` (owner only; others `router.replace('/')`), `?tab=` tabs from `SETTINGS_TABS` in `lib/admin-settings-client.ts` (add Delivery/Redirects/SEO there), `components/settings/general-form.tsx` (shared-schema inline errors, logo via `MediaPickerModal` folder `brands`, sticky Save). General is read from `/settings/public` so staff get it too; invoices (A4 + thermal) now print store name/email/address from it (`invoiceStoreFrom`: invoice address, else store address, else built-in). Owner live save NOT done (needs owner two-factor); live manager login on :4000 returned 400 (Turnstile), 403 covered by R1.1 Jest. Admin 435 tests, build OK.
  - **Checkpoint R1 passed.** All suites green, typecheck + lint clean.
  - **R1.3 polite blocked checkout.** `AntiFraudService.checkBlocklist`: stored reason -> "Order cannot be placed: <reason>"; empty reason -> "We couldn't place this order online. Please call us at <phone>…", phone = `general.supportPhone` from `site_settings`, fallback `+8801751832763` (footer). Shown via the existing checkout toast. Tests in `anti-fraud.service.spec.ts`.
  - **R1.2 `fetchSiteContent` + `site-settings` revalidation.** `frontend/web/src/lib/site-content.ts`: React-`cache`d fetch of `/settings/public` (`tags: ['site-settings'], revalidate: 300`, 3.5 s timeout), each key re-parsed with `SITE_CONTENT_SCHEMAS`; API down/non-object -> `null`, bad key -> omitted. `/api/revalidate` allows `site-settings`; `SettingsService.upsertSetting` POSTs it after the transaction commits (fire-and-forget, needs `REVALIDATE_SECRET`). Nothing calls `fetchSiteContent` yet (R2/R3 wire components). Tests `site-content.spec.ts`, `revalidate-route.spec.ts`, `settings.service.spec.ts`.
  - **R1.1 (earlier today):** shared site-content schemas, `PUT /settings/admin/:key` key map + roles + `audit_logs`, `GET /settings/public` allow-list. Old keys `branding`/`tracking` gone. Popup `couponCode` only format-checked (exists/active is R3.6a).
  - Earlier today: Banners page/API, storefront hero from banners (5.6a/b), fraud check FC-6..12. **Before merging to `main`:** create the 3 hero banners in prod admin first or the prod hero disappears.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** Checkout's 403 shows the admin's block reason to the shopper — keep? Coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports exports the selected tab's orders.
- **Note:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg` (reuse All Products components). Many `[ ]` boxes in `tasks/todo.md` are stale; check code/git first. `frontend/web/public/logo/Ruvlora-Logo-2.png` is an untracked owner file, left alone.

## Next Task

**Re-plan 2026-12-09:** all remaining work is **Phase R** in `tasks/plan.md` (decisions, coding constraints, perf budgets, security, tests, CI/CD) and `tasks/todo.md` (36 tasks, top of file). Old 4.7a/b, 5.6c/d, 5.7.3c/d, Phase 6 are marked superseded.

1. **[ ] Next: R2.4** SEO & tracking tab (`tasks/todo.md` R2 section). Owner: on dev, save Settings > General once and change a zone charge, then place a test order to confirm.
2. **Owner answered Q1–Q7 (2026-12-09)**, recorded in `plan.md` R.9: Hero Badges = Our Services pillars; Product Reviews includes manual entry for real customers (needs the R.10 `reviews` schema go-ahead at R4.1); Homepage = show/hide/reorder/rename; popups follow non-intrusive best practice; Claude designs policy pages + drafts policy text from competitor research (owner confirms facts); Vercel only; blocked checkout shows the reason or a polite general message (R1.3).
3. **[ ] Owner:** Sales Report + fraud-check Checkpoint C; prod banners before merging to `main`.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; R2.4: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:frontend-ui-engineering`, `/agent-skills:security-and-hardening` (CSP); security-touching tasks (R4.1, R5.3): `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after. A long-running admin `next dev` can serve stale SSR modules; restart it.
- Tailwind v4: never `[var(--...)]`; sorts `min-[…]:` before `sm:`; use container queries inside a column. Tiptap needs `immediatelyRender: false`.
- Git Bash rewrites `/path` args for node; prefix with `MSYS_NO_PATHCONV=1`. Python `open(..., 'w')` writes CRLF; run prettier after scripted edits. commitlint rejects a sentence-case subject.
