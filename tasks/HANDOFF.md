# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-09):**
  - **R3.5b Homepage sections.** Shared `DEFAULT_HOMEPAGE_SETTINGS` (enum order, visible, title null). Web `lib/home-layout.ts` `resolveHomeSections()` (saved order wins, unmentioned sections appended visible) + `fetchHomeSections()`; `(home)/page.tsx` renders sections in that order via a switch, hero always first; hidden sections skip their fetch (`fetchHomeCatalog(options, include)`, marquee, promotion). Titles rename best_selling/seasonal/men/women only (`BestSellingSection` got a `title` prop). Empty store shows "coming soon" in place of the first visible product section. `reviews` renders nothing until R4.3. Admin `/content/homepage`: `components/content/homepage-editor.tsx` (@dnd-kit, Switch, title input with built-in placeholder) + `lib/admin-homepage-client.ts`. Web 272 / admin 466 tests. Live: storefront default order OK; owner save NOT done (needs admin login).
  - **R3.5a Promotion banner.** `lib/hero-banners.ts` now shares `fetchLiveBanners(location)`; `fetchPromotionBanners()` maps title -> heading, button/link (built-in CTA when unset), desktop/mobile image (`<picture>` below lg), alt. Home page: null (API down) -> built-in section, [] -> hidden, else first live. Banners have no body text, so the description stays built-in. Dev DB seeded: promotion banner 'Scent for Everyone' on R2 (`banners/656926c6-…-full.webp`) via a one-off Nest app-context script (MediaService + BannersService). **Prod needs the same banner created in admin before merging to `main`.** Web 268 tests.
  - **R3.4 Hero Badges.** Shared `DEFAULT_HERO_BADGES_SETTINGS` (the 4 built-in Our Services pillars) and `HeroBadgesSettingsSchema` now needs **1–4** items (API validates with it too). Web `lib/site-content.ts` `fetchHeroBadges()` (saved list wins whole; none/invalid/API down -> default); `OurServicesSection` takes shared items (`icon/title/text`, icons may repeat, keyed by index); home page passes `pillars={heroBadges}`. Admin `/content/hero-badges`: `components/content/hero-badges-form.tsx` (@dnd-kit rows: icon select, title ≤40, text ≤120, remove, add max 4) + `lib/admin-hero-badges-client.ts`. Web 266 / admin 462 / shared 164 tests. Live: storefront renders 4 badges; owner save NOT done (needs admin login).
  - **R3.2 Footer & Contact.** Shared `DEFAULT_FOOTER_SETTINGS`; web footer is an async server component (GSAP in `footer-reveal.tsx`). Page tests that render a page synchronously must `vi.mock('@/components/layout/footer')`. Admin `/content/footer-contact` tabs General + Policy Pages.
  - **R3.1b–d Policy pages.** Admin editor, storefront `app/(content)/[slug]` (leading blockquote = "At a glance" box), drafts in `docs/policy-drafts/*.md` seeded unpublished on dev (`db:seed:policy-drafts`). Owner replaces `[CONFIRM]` markers then publishes. Privacy: lawyer to check PDPO 2025 vs Supabase Singapore.
  - **Before merging to `main`:** create the 3 hero banners + 1 promotion banner in prod admin first or those sections fall back/disappear.
- **Admin content editor pattern** (footer/menu/badges): shared `DEFAULT_*` + `*SettingsSchema`; admin client `fetch*` reads `/settings/public`, saves `PUT /settings/admin/<key>` (revalidates `site-settings`); web reads via `fetchSiteContent()`.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`; then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Test admin: `pnpm --filter @ruvlora/api db:seed:test-admin`.
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** Checkout's 403 shows the admin's block reason — keep? Coupon use back on cancel/return? Per-customer coupon limits need a schema change. Two-factor reset for other admins needs an admin-users page. Dashboard: confirm Download Reports exports the selected tab's orders.
- **Note:** every admin table page must match `ruvlora-design/admin-panel/all-products.jpg`. Many `[ ]` boxes in `tasks/todo.md` are stale; check code/git first. `frontend/web/public/logo/Ruvlora-Logo-2.png` is an untracked owner file, left alone.

## Next Task

All remaining work is **Phase R** in `tasks/plan.md` and `tasks/todo.md` (top of file).

1. **[ ] Next: R3.6a** Popup Ads admin (`tasks/todo.md` "Task R3.6a"), then R3.6b storefront popup.
2. Checkpoints R2 (owner walkthrough) and R3 (owner fills policy `[CONFIRM]` markers, publishes) open. Owner answers Q1–Q7 are in `plan.md` R.9.
3. **[ ] Owner:** Sales Report + fraud-check Checkpoint C; prod banners before merging to `main`; live save checks for footer/menu/badges/homepage.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; R3.6a: `/agent-skills:frontend-ui-engineering`, `/agent-skills:test-driven-development`, `/agent-skills:incremental-implementation`; security-touching tasks (R4.1, R5.3): `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Admin Vitest runs in `node` (no jsdom): stub `window` with `vi.stubGlobal` for browser-only helpers.
- `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after. A long-running admin `next dev` can serve stale SSR modules; restart it.
- Tailwind v4: never `[var(--...)]`; sorts `min-[…]:` before `sm:`; use container queries inside a column. Tiptap needs `immediatelyRender: false`.
- Git Bash rewrites `/path` args for node; prefix with `MSYS_NO_PATHCONV=1`. Python `open(..., 'w')` writes CRLF; run prettier after scripted edits. commitlint rejects a sentence-case subject.
