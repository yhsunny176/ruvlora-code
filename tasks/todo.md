# Task List: Multi-Brand Perfume E-Commerce (Bangladesh Market)

Source plan: [tasks/plan.md](./plan.md)  
Source spec: [spec/SPEC-architecture.md](../spec/SPEC-architecture.md)  
Conventions: Conventional Commits 1.0.0 (`<type>(<scope>): <subject>`)

---

## Phase R: Remaining Work to Launch (re-plan 2026-12-09) — AUTHORITATIVE

Plan, budgets, security and test rules: [plan.md § Phase R](./plan.md#phase-r-remaining-work-to-launch-re-plan-2026-12-09). Supersedes the unchecked old tasks 4.7a/b, 5.6c/d, 5.7.3c/d and Phase 6 further down this file (kept for history).

**Definition of Done (every task):** typecheck + tests + eslint/prettier pass for every touched package; new logic has tests; live smoke at 1440 + 375 when UI changes; `HANDOFF.md` updated; Conventional Commit pushed to `dev`.

Shared verification commands: API `pnpm --filter @ruvlora/api exec jest <spec>`; admin/web/shared `pnpm --filter <pkg> exec vitest run <spec>`; builds `pnpm --filter @ruvlora/<pkg> build`; after shared edits `pnpm --filter @ruvlora/shared build`.

---

### R1 — Settings foundation

#### Task R1.1: Site-content schemas, settings key map and audit log

**Description:** Add `packages/shared/src/schemas/site-content.ts` with one Zod schema per settings key (`general`, `seo`, `footer`, `menu`, `hero_badges`, `homepage`, `popups`, `featured_reviews`) plus a shared `safeLinkSchema` (`/path` or `https://`; reuse the banner rule). `PUT /settings/admin/:key` validates against a key->schema map (unknown key -> 400), owner-only for `general`/`seo`, owner+manager for content keys, and writes `audit_logs` (actor, before/after, IP) in the same transaction. `GET /settings/public` returns only public keys, each re-parsed (invalid stored value -> that key omitted, logged).

**Acceptance criteria:**

- [x] Unknown key or invalid body -> 400 with field errors; `javascript:` links rejected.
- [x] Manager cannot write `general`/`seo` (403); every write has an `audit_logs` row.
- [x] Public read never returns admin-only keys.

**Verification:** Jest `settings.service.spec.ts` (key map, roles, audit, public filtering); `pnpm --filter @ruvlora/shared build`.

**Dependencies:** None · **Files:** `packages/shared/src/schemas/site-content.ts`, `packages/shared/src/index.ts`, `backend/api/src/modules/settings/settings.{controller,service}.ts`, `backend/api/test/settings.service.spec.ts` · **Scope:** M

#### Task R1.2: Storefront `fetchSiteContent` + `site-settings` revalidation

**Description:** `frontend/web/src/lib/site-content.ts` fetches `/settings/public` once per request (`tags: ['site-settings'], revalidate: 300`), parses with the shared schemas, returns `null` on failure (components then use their built-in constants). Allow tag `site-settings` in `/api/revalidate`; the settings service POSTs it after every write (banners pattern).

**Acceptance criteria:**

- [x] API down -> `null`; malformed key -> that key `undefined`, others intact.
- [x] A settings write triggers exactly one revalidation call.

**Verification:** Vitest `site-content.spec.ts`, `revalidate-route.spec.ts`; Jest assertion on the revalidate call.

**Dependencies:** R1.1 · **Files:** `frontend/web/src/lib/site-content.ts`, `frontend/web/src/app/api/revalidate/route.ts`, tests, `settings.service.ts` · **Scope:** S

#### Task R1.3: Polite blocked-checkout message (Q7)

**Description:** `AntiFraudService` keeps showing the admin's reason when one is stored; when it is empty the shopper sees a polite general message instead of "Suspicious order activity detected": "We couldn't place this order online. Please call us at <support phone from settings> and we'll help you complete it." Checkout shows it in the existing error banner.

**Acceptance criteria:**

- [x] Reason present -> "Order cannot be placed: <reason>"; reason empty -> the polite message with the support phone (fallback: footer phone constant).

**Verification:** Jest `anti-fraud.service.spec.ts` (both branches).

**Dependencies:** R1.1 · **Files:** `anti-fraud.service.ts`, its spec · **Scope:** XS

#### Checkpoint R1

- [x] All suites green; `GET /settings/public` smoke-tested on :4000; no storefront visual change yet. (2026-12-09: api 464, web 241, admin+shared green; typecheck+lint clean; public read 200 `{}`, unauth PUT 401.)

---

### R2 — Settings page (`/settings`, owner)

Layout (no screenshot): page header "Settings", tablist General · Delivery · Redirects · SEO & Tracking (`?tab=` in URL), each tab a bordered card form with a sticky Save bar; read-only view for manager where visible. Reuse `Input`, `Select`, `Switch`, `Modal`, `MediaPickerModal`.

#### Task R2.1: Settings shell + General tab

**Description:** `/settings` page with URL tabs; General = store name, logo (media picker), support phone/email, address, invoice address; invoice print reads the invoice address from settings.

**Acceptance criteria:**

- [x] Owner saves General; values reappear after reload; field errors inline. (2026-12-09: unit + build; owner live save still to do, needs owner two-factor)
- [x] Manager/staff are redirected (sidebar already owner-only) and API returns 403.

**Verification:** Vitest client/form spec; admin build; live save on dev DB + revert.

**Dependencies:** R1.1 · **Files:** `app/(dashboard)/settings/page.tsx`, `components/settings/general-form.tsx`, `lib/admin-settings-client.ts`, test · **Scope:** M

#### Task R2.2: Delivery zones tab

**Description:** Table of the 3 tiers (Inside Dhaka, Sub-Dhaka, Outside Dhaka): charge ৳, coverage, delivery days, active; inline edit via `Modal`; uses existing zone API.

**Acceptance criteria:**

- [x] Changing a charge changes the checkout delivery fee for a new order. (2026-12-09: `orders.repository` reads the zone charge per order; owner live check still to do)
- [x] Cannot deactivate the last active zone (API 400 under `FOR UPDATE` lock, toast). Zone name is read-only: checkout matches addresses by it.

**Verification:** Vitest; live checkout fee check on dev.

**Dependencies:** R2.1 · **Files:** `components/settings/delivery-zones-tab.tsx`, client additions, test · **Scope:** S

#### Task R2.3: Redirects tab

**Description:** List (source -> target, 301/302, active, hits) with add/edit/delete; source must start with `/`, no self-loop or 2-hop loop (shared refinement + API check).

**Acceptance criteria:**

- [x] Create/edit/toggle/delete work; loops rejected with a clear message.
- [x] `GET /settings/redirects/resolve?path=` returns the new redirect.

**Verification:** Jest loop detection; Vitest form; manual resolve call.

**Dependencies:** R2.1 · **Files:** `components/settings/redirects-tab.tsx`, `redirects.service.ts`, specs · **Scope:** S

#### Task R2.4: SEO & tracking tab

**Description:** Title template (`%s | Ruvlora`), default meta description, default OG image (media picker), GA4 ID (`G-XXXX`), GTM ID (`GTM-XXXX`). Storefront root layout uses them (metadata defaults + `next/script` tags; CSP allows only Google tag hosts when an ID is set).

**Acceptance criteria:**

- [x] Invalid IDs rejected; empty ID -> no script rendered.
- [x] Storefront `<title>` follows the template after revalidation.

**Verification:** Vitest schema + layout metadata unit; build; `curl` home and check `<title>` / CSP header.

**Dependencies:** R2.1, R1.2 · **Files:** `components/settings/seo-tab.tsx`, `frontend/web/src/app/layout.tsx`, `frontend/web/next.config.ts`, test · **Scope:** M

#### Checkpoint R2

- [ ] Owner walkthrough on dev: General, Delivery, Redirects, SEO saved and visible.

---

### R3 — Content (owner + manager)

#### Task R3.1a: Policy pages API (`cms_pages`)

**Description:** Admin CRUD `/admin/pages` (title, slug, Tiptap JSON, published, meta) and public `GET /pages/:slug` (published only). Slug unique, lowercase-kebab; content JSON validated by an allow-listed node schema. Revalidate tag `page:<slug>`.

**Acceptance criteria:**

- [x] Unpublished page -> 404 publicly; duplicate slug -> 409.
- [x] Disallowed node types (e.g. raw HTML, iframe) rejected.

**Verification:** Jest `cms-pages.spec.ts`.

**Dependencies:** R1.1 · **Files:** `backend/api/src/modules/content/pages.{controller,service,module}.ts`, shared schema, spec · **Scope:** M

#### Task R3.1b: Policy pages admin editor

**Description:** Footer & Contact page gets a "Policy pages" tab: list of pages + editor (`Modal` or full page) reusing the product Tiptap editor (`immediatelyRender: false`); seeds the 5 footer slugs as drafts on first open.

**Acceptance criteria:**

- [x] Owner/manager create, edit, publish/unpublish; SEO fields with counters.

**Verification:** Vitest client; admin build; live edit.

**Dependencies:** R3.1a · **Files:** `components/content/pages-tab.tsx`, `components/content/page-editor.tsx`, `lib/admin-pages-client.ts`, test · **Scope:** M

#### Task R3.1c: Storefront policy routes (reading-first design)

**Description:** `frontend/web/src/app/(content)/[slug]/page.tsx` renders published pages server-side with a whitelist Tiptap JSON -> React renderer; unknown/unpublished -> `notFound()`; `generateMetadata` from page meta. **Design (owner: no screenshot, design for an excellent reading feel):** storefront header/footer; title in Instrument Serif with a "Last updated <date>" line; a short **"At a glance"** summary box (3–5 bullets) at the top; body in a 680–720 px measure, 17–18 px text, 1.7 line height, generous heading spacing, numbered H2 sections with anchor links; **sticky "On this page" table of contents** on desktop (≥ 1024 px), collapsible on mobile; a closing **"Still have questions?"** card with phone/WhatsApp from settings; print-friendly CSS; only the standard fade-up motion.

**Acceptance criteria:**

- [x] All 5 footer links resolve once published; no raw HTML rendered anywhere.
- [x] Readable at 320–1440 px with no horizontal scroll; TOC links jump to sections and are keyboard accessible.
- [ ] Lighthouse SEO 100 and Accessibility ≥ 95 on a policy page.

**Verification:** Vitest renderer spec (each node, XSS attempts, heading anchors); web build; live check at 375/768/1440.

**Dependencies:** R3.1a · **Files:** route page, `components/content/rich-text.tsx`, `components/content/policy-layout.tsx`, `lib/cms-pages.ts`, tests · **Scope:** M

#### Task R3.1d: Policy text research and drafts

**Description:** Research the refund/returns, shipping, cancellation, privacy and terms pages of established perfume stores (Bangladeshi COD fragrance shops and international fragrance retailers) and write Ruvlora's own versions — original wording, never copied — fitted to Ruvlora's real operations: BDT, Cash on Delivery only, the 3 delivery zones with their charges and days, courier handover, the opened/used-perfume hygiene rule, damaged/wrong-item claim window, refund method (no payment gateway), cancellation before dispatch, data collected at checkout (name, phone, address, IP for fraud checks, courier fraud lookup), cookies/analytics, contact details. Every page gets an "At a glance" summary. Saved as **drafts** through the admin (R3.1b) with `[CONFIRM: …]` markers wherever a business fact (days, fees, windows) needs the owner. Sources listed in a research note.

**Acceptance criteria:**

- [x] 5 draft pages on dev with summaries, sections and `[CONFIRM]` markers; no copied text; sources in `docs/policy-research.md`.
- [ ] Owner confirms the facts before publishing (Checkpoint R3). Not legal advice; a lawyer's review is recommended.

**Verification:** Owner review; published pages render via R3.1c.

**Dependencies:** R3.1b · **Files:** `docs/policy-research.md`, draft seed script · **Scope:** M

#### Task R3.2: Footer & Contact editor + storefront footer

**Description:** Footer & Contact page (General tab): tagline, phone, address lines, social links (Facebook/Instagram/WhatsApp/TikTok), information links (label + `/path`), useful links. `StorefrontFooter` reads `footer` from `fetchSiteContent`, falls back to current constants.

**Acceptance criteria:**

- [x] Edit -> storefront footer updates after revalidation; links validated. (unit-tested; live owner save not done)
- [x] API down -> current hard-coded footer renders.

**Verification:** Vitest form + footer render spec (both paths); live check.

**Dependencies:** R1.2 · **Files:** `components/content/footer-form.tsx`, `frontend/web/src/components/layout/footer.tsx`, page wiring, tests · **Scope:** M

#### Task R3.3: Menu Manager _(Completed 2026-12-09)_

**Description:** Edit the top nav (label, link, order via `@dnd-kit` like Banners, visible) — max 10 items; the BRANDS mega-menu stays tied to its id. `MenuNavBar` + mobile drawer read `menu`.

**Acceptance criteria:**

- [x] Reorder/hide/rename reflected on desktop nav and mobile drawer.
- [x] Active-state highlighting still works for edited hrefs.

**Verification:** Vitest; live 1440 + 375.

**Dependencies:** R1.2 · **Files:** `components/content/menu-manager.tsx`, `menu-nav-bar.tsx`, mobile drawer, tests · **Scope:** M

#### Task R3.4: Hero Badges

**Description:** The 4 "Our Services" pillars (owner, Q1): icon from a fixed icon set, title ≤ 40, text ≤ 120, reorder. `OurServicesSection` reads `hero_badges`.

**Acceptance criteria:**

- [x] Exactly 1–4 badges; edits visible after revalidation; fallback to constants.

**Verification:** Vitest; live.

**Dependencies:** R1.2 · **Files:** `components/content/hero-badges-form.tsx`, `our-services-section.tsx`, tests · **Scope:** S

#### Task R3.5a: Promotion banner from Banners

**Description:** `PromotionBannerSection` reads the first live `promotion` banner (`GET /banners?location=promotion`, tag `banners`); seed the current `couple-holding-perfumes.webp` as that banner on dev via R2 upload (same script approach as the hero).

**Acceptance criteria:**

- [x] Promotion tab edits change the section; none live -> section hidden; API down -> built-in image.

**Verification:** Vitest `fetchPromotionBanner`; live.

**Dependencies:** none (Banners done) · **Files:** `lib/hero-banners.ts` (generalise), `promotion-banner-section.tsx`, `(home)/page.tsx`, test · **Scope:** S

#### Task R3.5b: Homepage sections

**Description:** Show/hide, reorder (drag like Banners) and rename the titles of the home sections (owner, Q3); product sources unchanged; the hero stays first. `(home)/page.tsx` renders sections from `homepage` config in order.

**Acceptance criteria:**

- [x] Hidden section not rendered (and its data not fetched); order respected.

**Verification:** Vitest page-config spec; live; Lighthouse unchanged.

**Dependencies:** R1.2 · **Files:** `components/content/homepage-editor.tsx`, `(home)/page.tsx`, `lib/home-layout.ts`, tests · **Scope:** M

#### Task R3.6a: Popup Ads admin (friendly control)

**Description:** `/content/popup-ads`, stored in the `popups` setting (max 10). Each popup: internal name, **desktop image + optional mobile image** (media picker with size guidance: desktop 1200×800, mobile 800×1000), optional headline/text, CTA label + link (`safeLinkSchema`), optional coupon code to display (must exist and be active), **pages** (home / shop / product pages / all except cart and checkout), **trigger** (after N seconds, default 8 · after 50 % scroll · exit intent on desktop), **frequency** (once per session / once per N days, default 7), **schedule** (start/end, Dhaka time), active switch, priority (drag order). Admin UX: list with thumbnails and Live/Scheduled/Expired/Inactive chips like Banners; editor with a **live preview** switch Desktop/Mobile showing exactly what shoppers will see; "Duplicate" action; short help text under every rule.

**Acceptance criteria:**

- [x] Owner/manager create, preview (desktop + mobile), schedule, reorder, duplicate, activate/deactivate, delete.
- [x] Invalid link, unknown coupon, end before start rejected with field errors.

**Verification:** Vitest schema/client/form; live at 1440 + 375.

**Dependencies:** R1.1 · **Files:** page, `components/content/popup-editor.tsx`, `components/content/popup-preview.tsx`, `lib/admin-popups-client.ts`, test · **Scope:** M

#### Task R3.6b: Storefront popup (non-intrusive)

**Description:** Client island loaded after idle by dynamic import (no cost to LCP). Rules from professional e-commerce practice: **at most one popup per visit**; only after the configured trigger (default 8 s); never on cart, checkout, order-success, login or account pages; **owner redesign: one image in an admin-chosen ratio (1:1, 4:5, 2:3, 3:2, 16:9) centred on every screen (≤ 720 × 480 px), gold button under it, no text fields**; clear ≥ 44 px close button, Esc and backdrop close; focus trap and focus return; `prefers-reduced-motion` -> no animation; closing or clicking the CTA starts the frequency cap (`localStorage`, no cookies, no personal data); image lazy with width/height.

**Acceptance criteria:**

- [x] Eligibility rules (page, trigger, cap, schedule, viewport) covered by unit tests.
- [ ] Lighthouse Perf on `/` stays ≥ 95 with no CLS/INP regression; axe clean on the open dialog.
  - 2026-12-09 (prod build, mobile, Edge, 2 runs each): no popup Perf 69/71, CLS 0, TBT 250–270 ms; popup open Perf 67/68, CLS 0, TBT 340 ms, LCP unchanged. Popup adds no CLS/LCP cost. Perf < 95 is pre-existing: LCP = 1920 px hero banner served raw from R2 to mobile (4.5 s load). axe on open dialog: only `color-contrast` on the gold CTA (white on #ce9933 = 2.55:1), same gold button as the hero; needs an owner design call.
  - Fixed: owner chose dark brand text on gold (popup, hero, admin preview); axe on open dialog now clean (a11y 100). Hero `<img>`/`<source>` get R2 thumb/card/full `srcset` + `sizes=100vw`. Perf still ~70: observed LCP is 0.3–0.6 s, but simulated slow-4G LCP 7 s is charged for ~370 KB homepage JS (follow-up: JS weight). Checkout/PDP/cart-drawer gold buttons still use white text.

**Verification:** Vitest eligibility spec; live 1440 + 375; Lighthouse before/after.

**Dependencies:** R3.6a · **Files:** `components/popup/popup-ad.tsx`, `lib/popup-eligibility.ts`, layout wiring, test · **Scope:** M

#### Checkpoint R3

- [ ] Every Content sidebar item opens a working editor (no "coming soon" left); footer links resolve; owner walkthrough.

---

### R4 — Reviews

#### Task R4.1: Reviews API (customer + manual)

**Description:** Public `POST /products/:slug/reviews` (Turnstile, throttled 5/h/IP, name ≤ 60, city ≤ 40, rating 1–5, comment ≤ 1000, optional phone) -> `pending`. **Manual admin entry** (owner, Q2): `POST /admin/reviews` requires an existing customer (picked by phone/name) and a product, stores `source: 'admin'`, `customer_id`, `created_by`, status `approved`. Verified purchase is computed server-side for both (that customer/phone has a delivered order with the product). Public `GET` returns approved only (first name + city, paginated, average + count). Admin list/approve/reject/delete; every admin action in `audit_logs`. **Schema change** (ask first, plan R.10): `source`, `customer_id`, `created_by`, `city` on `reviews`.

**Acceptance criteria:**

- [x] Pending never public; the verified flag is never taken from the client.
- [x] Manual review without a real customer -> 400; admin list shows who entered each manual review.
- [x] Throttle/Turnstile failures return 429/403 without detail leaks.
  - 2026-12-09 done: migration 0017 on dev DB; routes `GET|POST /catalog/products/:slug/reviews` (matches catalog prefix), `GET|POST /admin/reviews`, `PATCH /admin/reviews/:id/status`, `DELETE /admin/reviews/:id`. Live: POST 202 pending, GET hides it, client `isVerifiedPurchase` ignored, 6th POST/h -> 429.

**Verification:** Jest `reviews.spec.ts`; migration applied to the dev DB.

**Dependencies:** None (after schema go-ahead) · **Files:** schema + migration, `backend/api/src/modules/reviews/*`, shared schema, spec · **Scope:** M (migration in its own commit)

#### Task R4.2: Storefront reviews wiring

**Description:** PDP loads approved reviews server-side; the form posts to R4.1 with Turnstile and shows "Thanks — your review will appear after approval" (no fake local insert). Rating summary from approved reviews feeds JSON-LD `aggregateRating` (R5.1).

**Acceptance criteria:**

- [x] No local fake review appears; approved reviews render after revalidation.

**Verification:** Vitest; live submit -> approve -> visible.

**Dependencies:** R4.1 · **Files:** `product-reviews.tsx`, `product-review-form.tsx`, `lib/product-details.ts`, test · **Scope:** M

#### Task R4.3: Product Reviews moderation + manual entry

**Description:** `/content/product-reviews`: tabs Pending/Approved/Rejected with counts; table (product, stars + number, excerpt, name, city, Verified chip, Source chip "Website" / "Added by <admin>", date); approve/reject/delete; bulk approve. **"Add review"** opens a `Modal`: search an existing customer (phone/name via the customers API), search a product, rating, comment, city prefilled from the customer's address; helper text "Only for feedback a real customer gave you."

**Acceptance criteria:**

- [x] Actions update counts and the storefront after revalidation; staff cannot see the page.
- [x] A manual review needs a customer and a product, and appears as Approved with its source shown.

**Verification:** Vitest table + form; live.

**Dependencies:** R4.1 · **Files:** page, `components/reviews/reviews-table.tsx`, `components/reviews/add-review-dialog.tsx`, `lib/admin-reviews-client.ts`, test · **Scope:** M

#### Task R4.4: Featured Reviews (homepage)

**Description:** `/content/reviews` picks up to 6 approved reviews (owner, Q2) for a homepage testimonials strip in the storefront style (Instrument Serif quote, stars, first name + city, Verified chip); hidden when none are featured; stored in `featured_reviews`; its position is set in the Homepage editor (R3.5b).

**Acceptance criteria:**

- [x] Only approved reviews selectable; removed/rejected review disappears from the strip.

**Verification:** Vitest; live.

**Dependencies:** R4.1, R3.5b · **Files:** admin picker, `components/home/testimonials-section.tsx`, test · **Scope:** M

#### Checkpoint R4

- [x] Real review lifecycle end to end; no fabricated reviews anywhere (PRODUCT.md rule).
  - 2026-12-14 done: live loop on the shared DB (API :4100 + web :3000): submit 202 pending, client verified flag ignored, pending hidden, admin approve -> public API + PDP show it, delete -> gone from both. Test review and its audit rows purged after (reviews table 0). No hard-coded reviews in code; DB had 0 reviews, nothing featured. Tests: api 21, web 6, admin 11.

---

### R5 — SEO (supersedes 4.7a/4.7b)

#### Task R5.1: Metadata helper + JSON-LD

**Description:** `lib/seo-metadata.ts` (title template, canonical, OG/Twitter from settings) and `components/seo/json-ld.tsx` (`Organization`, `WebSite` + `SearchAction`, `Product` + `Offer` in BDT with availability, `BreadcrumbList`, `aggregateRating` only when approved reviews exist). JSON serialised safely (escape `<`).

**Acceptance criteria:**

- [ ] Rich Results test passes for home and a PDP; canonical on every indexable page.

**Verification:** Vitest JSON-LD snapshot + escaping test; manual Rich Results.

**Dependencies:** R2.4, R4.2 · **Files:** two new files, PDP + shop + layout metadata, test · **Scope:** M

#### Task R5.2: Sitemap + robots

**Description:** `app/sitemap.ts` (home, shop, published products with `lastModified`, brand filters, published policy pages); `app/robots.ts` (disallow `/checkout`, `/cart`, `/account`, `/api`; sitemap URL; preview deployments `noindex`).

**Acceptance criteria:**

- [ ] Valid XML; drafts/unpublished excluded; preview returns `Disallow: /`.

**Verification:** Vitest sitemap builder; build; curl both.

**Dependencies:** R3.1a · **Files:** `sitemap.ts`, `robots.ts`, `lib/sitemap-entries.ts`, test · **Scope:** S

#### Task R5.3: Redirects in `proxy.ts`

**Description:** Storefront `proxy.ts` resolves admin redirects (cached map from a new public `GET /settings/redirects` list, tag `redirects`, 300 s) and issues 301/302; hit counter incremented asynchronously.

**Acceptance criteria:**

- [ ] Redirect created in R2.3 works on the next request after revalidation; no API call per request (cached).

**Verification:** Vitest matcher; live.

**Dependencies:** R2.3 · **Files:** `frontend/web/src/proxy.ts`, `lib/redirects.ts`, settings controller, tests · **Scope:** M

#### Checkpoint R5

- [ ] Lighthouse SEO 100 on home/PDP/policy page; sitemap submitted-ready.

---

### R7a — Release readiness (supersedes 6.1a/6.1b/6.2)

#### Task R7.1: E2E COD fulfilment in CI

**Description:** Extend `frontend/web/e2e/order-admin-journey.spec.ts`: browse -> add to cart -> COD checkout -> admin confirm -> invoice print view -> stock ledger decremented exactly. Run against the Vercel preview from `deploy.yml` (secrets by name only; test admin seeded on the preview DB).

**Acceptance criteria:**

- [ ] Green in CI on a `dev` push; failure blocks production deploy.

**Verification:** CI run link.

**Dependencies:** R3, R4 · **Files:** e2e spec, `playwright.config.ts`, `deploy.yml` · **Scope:** M

#### Task R7.2: E2E content + axe

**Description:** Playwright: edit footer phone + toggle a banner in admin -> storefront shows it after revalidation; axe-core scan (`@axe-core/playwright`, ask before adding) on `/`, `/shop`, PDP, checkout and new admin pages — zero serious/critical.

**Acceptance criteria:**

- [ ] Content round-trip passes; axe has no serious/critical violations.

**Verification:** CI run.

**Dependencies:** R7.1 · **Files:** `e2e/content-roundtrip.spec.ts`, `e2e/a11y.spec.ts`, package.json · **Scope:** M

#### Task R7.3: Performance budget gate

**Description:** Lighthouse CI on the preview (`/`, one PDP; mobile) with budgets from plan R.3, plus a first-load JS check on `next build` output; fix regressions found.

**Acceptance criteria:**

- [ ] Perf ≥ 95, LCP < 2.0 s, CLS < 0.05; first-load JS < 80 KB gz on `/` and PDP; CI fails on a miss.

**Verification:** CI run; report artifact.

**Dependencies:** R7.1 · **Files:** `lighthouserc.json`, `scripts/check-bundle-budget.mjs`, `deploy.yml`/`ci.yml` · **Scope:** M

#### Checkpoint R7a (launch-ready)

- [ ] All R1–R5 checkpoints closed; E2E + a11y + perf gates green on preview; owner sign-off.

---

### R6 — Sales extras (supersedes 5.7.3c/5.7.3d; schema approved 2026-11-28)

#### Task R6.1a: Carts API

**Description:** `carts`, `cart_items` tables + migration; `PUT /checkout/cart` upsert (Turnstile-free but throttled, only with phone or logged-in customer); abandon job (24 h idle -> `abandoned`), convert on order placement, purge after 30 days.

**Acceptance criteria:**

- [ ] Order placement marks the cart `converted` in the same transaction; purge job deletes > 30-day carts.

**Verification:** Jest upsert/abandon/convert/purge.

**Dependencies:** R7a recommended · **Files:** schema, migration, `modules/orders/carts.*`, spec · **Scope:** M

#### Task R6.1b: Storefront cart sync

**Description:** Debounced sync from the Zustand cart once checkout contact fields have a valid phone (or customer logged in); no data before that (privacy).

**Acceptance criteria:**

- [ ] No request before a valid phone; ≤ 1 request per 2 s while editing.

**Verification:** Vitest with fake timers.

**Dependencies:** R6.1a · **Files:** `lib/cart-sync.ts`, checkout wiring, test · **Scope:** S

#### Task R6.1c: Admin Carts page

**Description:** `/orders/carts` (Sales menu): value, items, contact (tap-to-call/WhatsApp), age, status tabs; "Convert to manual order" prefills `/orders/new`; owner/manager delete.

**Acceptance criteria:**

- [ ] Abandoned checkout appears; convert prefills the manual order form.

**Verification:** Vitest; live.

**Dependencies:** R6.1a · **Files:** page, table, client, nav-config, test · **Scope:** M

#### Task R6.2a: Wishlist API

**Description:** `wishlist_items` (customer_id, product_id, unique) + migration; customer endpoints add/remove/list/merge; admin aggregate (product, count, in-stock) + drill-down.

**Acceptance criteria:**

- [ ] Merge is idempotent (no duplicates); admin counts correct.

**Verification:** Jest.

**Dependencies:** R6.1a not required · **Files:** schema, migration, `modules/catalog/wishlist.*`, spec · **Scope:** M

#### Task R6.2b: Storefront wishlist

**Description:** Heart on cards/PDP, `/wishlist` page in the existing storefront style (owner, Q5: shop grid + `ProductCard`, empty state, move to cart), guest list in `localStorage` merged on login.

**Acceptance criteria:**

- [ ] Guest and logged-in flows work; merge on login without duplicates.

**Verification:** Vitest store; live.

**Dependencies:** R6.2a · **Files:** `stores/wishlist-store.ts`, heart button, page, test · **Scope:** M

#### Task R6.2c: Admin Wishlist page

**Description:** `/orders/wishlists`: products ranked by wishlist count, stock filter, drill-down to customers with phone.

**Acceptance criteria:**

- [ ] Ranking and drill-down correct; staff cannot see phones.

**Verification:** Vitest; live.

**Dependencies:** R6.2a · **Files:** page, table, client, nav-config, test · **Scope:** M

#### Checkpoint R6

- [ ] Carts and wishlist live on dev; retention job verified.

---

### R7b — Production (supersedes 6.3a/6.3b and V10/V11 in `todo-vercel-cicd.md`)

#### Task R7.4: Branch protection + production environment (V10)

**Description:** `main`: PR + required checks (lint, typecheck, test, security, build, E2E) + no force push/deletion; `dev`: required checks; GitHub `production` environment limited to `main` with manual approval. Done via `gh api` with the owner's confirmation (outward-facing change).

**Acceptance criteria:**

- [ ] Direct push to `main` rejected; production deploy waits for approval.

**Verification:** `gh api repos/:owner/:repo/branches/main/protection`; attempted push rejected.

**Dependencies:** R7a · **Files:** `docs/vercel-cicd-runbook.md` · **Scope:** S

#### Task R7.5: Prod content seed, cutover and rollback drill (V11)

**Description:** Before merging `dev` -> `main`: seed prod banners (6 images via admin upload), settings (general, footer, menu, SEO), published policy pages, delivery zones; then promote, run `scripts/verify-deployment.mjs`, and rehearse rollback on a preview alias. Vercel only (owner, Q6); Docker/VPS is post-launch backlog.

**Acceptance criteria:**

- [ ] Prod home shows R2 hero, footer and policy pages from DB; smoke script green.
- [ ] Rollback procedure executed once and documented.

**Verification:** smoke script output; runbook updated.

**Dependencies:** R7.4 · **Files:** `docs/vercel-cicd-runbook.md`, `scripts/verify-deployment.mjs` · **Scope:** S

#### Checkpoint R7b (production)

- [ ] Production live with seeded content, protected branches, green gates and a tested rollback; owner sign-off.

---

## Phase 1: Monorepo Foundation, Tooling & Shared Contracts

### Task 1.1: Initialize monorepo workspace and root configurations

**Description:** Configure Turborepo 2.11.13, pnpm 12.21.0, and Node 26 LTS workspace root with package manifests, conventional commits, commitlint, and Husky hooks.

**Acceptance criteria:**

- [x] `pnpm-workspace.yaml` registers `apps/*` and `packages/*`.
- [x] `turbo.json` configures pipelines for `build`, `lint`, `test`, `typecheck`, and `dev` with proper cache outputs and dependencies.
- [x] `.commitlintrc.json` and `.husky/commit-msg` enforce Conventional Commits 1.0.0 format.

**Verification:**

- [x] Configuration valid: `pnpm-workspace.yaml`, `package.json`, and `turbo.json` created with Node 26, pnpm 12.21.0, and Turborepo 2.11.13.
- [x] Conventional commits: Configured with 10 approved types and 8 scopes (`web`, `admin`, `api`, `db`, `shared`, `infra`, `deps`, `seo`).
- [x] Git hooks: `.husky/commit-msg` and `.husky/pre-commit` initialized with lint-staged and commitlint.

**Dependencies:** None  
**Files likely touched:**

- `package.json`
- `pnpm-workspace.yaml`
- `turbo.json`
- `.commitlintrc.json`
- `.husky/commit-msg`

**Estimated scope:** Medium (5 files)

---

### Task 1.2: Configure shared TypeScript and ESLint packages

**Description:** Build `packages/typescript-config` with strict TypeScript 6.0.3 settings and `packages/eslint-config` with ESLint 10 + `typescript-eslint` 8 rules for monorepo packages.

**Acceptance criteria:**

- [x] `packages/typescript-config` provides `tsconfig.base.json` with strict mode enabled.
- [x] `packages/eslint-config` provides shared ESLint flat config.
- [x] Prettier 3.10.1 configured with `prettier-plugin-tailwindcss`.

**Verification:**

- [x] Strict TypeScript: `tsconfig.base.json`, `nextjs.json`, and `nestjs.json` provide typecheck inheritance for Next.js 16 and NestJS 12.
- [x] ESLint Flat Config: `packages/eslint-config/index.js` configured with `typescript-eslint` 8.73.0 and prettier.
- [x] Prettier: `.prettierrc.json` configured with `prettier-plugin-tailwindcss` 0.8.1.

**Dependencies:** Task 1.1  
**Files likely touched:**

- `packages/typescript-config/package.json`
- `packages/typescript-config/tsconfig.base.json`
- `packages/eslint-config/package.json`
- `packages/eslint-config/index.js`
- `.prettierrc.json`

**Estimated scope:** Medium (5 files)

---

### Task 1.3: Define Zod domain schemas and DTO types in `packages/shared`

**Description:** Create authoritative domain validation contracts and inferred TypeScript types in `packages/shared` for Brands, Perfumes, Fragrance Notes, Variants, Delivery Zones (3 tiers: Inside Dhaka, Sub-Dhaka, Outside Dhaka), Coupons, and Orders.

**Acceptance criteria:**

- [x] Zod schemas defined for catalog entities and checkout request DTOs.
- [x] DeliveryZone schema supports 3 default tiers: Inside Dhaka (80 BDT), Sub-Dhaka (120 BDT), and Outside Dhaka (150 BDT).
- [x] Inferred TypeScript types exported from `packages/shared/src/index.ts`.

**Verification:**

- [x] Schemas defined: `catalog.ts`, `delivery.ts`, and `order.ts` created with Zod 4.6.7 validation.
- [x] Bangladesh validation: Enforces `01XXXXXXXXX` and `+8801XXXXXXXXX` phone validation and Turnstile token presence.
- [x] Unit test suite: `packages/shared/tests/schemas.test.ts` created for Vitest test runner.

**Dependencies:** Task 1.2  
**Files likely touched:**

- `packages/shared/package.json`
- `packages/shared/src/schemas/catalog.ts`
- `packages/shared/src/schemas/order.ts`
- `packages/shared/src/schemas/delivery.ts`
- `packages/shared/src/index.ts`

**Estimated scope:** Medium (5 files)

---

### Task 1.4: Scaffold PostgreSQL database migrations & Drizzle ORM schema

**Description:** Define Drizzle ORM 0.45.4 schema models in `backend/api/src/database` covering catalog, inventory logs, orders, coupons, delivery zones, site settings, redirects, and blocked entities with trigram (`pg_trgm`) and FTS indexes.

**Acceptance criteria:**

- [x] Drizzle models created for all entities with foreign key constraints and `on delete` cascades.
- [x] Trigram indexes defined on `products.name`, `brands.name`, and `fragrance_notes.name`.
- [x] Migration generation configured with `drizzle-kit`.

**Verification:**

- [x] Schema models defined: `catalog.ts`, `orders.ts`, and `system.ts` created with proper foreign keys and cascade rules.
- [x] Trigram & B-tree indexes: Created for names, slugs, order numbers, phone numbers, and status columns.
- [x] Database client: `backend/api/src/database/index.ts` instantiates connection pool and Drizzle client.
- [x] Configuration: `backend/api/drizzle.config.ts` configured for PostgreSQL dialect and migrations directory.

---

## Checkpoint: Foundation (Phase 1)

- [x] `package.json`, `pnpm-workspace.yaml`, and `turbo.json` configured for Turborepo 2.11.13 and Node 26 LTS.
- [x] `packages/typescript-config` and `packages/eslint-config` provide strict TS 6.0.3 and ESLint 10 configs.
- [x] `packages/shared` exports domain Zod schemas, inferred types, and Vitest test suite.
- [x] `backend/api` contains complete Drizzle ORM models covering all tables from the architectural spec.
- [x] Foundation reviewed and verified. Ready to advance to Phase 2 (NestJS Fastify API Core & Security).

---

## Phase 2: NestJS Fastify API Core, Security & Media Engine

### Task 2.1: Bootstrap NestJS 12 with Fastify platform, Helmet & Healthcheck

**Description:** Initialize `backend/api` using `@nestjs/platform-fastify`, configure `@fastify/helmet` for strict CSP headers, setup CORS for Storefront and Admin domains, and register `@nestjs/terminus` healthcheck.

**Acceptance criteria:**

- [x] NestJS application boots on Fastify engine with custom JSON logger.
- [x] `@fastify/helmet` applies security headers (`X-Frame-Options: DENY`, strict CSP).
- [x] `/health` endpoint checks database connectivity and returns 200 OK.

**Verification:**

- [x] Fastify bootstrap: `backend/api/src/main.ts` configures `FastifyAdapter`, helmet CSP, and CORS for Storefront and Admin.
- [x] Healthcheck: `backend/api/src/modules/health/health.controller.ts` integrates `@nestjs/terminus` with DB probe.
- [x] App configuration: `backend/api/src/config/app.config.ts` handles typed environment settings.
- [x] Test suite: `backend/api/test/health.controller.spec.ts` verifies health controller behavior.

**Dependencies:** Task 1.4  
**Files likely touched:**

- `backend/api/package.json`
- `backend/api/src/main.ts`
- `backend/api/src/app.module.ts`
- `backend/api/src/modules/health/health.controller.ts`
- `backend/api/src/config/app.config.ts`

**Estimated scope:** Medium (5 files)

---

### Task 2.2: Implement global Zod validation pipe and Fastify throttler

**Description:** Implement custom NestJS `ZodValidationPipe` to strictly validate request bodies against `packages/shared` schemas and strip unknown keys; configure `@nestjs/throttler` for rate-limiting.

**Acceptance criteria:**

- [x] `ZodValidationPipe` catches invalid inputs and formats errors into a consistent JSON response.
- [x] Rate limits defined: 3 orders / 15 mins for checkout; 5 attempts / 15 mins for login; 100 req/min for public API.
- [x] Global exception filter logs errors and suppresses stack traces in production.

**Verification:**

- [x] Zod pipe: `backend/api/src/common/pipes/zod-validation.pipe.ts` parses schemas and strips unknown fields.
- [x] Throttler: `backend/api/src/modules/throttler/` configures `default`, `checkout`, and `auth` limits with Cloudflare proxy IP tracker.
- [x] Global exception filter: `backend/api/src/common/filters/http-exception.filter.ts` standardizes error responses and redacts stack traces in production.
- [x] Unit tests: `backend/api/test/zod-validation.pipe.spec.ts` verifies valid parsing, stripping, and error reporting.

**Dependencies:** Task 2.1  
**Files likely touched:**

- `backend/api/src/common/pipes/zod-validation.pipe.ts`
- `backend/api/src/common/filters/http-exception.filter.ts`
- `backend/api/src/modules/throttler/throttler.module.ts`

**Estimated scope:** Small (3 files)

---

### Task 2.3: Implement Supabase Auth JWKS verification & RBAC guards

**Description:** Implement JWT authentication guard using `jose` to verify Supabase Auth tokens via in-memory cached JWKS public keys, and implement `RolesGuard` to enforce `owner`, `manager`, and `staff` permissions.

**Acceptance criteria:**

- [x] `AuthGuard` extracts Bearer token, validates against Supabase JWKS, and injects user profile into Fastify request.
- [x] `@Roles('owner', 'manager')` decorator restricts sensitive endpoints.
- [x] Unauthorized or expired tokens return 401 Unauthorized; insufficient role returns 403 Forbidden.

**Verification:**

- [x] JWKS auth service: `backend/api/src/modules/auth/auth.service.ts` caches keys with 1-hour TTL and verifies claims.
- [x] Auth guard: `backend/api/src/modules/auth/auth.guard.ts` extracts bearer token and handles `@Public()` exemptions.
- [x] RBAC guard & decorators: `backend/api/src/modules/auth/roles.guard.ts` enforces role hierarchy (`owner` > `manager` > `staff`).
- [x] Unit test suites: `test/auth.guard.spec.ts` and `test/roles.guard.spec.ts` pass token validation and permission checks.

**Dependencies:** Task 2.2  
**Files likely touched:**

- `backend/api/src/modules/auth/auth.guard.ts`
- `backend/api/src/modules/auth/roles.guard.ts`
- `backend/api/src/modules/auth/roles.decorator.ts`
- `backend/api/src/modules/auth/auth.service.ts`

**Estimated scope:** Medium (4 files)

---

### Task 2.4: Implement Sharp media processor and Cloudflare R2 client

**Description:** Build multipart image upload endpoint using `@fastify/multipart`, process images via Sharp 0.35.5 into 3 responsive sizes (150w thumbnail, 600w card, 1200w full in WebP/AVIF), and stream to Cloudflare R2 via `aws4fetch`.

**Acceptance criteria:**

- [x] Validates image MIME type (JPEG, PNG, WebP) and restricts file size to ≤ 10MB.
- [x] Generates thumbnail, card, and full sizes in WebP and AVIF formats with optimal compression.
- [x] Uploads processed buffers to Cloudflare R2 bucket and returns public CDN URLs.

**Verification:**

- [x] R2 Client: `backend/api/src/modules/media/r2-storage.client.ts` uses zero-dependency `aws4fetch`.
- [x] Sharp processor: `backend/api/src/modules/media/media.service.ts` converts to WebP in 3 responsive widths (150w, 600w, 1200w).
- [x] Multipart endpoint: `backend/api/src/modules/media/media.controller.ts` protected with `@Roles('owner', 'manager')`.
- [x] Unit test: `backend/api/test/media.service.spec.ts` verifies 3 sizes generated and uploaded.

---

## Checkpoint: API Core & Security (Phase 2)

- [x] API boots cleanly on Fastify and passes `/health` probe.
- [x] All inputs validated strictly by Zod; rate limiter active for default, checkout, and auth.
- [x] JWKS auth guard verifies tokens and enforces role hierarchies (`owner`, `manager`, `staff`).
- [x] Media upload re-encodes images to 3 responsive sizes and streams to Cloudflare R2.
- [x] Phase 2 API Core & Security verified and completed. Ready for Phase 3 (Catalog API & COD Order Concurrency).

---

## Phase 3: Catalog API, Concurrency & Atomic COD Pipeline

### Task 3.1: Implement Catalog CRUD with Trigram & FTS Search

**Description:** Build NestJS endpoints for Brands, Fragrance Notes, Products, and Product Variants with top/heart/base note associations and PostgreSQL Full-Text Search.

**Acceptance criteria:**

- [x] CRUD endpoints for brands, fragrance notes, and products with variants (ml, price BDT, stock).
- [x] Public `GET /catalog/products` supports search via `pg_trgm` fuzzy matching and FTS.
- [x] Admin mutations trigger Next.js cache revalidation webhook call.

**Verification:**

- [x] Products Service: `backend/api/src/modules/catalog/products.service.ts` supports fuzzy search, filtering by notes/concentration/price, and revalidation dispatch.
- [x] Endpoints: `products.controller.ts`, `brands.controller.ts`, and `notes.controller.ts` provide public views and `@Roles('owner', 'manager')` admin CRUD.
- [x] Module integration: `backend/api/src/modules/catalog/catalog.module.ts` registered in root application.
- [x] Unit test: `backend/api/test/products.service.spec.ts` verifies pagination and listing logic.

**Dependencies:** Task 2.4  
**Files likely touched:**

- `backend/api/src/modules/catalog/products.controller.ts`
- `backend/api/src/modules/catalog/products.service.ts`
- `backend/api/src/modules/catalog/brands.controller.ts`
- `backend/api/src/modules/catalog/notes.controller.ts`
- `backend/api/src/modules/catalog/catalog.module.ts`

**Estimated scope:** Medium (5 files)

---

### Task 3.2: Implement Atomic COD Checkout with row-level locking

**Description:** Build `POST /checkout/cod` executing Turnstile verification, phone/IP blocklist checking, variant row locking (`SELECT ... FOR UPDATE`), atomic stock decrement, order creation, and inventory logging.

**Acceptance criteria:**

- [x] Cloudflare Turnstile token verified with Cloudflare API before processing.
- [x] Phone and IP checked against `blocked_entities` table; rejected if blocked.
- [x] Executes inside a PostgreSQL transaction: locks variant rows, confirms `stock_quantity >= requested_qty`, decrements stock, inserts `orders` + `order_items`, and records `inventory_logs`.
- [x] If stock is insufficient, transaction rolls back and returns 409 Conflict.

**Verification:**

- [x] Anti-fraud service: `backend/api/src/modules/orders/anti-fraud.service.ts` validates Turnstile token and enforces blocklist.
- [x] Atomic transactions: `backend/api/src/modules/orders/orders.repository.ts` uses `FOR UPDATE` row-locking, stock checks, and inventory logging.
- [x] Checkout controller: `backend/api/src/modules/orders/checkout.controller.ts` rate-limited to 3 orders / 15m.
- [x] Unit test suite: `backend/api/test/checkout.service.spec.ts` verifies Turnstile failure, blocklist rejection, stock conflict (409), and order completion.

**Dependencies:** Task 3.1  
**Files likely touched:**

- `backend/api/src/modules/orders/checkout.controller.ts`
- `backend/api/src/modules/orders/checkout.service.ts`
- `backend/api/src/modules/orders/anti-fraud.service.ts`
- `backend/api/src/modules/orders/orders.repository.ts`
- `backend/api/src/modules/orders/orders.module.ts`

**Estimated scope:** Medium (5 files)

---

### Task 3.3: Implement Order Lifecycle transitions and stock restoration

**Description:** Implement order status engine enforcing valid transitions (`PENDING` → `CONFIRMED` → `SHIPPED` → `DELIVERED`). Moving to `CANCELLED` or `RETURNED` atomically restores variant stock with inventory audit logs.

**Acceptance criteria:**

- [x] Enforces valid state machine transitions; disallows invalid jumps (e.g. `DELIVERED` to `PENDING`).
- [x] Transitions to `CANCELLED` or `RETURNED` increment `product_variants.stock_quantity` by ordered amounts.
- [x] Inserts record into `inventory_logs` with change type `order_cancelled_restock` or `order_returned_restock`.
- [x] Records all status transitions in `order_status_history` with admin user ID.

**Verification:**

- [x] Tests pass: Unit/transaction tests in `backend/api/test/orders.service.spec.ts` and `backend/api/test/inventory.service.spec.ts` verify state machine, stock restock, inventory logs, and status history with admin user ID.

**Dependencies:** Task 3.2  
**Files likely touched:**

- `backend/api/src/modules/orders/orders.service.ts`
- `backend/api/src/modules/orders/orders-admin.controller.ts`
- `backend/api/src/modules/inventory/inventory.service.ts`
- `backend/api/src/modules/inventory/inventory.controller.ts`

**Estimated scope:** Medium (4 files)

---

### Task 3.4: Implement Delivery Zones, 301 Redirects & Site Settings

**Description:** Build admin and public endpoints for managing 3 delivery zones (Inside Dhaka, Sub-Dhaka, Outside Dhaka), site settings (meta, tracking IDs), and 301 URL redirect manager.

**Acceptance criteria:**

- [x] `GET /settings/delivery-zones` returns active delivery zones with charges.
- [x] `GET /settings/public` returns store branding, title templates, and validated tracking IDs.
- [x] 301 redirect engine matches requested paths and returns target URL and HTTP status.

**Verification:**

- [x] Tests pass: Integration tests for delivery zone update and redirect lookup.
- [x] Build succeeds: API builds cleanly.

**Dependencies:** Task 3.3  
**Files likely touched:**

- `backend/api/src/modules/settings/delivery-zones.service.ts`
- `backend/api/src/modules/settings/settings.service.ts`
- `backend/api/src/modules/settings/settings.controller.ts`
- `backend/api/src/modules/settings/redirects.service.ts`

**Estimated scope:** Medium (4 files)

---

## Checkpoint: Catalog & Order Concurrency (Phase 3)

- [x] Catalog CRUD and FTS search operational.
- [x] Atomic COD checkout passes concurrency stress test without race conditions or overselling.
- [x] State transitions update inventory ledger accurately on cancel/return.
- [x] 3 delivery zones, site settings, and 301 redirects active.

---

## Phase 4: Customer Storefront Application (`frontend/web`)

> **Planning Strategy ([ADR-001](../docs/decisions/ADR-001-page-by-page-section-driven-storefront-plan.md)) & Motion Architecture ([ADR-002](../docs/decisions/ADR-002-restrained-gsap-motion-and-lenis-smooth-scroll.md)):** Phase 4 is built **page by page, section by section**, starting with the **Landing Page (`/`)**. Every section must match the owner's reference design screenshot in `ruvlora-design/` (or owner-approved visual specification), pair with a suitable GSAP animation via `.agents/skills/gsap-*`, and record new tokens in `DESIGN.md`. **Desktop → Responsive Paired Rule:** Immediately after each desktop section task is completed, the very next task (`-r`) converts that section into a fully responsive layout across Tailwind CSS breakpoints (`320px`, `sm`, `md`, `lg`, `xl`, `1440px`) using `frontend-ui-engineering`. Smooth scroll is powered by **Lenis** (`SmoothScrollProvider` synced with `gsap.ticker`), and **GSAP** (`gsap` + `@gsap/react`) is used with strict editorial restraint ("not too much") per `DESIGN.md` §5.

### Page 1: Landing Page (`/`) — Sections 1–8

### Task 4.1a: Scaffold Storefront shell, Next.js 16 App Router, Google Fonts & Lenis + GSAP Motion Foundation

**Description:** Initialize `frontend/web` on Next.js 16 App Router with Tailwind CSS 4, Google Font optimization (`display: swap`), `SmoothScrollProvider` (`lenis` synced with `gsap.ticker`), and homepage shell.

**Acceptance criteria:**

- [x] Root layout with optimized font subsets (`display: swap`) and `SmoothScrollProvider` (`lenis` + `gsap`).
- [x] Storefront home page renders cleanly with restrained `MOTION_CONFIG` defaults.

**Verification:**

- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 3.4  
**Files likely touched:**

- `frontend/web/package.json`
- `frontend/web/src/app/layout.tsx`
- `frontend/web/src/app/page.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1b: Build Landing Page Section 1 — Storefront Menu Header (& Base Footer)

**Description:** Build responsive storefront Menu Header matching `ruvlora-design/menu.jpg` (brand logo, centered search box `Try Searching “liquid brun”`, `3 Items` + folded-top shopping bag, wishlist heart, user profile icon) and base Storefront Footer.

**Acceptance criteria:**

- [x] Header matches `ruvlora-design/menu.jpg` layout, typography, colors, and iconography (`1440×91` desktop bar, `#FDFDFD` background, `#EEEDE9` bottom hairline, `384×42` search input).
- [x] Footer contains delivery terms, customer service phone, BDT indicator, and copyright.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` passes header/footer component tests.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.1a  
**Files likely touched:**

- `frontend/web/src/components/layout/header.tsx`
- `frontend/web/src/components/layout/footer.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.1c: Build Landing Page Section 2 — Menu Navigation Buttons Bar

**Description:** Build the storefront Menu Navigation Buttons section positioned directly beneath the top Menu Header (`StorefrontHeader`), rendering primary storefront category/collection navigation buttons and active/hover states matching the owner's design reference, and document its layout/typography tokens in `DESIGN.md`.

**Acceptance criteria:**

- [x] Renders accessible navigation landmark (`<nav aria-label="Primary">`) with category/menu buttons matching owner's screenshot layout, spacing, border/pill styling, and typography.
- [x] Supports responsive behavior across desktop (`1440px`) and mobile viewports (clean horizontal scroll or collapsible trigger without horizontal page overflow).
- [x] Integrated into the Landing Page (`frontend/web/src/app/page.tsx`) directly below `StorefrontHeader` and documented in `DESIGN.md`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies navigation links/buttons, active state, and accessibility attributes.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.1b  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/layout/menu-nav-bar.tsx`
- `frontend/web/src/components/layout/mobile-nav-drawer.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/menu-nav-bar.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1c-r: Responsive Conversion — Sections 1–2 & Storefront Shell (Tailwind Breakpoints)

**Description:** Convert the existing customer storefront (`StorefrontHeader`, `MenuNavBar`, `StorefrontFooter`, `StorefrontHomePage`) into a fully responsive layout across all Tailwind CSS breakpoints (`320px` base, `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `1440px` max container) while keeping `1440px` desktop 100% compliant with `menu.jpg` and `navbar.jpg`.

**Acceptance criteria:**

- [x] Unified container gutter scale (`px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`) applied across Header, Primary Navbar, Main shell (`overflow-x-clip`), and Footer.
- [x] Header scales cleanly down to `320px` with compact mobile cart label (`{count}` `< 380px`, `{count} Items` `380px+`), responsive logo/search widths (`260px`/`360px`/`384px`), and `40px` mobile icon tap targets.
- [x] `MenuNavBar` renders an accessible mobile hamburger trigger (`< md`) opening a slide-over `MobileNavDrawer` (`role="dialog"`, `data-lenis-prevent`, `52px` touch rows, GSAP slide-in), while keeping the `md+` 7-column layout (`md` `12px`, `lg` `14px`, `xl`/`1440px` `16px`) and touch-safe GSAP hover underline.
- [x] Desktop → Responsive paired task workflow documented in `.agents/skills/ruvlora-workflow/SKILL.md`, `DESIGN.md`, `SKILLS.md`, `tasks/plan.md`, `tasks/todo.md`, and `tasks/HANDOFF.md`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive breakpoint classes in `header.spec.ts` and `menu-nav-bar.spec.tsx`.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1c  
**Files likely touched:**

- `frontend/web/src/components/layout/header.tsx`
- `frontend/web/src/components/layout/menu-nav-bar.tsx`
- `frontend/web/src/components/layout/mobile-nav-drawer.tsx`
- `frontend/web/src/components/layout/footer.tsx`
- `frontend/web/src/app/page.tsx`
- `DESIGN.md`, `SKILLS.md`, `.agents/skills/ruvlora-workflow/SKILL.md`

**Estimated scope:** Medium (6–8 files)

---

### Task 4.1d: Build Landing Page Section 3 — Banner / Hero Section (Desktop + GSAP)

**Description:** Build the above-the-fold Landing Page Banner / Hero Section featuring editorial fragrance imagery, headline/subheadline hierarchy, and primary call-to-action button(s) matching the owner's design reference, optimized for Mobile LCP < 2.0s.

**Acceptance criteria:**

- [x] Matches owner's Banner / Hero screenshot dimensions, grid/overlay alignment, typography scale, and CTA button styling (documented in `DESIGN.md`).
- [x] Hero visual uses LCP-priority loading (`fetchPriority="high"` / eager loading, explicit dimensions to prevent CLS = 0) and is NEVER hidden at `opacity: 0` on initial paint; any GSAP entrance animation is strictly limited to subtle editorial copy/CTA reveal (`DESIGN.md` §5).
- [x] Integrated into `frontend/web/src/app/page.tsx` as Section 3 directly below the Menu Navigation Buttons bar.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies hero heading, CTA link(s), and image attributes.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.1c-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/hero-banner.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/hero-banner.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1d-r: Responsive Conversion — Section 3 Banner / Hero (Tailwind Breakpoints)

**Description:** Convert `HeroBanner` into a responsive layout across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` using Tailwind CSS breakpoints while preserving `1440px` desktop alignment, zero CLS, and Mobile LCP < 2.0s.

**Acceptance criteria:**

- [x] Hero height, focal framing, typography scale, and CTA touch targets adapt cleanly across `320px`, `768px`, `1024px`, and `1440px` with zero horizontal overflow.
- [x] GSAP copy reveal and responsive media sizing respect `prefers-reduced-motion` and keep `1440px` desktop layout compliant.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive Tailwind classes and accessible CTA/image markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1d  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/hero-banner.tsx`
- `frontend/web/test/hero-banner.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1e: Build Landing Page Section 4 — Brand Logo Marquee Section (Desktop + GSAP)

**Description:** Build the Brand Logo Marquee section showcasing partner/featured perfume house logos directly below the Hero Banner, matching the owner's design reference with smooth, accessible motion (`prefers-reduced-motion` compliant).

**Acceptance criteria:**

- [x] Displays fragrance brand logos with exact spacing, container borders/background, monochrome/ink treatment, and sizing from the owner's design reference (documented in `DESIGN.md`).
- [x] Marquee animation uses a restrained GSAP horizontal loop (or CSS/GSAP hybrid) that pauses/decelerates smoothly on hover/focus and respects `prefers-reduced-motion: reduce` (falls back to static or scrollable track without layout shift).
- [x] Duplicate marquee tracks (if animated) mark cloned nodes `aria-hidden="true"` so screen readers announce each brand once.
- [x] Integrated into `frontend/web/src/app/page.tsx` as Section 4 below `HeroBanner`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies brand logo rendering, links/labels, and accessible duplicate track handling.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.1d-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/brand-logo-marquee.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/brand-logo-marquee.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1e-r: Responsive Conversion — Section 4 Brand Logo Marquee (Tailwind Breakpoints)

**Description:** Convert `BrandLogoMarquee` into a responsive layout across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` using Tailwind CSS breakpoints while preserving `1440px` desktop layout and accessible `prefers-reduced-motion` behavior.

**Acceptance criteria:**

- [x] Logo sizing, inter-item gaps, edge masks, and marquee container padding adapt cleanly across `320px`, `768px`, `1024px`, and `1440px` with zero horizontal page overflow.
- [x] Touch/reduced-motion fallback remains usable and accessible on mobile devices.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive Tailwind classes and accessible marquee markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1e  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/brand-logo-marquee.tsx`
- `frontend/web/test/brand-logo-marquee.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1f: Build Section 5 — Best Selling Fragrances (Custom GSAP Concave Carousel)

**Description:** Build the Best Selling Fragrances section (`BestSellingSection`) matching the product card and header typography in `ruvlora-design/best-selling.jpg` while showcasing products in a custom GSAP 3D concave gallery-wall carousel (with zero React Bits dependencies).

**Acceptance criteria:**

- [x] Section header centered with flanking `#CE9933` hairlines + `Instrument Serif` `Best Selling Fragrances` and bottom outline-to-solid `Explore All Fragrances` CTA linking to `/shop?sort=best-selling`.
- [x] Product cards preserve `best-selling.jpg` visual geometry (`aspect-[302/360]` `#F0F0F4` frame, studio `.webp` photography, single-line title, `Tk.` BDT strikethrough + sale pricing).
- [x] Custom GSAP 3D concave gallery wall (`useGSAP`, `ScrollTrigger` reveal, pointer drag with momentum snap, keyboard arrows, Prev/Next + hairline pagination, `prefers-reduced-motion: reduce` 4-column grid fallback) integrated into `frontend/web/src/app/page.tsx`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies concave 3D math helpers and SSR markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1e-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/best-selling-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/best-selling-section.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1f-r: Responsive Conversion — Section 5 Best Selling Fragrances (Tailwind Breakpoints)

**Description:** Convert `BestSellingSection` into a fully responsive layout across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` using Tailwind CSS breakpoints while preserving desktop `1440px` concave gallery fidelity and zero horizontal overflow.

**Acceptance criteria:**

- [x] Concave card sizing, 3D radius/perspective scaling, header stacking, and controls adapt cleanly across `320px`, `768px`, `1024px`, and `1440px` with zero horizontal page overflow and `≥ 44px` touch targets (edge gradient masks isolated to card viewport; mobile controls inset inward).
- [x] Mobile touch swipe and reduced-motion grid fallback remain smooth and accessible on small viewports.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive layout classes and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1f  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/best-selling-section.tsx`
- `frontend/web/test/best-selling-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1g: Build Section 6 — Seasonal Fragrances (`Winter’s Most Wanted Scents`, Warm Ivory `#FEF9EF`)

**Description:** Add `--color-surface-warm` (`#FEF9EF`) to `DESIGN.md` and `globals.css`, extract reusable `ProductCard` from `BestSellingSection`, and build Section 6 (`SeasonalFragrancesSection`) highlighting **Winter’s Most Wanted Scents** with 12 winter-demanded cards in a normal 4-column desktop editorial grid (no concave 3D design) and restrained GSAP `ScrollTrigger.batch()` row reveals.

**Acceptance criteria:**

- [x] `--color-surface-warm` (`#FEF9EF`) added to `globals.css` (`:root` + `@theme inline`) and documented in `DESIGN.md` (§2 & §4.6).
- [x] Reusable `ProductCard` extracted to `frontend/web/src/components/product/product-card.tsx` preserving `DESIGN.md` §4.5 & §5.1.1 quick-action hover/focus animations and reused in `BestSellingSection` and `SeasonalFragrancesSection`.
- [x] `SeasonalFragrancesSection` renders centered `Winter’s Most Wanted Scents` heading with flanking `#CE9933` hairlines, engaging seasonal subtitle, 12-card grid on `#FEF9EF`, outline-to-solid `View All Winter Collection` CTA (`/shop?season=winter`), and `useGSAP` + `ScrollTrigger.batch()` reveal integrated in `frontend/web/src/app/page.tsx`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies warm ivory surface, 12-card normal grid, card quick actions, and prop overrides.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1f-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/product/product-card.tsx`
- `frontend/web/src/components/home/best-selling-section.tsx`
- `frontend/web/src/components/home/seasonal-fragrances-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/seasonal-fragrances-section.spec.tsx`

**Estimated scope:** Medium (7 files)

---

### Task 4.1g-r: Responsive Conversion — Section 6 Seasonal Fragrances (Tailwind Breakpoints)

**Description:** Ensure `SeasonalFragrancesSection` and `ProductCard` adapt cleanly across `320px`, `768px`, `1024px`, and `1440px` using Tailwind CSS breakpoints (`grid-cols-1` capped to first 4 cards on `< sm`, `sm:grid-cols-2` on tablet, `lg:grid-cols-4` on desktop), unified storefront gutter, `≥ 44px` mobile touch targets, and `View All Winter Collection` CTA.

**Acceptance criteria:**

- [x] Card grid renders 1 column (`grid-cols-1`, first 4 cards) on mobile (`< 640px`), 2 columns (`sm:grid-cols-2`, all 12 cards) on tablet, and 4 columns (`lg:grid-cols-4`, all 12 cards) on desktop across `320px–1440px` with zero horizontal overflow and `≥ 44px` touch targets.
- [x] Reduced-motion users see header, visible cards, and `View All Winter Collection` CTA immediately without waiting for scroll triggers.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive 1-col mobile / 2-col tablet / 4-col desktop grid classes and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1g  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/product/product-card.tsx`
- `frontend/web/src/components/home/seasonal-fragrances-section.tsx`
- `frontend/web/test/seasonal-fragrances-section.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1h: Build Section 7 — Expanded Brands Mega-Menu on Hover (Desktop + GSAP)

**Description:** Build the full-width expanded `Brands` mega-menu dropdown anchored below `MenuNavBar` when hovering or keyboard-focusing the `BRANDS` navigation item, matching `ruvlora-design/expanded-navbar.jpg` and any updated/spotlight images provided by the owner before implementation.

**Acceptance criteria:**

- [x] Full-width dropdown panel opens cleanly below `MenuNavBar` on desktop (`md+`) when hovering or keyboard-focusing `BRANDS`, keeping the `#CE9933` gold underline locked on `BRANDS` while pointer or focus remains within the trigger or panel.
- [x] Renders the 3-column layout matching `ruvlora-design/expanded-navbar.jpg` (`Brands A-Z`, `Featured` — `Armaf`, `French Avenue`, `Lattafa`, `Rasasi`, `Rayhaan`, and `Brand of the Month` — `French Avenue` spotlight with owner-provided image and `Explore Now` link).
- [x] Uses restrained GSAP (`useGSAP`) reveal/dismiss animation respecting `prefers-reduced-motion: reduce`, supports `Escape` key dismissal, and provides WCAG-compliant disclosure/menu semantics (`aria-expanded`, `aria-controls`).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies Brands mega-menu content, accessibility attributes, and hover/focus interaction.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1g-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/layout/menu-nav-bar.tsx`
- `frontend/web/src/components/layout/brands-mega-menu.tsx`
- `frontend/web/test/menu-nav-bar.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1h-r: Responsive Conversion — Section 7 Expanded Brands Mega-Menu (Tailwind Breakpoints)

**Description:** Adapt the Brands mega-menu across `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` without horizontal overflow, and add an accessible expandable `Brands` section/accordion inside `MobileNavDrawer` (`< md`, `320px+`).

**Acceptance criteria:**

- [x] Desktop mega-menu column spacing, typography, and spotlight image scale cleanly across `768px`, `1024px`, `1280px`, and `1440px` with zero horizontal page overflow.
- [x] Mobile (`< md`, `320px+`) renders an accessible expandable `Brands` accordion inside `MobileNavDrawer` with `≥ 44px` touch targets and `data-lenis-prevent` preserved.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive mega-menu classes and mobile `Brands` drawer disclosure.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1h  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/layout/brands-mega-menu.tsx`
- `frontend/web/src/components/layout/mobile-nav-drawer.tsx`
- `frontend/web/test/menu-nav-bar.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1i: Build Section 8 — Storefront Footer Section (Desktop + GSAP)

**Description:** Upgrade `StorefrontFooter` from the Task 4.1b base placeholder to the full dark-surface luxury footer matching `ruvlora-design/footer.jpg` and any additional/updated images provided by the owner before implementation.

**Acceptance criteria:**

- [x] Dark footer surface tokens documented in `DESIGN.md` and `frontend/web/src/app/globals.css`.
- [x] Left column renders the gold Ruvlora emblem/wordmark and authentic fragrances tagline; right area renders three columns (`Information`: Refund & Returns, Shipping Details, Cancellation Policy, Privacy Policy, Terms & Conditions; `Useful Links`: All Perfumes, Brands, Men, Women, Sale; `Get In Touch`: phone, Bashundhara R/A, 1219, Dhaka, Bangladesh).
- [x] Full-width bottom hairline divider separates copyright (`© 2026 Ruvlora. All Rights Reserved.`) on the left and `Follow Us:` (`Facebook`, `Instagram` with icons) on the right, paired with a restrained GSAP `ScrollTrigger` reveal (`once: true`, `prefers-reduced-motion` compliant).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies footer columns, links, contact details, social links, and accessibility landmarks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1h-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/layout/footer.tsx`
- `frontend/web/test/footer.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1i-r: Responsive Conversion — Section 8 Storefront Footer (Tailwind Breakpoints)

**Description:** Convert `StorefrontFooter` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, clean multi-column stacking on mobile/tablet, `≥ 44px` mobile tap targets, and zero horizontal overflow while preserving strict `1440px` desktop fidelity.

**Acceptance criteria:**

- [x] Footer columns stack cleanly across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` with unified container gutters and zero horizontal overflow.
- [x] All footer links, phone link, and social links meet `≥ 44px` touch target height on mobile (`< md`) while preserving exact `1440px` desktop proportions.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive grid/stacking classes and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1i  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/layout/footer.tsx`
- `frontend/web/test/footer.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1j: Build Section 9 — Text Section (Desktop + GSAP)

**Description:** Build `TextSection` (`frontend/web/src/components/home/text-section.tsx`) matching `ruvlora-design/text-section.jpg` and mount it on the storefront landing page (`frontend/web/src/app/page.tsx`) in the editorial cadence.

**Acceptance criteria:**

- [x] Section typography, centered layout, and muted/active editorial statement tokens documented in `DESIGN.md` and `frontend/web/src/app/globals.css`.
- [x] Renders centered `Instrument Serif` statement (`"Bringing together Middle Eastern, niche and designer fragrances under RUVLORA, with every bottle 100% authentic and a collection curated for those who want to smell as premium as they look."`) with dark active emphasis (`#26150E` / `#343430`) transitioning from muted warm stone (`#9E9D99`).
- [x] Restrained GSAP `ScrollTrigger` word-by-word contrast reveal (`scrub` or `once: true` progressive ink transition) wrapped in `gsap.matchMedia()` so `prefers-reduced-motion: reduce` displays full readable contrast immediately.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies statement copy, editorial serif typography, GSAP animation hooks, and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1i-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/home/text-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/text-section.spec.tsx`

**Estimated scope:** Small (5 files)

---

### Task 4.1j-r: Responsive Conversion — Section 9 Text Section (Tailwind Breakpoints)

**Description:** Convert `TextSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, fluid serif font sizing/line-height, and zero horizontal overflow while preserving strict `1440px` desktop proportions.

**Acceptance criteria:**

- [x] Fluid `Instrument Serif` scale and vertical padding adapt cleanly across `320px`, `sm`, `md`, `lg`, `xl`, and `1440px` with unified storefront gutters and zero horizontal overflow.
- [x] Preserves crisp line balance and readable contrast at all viewport widths without clipping.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive typography, container gutters, and accessible markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1j  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/text-section.tsx`
- `frontend/web/test/text-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1k: Build Section 10 — Our Services Section (Desktop + GSAP)

**Description:** Build `OurServicesSection` (`frontend/web/src/components/home/our-services-section.tsx`) matching `ruvlora-design/our-services.jpg` and mount it on `frontend/web/src/app/page.tsx`.

**Acceptance criteria:**

- [x] Warm surface tokens (`#F7F3EC` / `--color-surface-subtle` or `#F6F2EA` matching `our-services.jpg`) documented in `DESIGN.md` and `frontend/web/src/app/globals.css`.
- [x] Renders 4 trust pillars separated by vertical `#CE9933` gold hairlines:
  1. `Straight From The Source` — `100% Genuine Fragrances, From Trusted Suppliers.`
  2. `Delivered To Your Doorstep` — `Anywhere Across Bangladesh, All 64 Districts.`
  3. `Top Brands, One Place` — `Designer, Niche & Arabian Perfumes In One Store.`
  4. `Cash On Delivery` — `Pay When It Reaches You.`
- [x] Each pillar renders the double-ring circular `#CE9933` gold icon badge (`@deemlol/next-icons` or exact vector match) paired with a restrained GSAP `ScrollTrigger` staggered pillar entrance (`once: true`, `prefers-reduced-motion` compliant).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies all 4 service pillars, copy, icon badges, dividers, and GSAP hooks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1j-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/home/our-services-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/our-services-section.spec.tsx`

**Estimated scope:** Small (5 files)

---

### Task 4.1k-r: Responsive Conversion — Section 10 Our Services (Tailwind Breakpoints)

**Description:** Convert `OurServicesSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront gutters, 1-column mobile → 2-column tablet → 4-column desktop grid, adaptive dividers, and zero horizontal overflow.

**Acceptance criteria:**

- [x] Pillars stack cleanly (`1 col` on `< sm`, `2 cols` on `sm`/`md`, `4 cols` on `lg+`) with unified storefront container gutters and zero horizontal overflow.
- [x] Vertical gold dividers adapt cleanly across breakpoints without awkward orphaned borders.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive grid classes and accessible structure.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1k  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/our-services-section.tsx`
- `frontend/web/test/our-services-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1l: Build Section 11 — Men Collection (`The Gentleman's Collection`, Desktop + GSAP)

**Description:** Build `MenCollectionSection` (`frontend/web/src/components/home/men-collection-section.tsx`) matching `ruvlora-design/gentleman's-collection.jpg` using the shared `ProductCard` component (`৳` BDT pricing + mandatory quick-action animations) and mount it on `frontend/web/src/app/page.tsx`.

**Acceptance criteria:**

- [x] Centered `Instrument Serif` heading (`The Gentleman's Collection`) flanked symmetrically by `#CE9933` gold hairlines.
- [x] 4-column desktop editorial product grid using shared `ProductCard` (`aspect-[302/360]` `#F0F0F4` frame, `৳` BDT pricing with compare-at strikethrough, top-right Add to Favourite micro-bloom, bottom Add to Cart hover/focus reveal per `DESIGN.md` §5.1.1) and optional bottom CTA (`/shop?gender=male`) if applicable.
- [x] Restrained GSAP `ScrollTrigger.batch` staggered card entrance (`y: 16 → 0`, `0.6s`, `0.07s` stagger, `once: true`, `prefers-reduced-motion` compliant).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies section heading, 4 men's fragrance cards, `৳` BDT pricing, quick-action animations, and GSAP hooks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1k-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/men-collection-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/men-collection-section.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1l-r: Responsive Conversion — Section 11 Men Collection (Tailwind Breakpoints)

**Description:** Convert `MenCollectionSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, `1-col` (`< sm`) / `2-col` (`sm`/`md`) / `4-col` (`lg+`) grid, visible mobile Add to Cart buttons (`≥ 44px`), and zero horizontal overflow.

**Acceptance criteria:**

- [x] Responsive product grid adapts cleanly across `320px–1440px` with unified gutters and zero horizontal overflow.
- [x] Mobile & tablet cards show solid `≥ 44px` Add to Cart controls while desktop (`lg+`) preserves hover/focus reveal.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive grid classes and accessible controls.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1l  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/men-collection-section.tsx`
- `frontend/web/test/men-collection-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1m: Build Section 12 — Promotion Banner Section (`Scent for Everyone`, Desktop + GSAP)

**Description:** Build `PromotionBannerSection` (`frontend/web/src/components/home/promotion-banner-section.tsx`) matching `ruvlora-design/promotion-banner-section.jpg` using `frontend/web/public/banner/couple-holding-perfumes.webp` and mount it on `frontend/web/src/app/page.tsx`.

**Acceptance criteria:**

- [x] Warm bronze-umber panel surface token documented in `DESIGN.md` and `frontend/web/src/app/globals.css`.
- [x] Split editorial banner inside the unified `1440px` container: left photographic panel (`/banner/couple-holding-perfumes.webp`), right warm dark-olive/bronze panel with `Instrument Serif` heading (`Scent for Everyone`), supporting copy (`"Perfumes for him, for her and for everyone. Explore Middle Eastern, niche and designer fragrances, all 100% authentic and made to last. There's a note for every mood and every moment. Whether it's your daily signature or a scent for special occasions, you'll find it here. Delivered across Bangladesh."`), and underlined `Shop Your Fragrance` CTA link (`/shop`).
- [x] Restrained GSAP `ScrollTrigger` editorial reveal (`once: true`, `prefers-reduced-motion` compliant) on copy/CTA without hiding the visual behind long delays.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies banner image, heading, copy, `Shop Your Fragrance` link, tokens, and GSAP hooks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1l-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/app/globals.css`
- `frontend/web/src/components/home/promotion-banner-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/promotion-banner-section.spec.tsx`

**Estimated scope:** Small (5 files)

---

### Task 4.1m-r: Responsive Conversion — Section 12 Promotion Banner (Tailwind Breakpoints)

**Description:** Convert `PromotionBannerSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` with stacked image-above-copy on mobile/tablet (`< lg`), side-by-side split on `lg+`, unified container gutters, `≥ 44px` mobile CTA tap target, and zero horizontal overflow.

**Acceptance criteria:**

- [x] Photo and editorial copy panel stack cleanly on `< lg` with proper `aspect` framing (`object-cover`) and align side-by-side on `lg+` (`1440px` fidelity).
- [x] `Shop Your Fragrance` link meets `≥ 44px` tap target on mobile (`< md`) with zero horizontal overflow.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive stacking classes, gutters, and accessible CTA markup.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1m  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/promotion-banner-section.tsx`
- `frontend/web/test/promotion-banner-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Task 4.1n: Build Section 13 — Women Collection (`Her Signature Scent`, Desktop + GSAP)

**Description:** Build `WomenCollectionSection` (`frontend/web/src/components/home/women-collection-section.tsx`) matching `ruvlora-design/her-signature-scent.jpg` using the shared `ProductCard` component (`৳` BDT pricing + mandatory quick-action animations) and mount it on `frontend/web/src/app/page.tsx`.

**Acceptance criteria:**

- [x] Centered `Instrument Serif` heading (`Her Signature Scent`) flanked symmetrically by `#CE9933` gold hairlines.
- [x] 4-column desktop editorial product grid using shared `ProductCard` (`aspect-[302/360]` `#F0F0F4` frame, `৳` BDT pricing with compare-at strikethrough, top-right Add to Favourite micro-bloom, bottom Add to Cart hover/focus reveal per `DESIGN.md` §5.1.1) linking women's collection discovery cleanly (`/shop?gender=female`).
- [x] Restrained GSAP `ScrollTrigger.batch` staggered card entrance (`y: 16 → 0`, `0.6s`, `0.07s` stagger, `once: true`, `prefers-reduced-motion` compliant).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies section heading, 4 women's fragrance cards, `৳` BDT pricing, quick-action animations, and GSAP hooks.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 4.1m-r  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/women-collection-section.tsx`
- `frontend/web/src/app/page.tsx`
- `frontend/web/test/women-collection-section.spec.tsx`

**Estimated scope:** Small (4 files)

---

### Task 4.1n-r: Responsive Conversion — Section 13 Women Collection (Tailwind Breakpoints)

**Description:** Convert `WomenCollectionSection` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, `1-col` (`< sm`) / `2-col` (`sm`/`md`) / `4-col` (`lg+`) grid, visible mobile Add to Cart buttons (`≥ 44px`), and zero horizontal overflow.

**Acceptance criteria:**

- [x] Responsive product grid adapts cleanly across `320px–1440px` with unified gutters and zero horizontal overflow.
- [x] Mobile & tablet cards show solid `≥ 44px` Add to Cart controls while desktop (`lg+`) preserves hover/focus reveal.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive grid classes and accessible controls.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.1n  
**Files likely touched:**

- `DESIGN.md`
- `frontend/web/src/components/home/women-collection-section.tsx`
- `frontend/web/test/women-collection-section.spec.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint: Landing Page Sections 1–13 (4.1)

- [x] Section 1: Menu Header (`StorefrontHeader`) matches `ruvlora-design/menu.jpg` and is responsive across `320px–1440px`.
- [x] Section 2: Menu Navigation Buttons (`MenuNavBar`) matches `ruvlora-design/navbar.jpg`, uses GSAP entrance + hover-only gliding underline, and is responsive across `320px–1440px`.
- [x] Section 3: Banner / Hero Section (`HeroBanner`) matches owner design (`4.1d`) and passes responsive breakpoints (`4.1d-r`) with zero CLS and high-priority LCP image.
- [x] Section 4: Brand Logo Marquee (`BrandLogoMarquee`) matches owner design (`4.1e`) and passes responsive breakpoints (`4.1e-r`) while honouring `prefers-reduced-motion`.
- [x] Section 5: Best Selling Fragrances (`BestSellingSection`) built with custom GSAP 3D concave carousel (`4.1f`) and passes responsive breakpoints (`4.1f-r`).
- [x] Section 6: Seasonal Fragrances — `Winter’s Most Wanted Scents` (`SeasonalFragrancesSection`) built as 12-card normal editorial grid (`grid-cols-1` capped to 4 on `< sm` / `sm:grid-cols-2` / `lg:grid-cols-4`) on `#FEF9EF` (`--color-surface-warm`) with `View All Winter Collection` CTA (`4.1g` & `4.1g-r`).
- [x] Section 7: Expanded Brands Mega-Menu on hover/focus (`4.1h` & `4.1h-r`) matches `ruvlora-design/expanded-navbar.jpg` + owner-provided images and is responsive across `320px–1440px`.
- [x] Section 8: Storefront Footer Section (`StorefrontFooter`, `4.1i` & `4.1i-r`) matches `ruvlora-design/footer.jpg` + owner-provided images and is responsive across `320px–1440px`.
- [x] Section 9: Text Section (`TextSection`, `4.1j` & `4.1j-r`) matches `ruvlora-design/text-section.jpg` with restrained GSAP contrast reveal and is responsive across `320px–1440px`.
- [x] Section 10: Our Services (`OurServicesSection`, `4.1k` & `4.1k-r`) matches `ruvlora-design/our-services.jpg` with 4 gold-badge trust pillars and is responsive across `320px–1440px`.
- [x] Section 11: Men Collection — `The Gentleman's Collection` (`MenCollectionSection`, `4.1l` & `4.1l-r`) matches `ruvlora-design/gentleman's-collection.jpg` with `৳` BDT pricing and is responsive across `320px–1440px`.
- [x] Section 12: Promotion Banner — `Scent for Everyone` (`PromotionBannerSection`, `4.1m` & `4.1m-r`) matches `ruvlora-design/promotion-banner-section.jpg` using `/banner/couple-holding-perfumes.webp` and is responsive across `320px–1440px`.
- [x] Section 13: Women Collection — `Her Signature Scent` (`WomenCollectionSection`, `4.1n` & `4.1n-r`) matches `ruvlora-design/her-signature-scent.jpg` with `৳` BDT pricing and is responsive across `320px–1440px`.
- [ ] Plan any remaining Landing Page sections with owner (Desktop → Responsive `-r` paired tasks) or advance to Page 2 (`/shop`).

---

### Page 2: Shop & Catalog Page (`/shop`)

### Task 4.2a: Configure `nuqs` search params & Desktop Filter Sidebar

**Description:** Define `nuqs` URL search param parsers (brand, concentration, fragrance notes, gender, price range) and build the desktop filter sidebar for `/shop`.

**Acceptance criteria:**

- [x] Filter selections update URL query parameters seamlessly via `nuqs`.
- [x] Multi-filter sidebar works on desktop viewports.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies `nuqs` filtering/sorting/pagination helpers and desktop `/shop` SSR rendering.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Checkpoint 4.1  
**Files likely touched:**

- `frontend/web/src/lib/search-params.ts`
- `frontend/web/src/lib/shop-catalog.ts`
- `frontend/web/src/components/shop/filter-sidebar.tsx`
- `frontend/web/src/components/shop/shop-product-card.tsx`
- `frontend/web/src/components/shop/shop-catalog-client.tsx`
- `frontend/web/src/app/shop/page.tsx`
- `frontend/web/test/shop-page.spec.tsx`

**Estimated scope:** Medium (7 files)

---

### Task 4.2b: Build Mobile `vaul` Filter Drawer & `/shop` catalog grid page

**Description:** Build mobile bottom-sheet filter drawer (`vaul`) and `/shop` responsive product grid with WebP/AVIF images, concentration badge, and BDT pricing.

**Acceptance criteria:**

- [x] Bottom sheet filter drawer (`vaul`) works on mobile.
- [x] Product grid renders responsive cards (`grid-cols-2` mobile → `lg:grid-cols-3` → `xl:grid-cols-4`) with WebP images, concentration/size metadata, and price in BDT, with a clean single-row mobile utility bar (`Filters` + `Sort`).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies `vaul` filter drawer trigger, mobile utility bar, `nuqs` filtering ("Woody" + "EDP"), and 2-column mobile grid.
- [x] Build succeeds: Next.js page build completes cleanly.

**Dependencies:** Task 4.2a  
**Files likely touched:**

- `frontend/web/src/components/shop/filter-sidebar.tsx`
- `frontend/web/src/components/shop/filter-drawer.tsx`
- `frontend/web/src/components/shop/shop-catalog-client.tsx`
- `frontend/web/src/components/shop/shop-product-card.tsx`
- `frontend/web/src/app/shop/page.tsx`
- `frontend/web/test/shop-page.spec.tsx`

**Estimated scope:** Small (6 files)

---

### Page 3: Product Detail Page (`/product/[slug]`)

### Task 4.3a: Build RSC Fragrance Note Pyramid & Image Gallery components

**Description:** Create server-rendered Fragrance Note Pyramid visualizer (top, heart, base notes with category badges) and responsive product image gallery matching `ruvlora-design/product-page.jpg` and `ruvlora-design/product-details.jpg`.

**Acceptance criteria:**

- [x] Visual fragrance note pyramid clearly displays top, heart, and base notes with category badges.
- [x] Image gallery displays perfume photography with WebP/AVIF support and matches owner design references (`ruvlora-design/product-page.jpg` & `ruvlora-design/product-details.jpg`).

**Verification:**

- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.2b  
**Files likely touched:**

- `frontend/web/src/components/product/note-pyramid.tsx`
- `frontend/web/src/components/product/image-gallery.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.3b: Build Variant Picker & RSC Product Detail Page (`/product/[slug]`)

**Description:** Create interactive bottle variant picker (ml, BDT price, stock availability) and 100% RSC `/product/[slug]` page matching `ruvlora-design/product-page.jpg` and `ruvlora-design/product-details.jpg` with zero client JS hydration for static description.

**Acceptance criteria:**

- [x] Server-rendered product detail page with zero client JS hydration for static description.
- [x] Variant selector switches bottle sizes (e.g. 50ml, 100ml) and dynamically updates BDT price and stock availability, matching `ruvlora-design/product-page.jpg` and `ruvlora-design/product-details.jpg`.

**Verification:**

- [x] Manual check: Inspect page source in browser; verify note pyramid is pre-rendered in HTML.
- [x] Build succeeds: Next.js RSC compilation succeeds.

**Dependencies:** Task 4.3a  
**Files likely touched:**

- `frontend/web/src/components/product/variant-picker.tsx`
- `frontend/web/src/app/product/[slug]/page.tsx`

**Estimated scope:** Small (2 files)

---

### Add-to-Cart Sidebar & Cart State

### Task 4.4a: Build Persistent Zustand 5.1 Cart Store with stock cap, sidebar state & Vitest tests

**Description:** Implement Zustand 5.1 cart store persisted to `localStorage` with add, remove, quantity update, stock cap enforcement, BDT subtotal calculation, and Add-to-Cart sidebar open/close state (`isOpen`, `openCart`, `closeCart`, auto-opening on `addItem`).

**Acceptance criteria:**

- [x] Supports quantity adjustments, variant removal, and stock cap enforcement.
- [x] Cart items persist across page reloads while UI sidebar state (`isOpen`) opens automatically on `addItem` (or manual header cart click) and stays closed on fresh reload.

**Verification:**

- [x] Tests pass: Vitest test verifies Zustand cart actions (add, remove, cap at stock, and `isOpen` auto-open behavior).

**Dependencies:** Task 4.3b  
**Files likely touched:**

- `frontend/web/src/stores/cart-store.ts`
- `frontend/web/test/cart-store.spec.ts`

**Estimated scope:** Small (2 files)

---

### Task 4.4b: Build Auto-Opening Add-to-Cart Sliding Sidebar (`vaul`) & Header Cart Wiring

**Description:** Build mobile-friendly sliding Add-to-Cart sidebar (`CartSidebar` / `CartDrawer` via `vaul` with `data-lenis-prevent`), sliding from right on desktop and bottom on mobile, automatically appearing when an item is added from product cards or `/product/[slug]`, displaying the added items summary, quantity controls, BDT subtotal, and navigation to View Cart (`/cart`) & Checkout (`/checkout`), plus wiring `StorefrontHeader` cart count badge and trigger.

**Acceptance criteria:**

- [x] Sidebar opens automatically whenever an item is added to cart and slides smoothly from right on desktop and bottom on mobile (`data-lenis-prevent` on scrollable list).
- [x] Displays added items summary (thumbnail, title, bottle size/variant, unit/line price in BDT), quantity steppers, item removal, BDT subtotal, `View Cart` link (`/cart`), and `Proceed to Checkout` CTA (`/checkout`).
- [x] Header cart button reflects live cart count and opens the sidebar on click.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies auto-open on `addItem`, added items summary rendering, quantity controls, and links to `/cart` and `/checkout`.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.4a  
**Files likely touched:**

- `frontend/web/src/components/cart/cart-drawer.tsx`
- `frontend/web/src/components/cart/cart-item.tsx`
- `frontend/web/src/components/layout/header.tsx`
- `frontend/web/src/components/product/product-card.tsx`
- `frontend/web/test/cart-drawer.spec.tsx`

**Estimated scope:** Medium (5 files)

---

### Page 4: View Cart Page (`/cart`)

### Task 4.5a: Build View Cart Page (`/cart`) — Line Items, Order Summary & Empty State (Desktop + GSAP)

**Description:** Build the dedicated full-page View Cart route (`/cart`) displaying all cart line items, bottle variant details, stock-capped quantity steppers, item removal, empty-cart recovery CTA (`/shop`), BDT order summary card with `Proceed to Checkout` CTA (`/checkout`), and restrained GSAP entrance animation.

**Acceptance criteria:**

- [x] Dedicated `/cart` page renders full line-item table/list (product thumbnail, link to `/product/[slug]`, bottle size/ml, stock-capped `+`/`-` quantity controls, remove button, line subtotal in BDT) and empty state with link to `/shop`.
- [x] Order summary panel calculates live BDT subtotal, displays delivery fee estimate notice (calculated by delivery zone at checkout), and provides `Proceed to Checkout` (`/checkout`) and `Continue Shopping` (`/shop`) actions.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies `/cart` item list, quantity steppers, removal, empty state, and BDT subtotal calculations.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.4b  
**Files likely touched:**

- `frontend/web/src/components/cart/cart-page-client.tsx`
- `frontend/web/src/components/cart/cart-summary.tsx`
- `frontend/web/src/app/cart/page.tsx`
- `frontend/web/test/cart-page.spec.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 4.5b: Responsive Conversion — View Cart Page (`/cart`) (Tailwind Breakpoints)

**Description:** Convert the `/cart` View Cart page across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), and `1440px` using unified storefront container gutters, stacked mobile cards (`< lg`), `≥ 44px` touch targets, sticky/accessible mobile checkout bar, and zero horizontal overflow.

**Acceptance criteria:**

- [x] Cart line items and order summary stack cleanly on mobile/tablet (`< lg`) and align side-by-side on desktop (`lg+`) with unified storefront container gutters and zero horizontal overflow.
- [x] Quantity steppers, remove buttons, and checkout CTAs meet `≥ 44px` touch target dimensions on mobile (`320px+`).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test` verifies responsive layout classes and accessible controls.
- [x] Build succeeds: `pnpm --filter @ruvlora/web lint`, `typecheck`, and `build` pass cleanly.

**Dependencies:** Task 4.5a  
**Files likely touched:**

- `frontend/web/src/components/cart/cart-page-client.tsx`
- `frontend/web/src/components/cart/cart-summary.tsx`
- `frontend/web/test/cart-page.spec.tsx`

**Estimated scope:** Small (3 files)

---

### Page 5: Guest COD Checkout (`/checkout` & `/order-success/[orderNumber]`)

### Task 4.6a: Build Cloudflare Turnstile widget & COD Checkout Form

**Description:** Build Cloudflare Turnstile widget wrapper and COD checkout form collecting customer details, `+880` phone validation, and dynamic delivery zone fee calculation.

**Acceptance criteria:**

- [x] Validates Bangladeshi phone format (`+8801XXXXXXXXX`).
- [x] Delivery zone selector dynamically recalculates total BDT amount (Inside Dhaka 80 BDT, Sub-Dhaka 120 BDT, Outside Dhaka 150 BDT).
- [x] Cloudflare Turnstile widget verifies user interaction.

**Verification:**

- [x] Tests pass: Component test verifies form validation on malformed phone number.

**Dependencies:** Task 4.5b  
**Files likely touched:**

- `frontend/web/src/components/checkout/turnstile-widget.tsx`
- `frontend/web/src/components/checkout/checkout-form.tsx`

**Estimated scope:** Small (2 files)

---

### Task 4.6b: Build `/checkout` page & `/order-success/[orderNumber]` confirmation page

**Description:** Assemble `/checkout` page calling `POST /checkout/cod` and redirecting to `/order-success/[orderNumber]` confirmation page.

**Acceptance criteria:**

- [x] Single-page checkout with guest default calls `POST /checkout/cod` and redirects to `/order-success/[orderNumber]`.

**Verification:**

- [x] Manual check: Place test COD order and verify redirect to success page.
- [x] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.6a  
**Files likely touched:**

- `frontend/web/src/app/checkout/page.tsx`
- `frontend/web/src/app/order-success/[orderNumber]/page.tsx`

**Estimated scope:** Small (2 files)

---

### Storefront SEO & Discovery _(Deferred — run after Admin Product Management / pre-Phase 6)_

### Task 4.7a: Build JSON-LD schemas & SEO metadata helper _(superseded by R5.1)_

**Description:** Build JSON-LD structured data components (`Product`, `Offer`, `BreadcrumbList`, `Organization`) with BDT currency and Open Graph / Twitter card metadata helper. _(Deferred while active development shifts to Phase 5 Admin Panel.)_

**Acceptance criteria:**

- [ ] Product pages output valid `Product` and `Offer` JSON-LD schemas with BDT currency.
- [ ] Open Graph and Twitter card meta tags injected cleanly.

**Verification:**

- [ ] Tests pass: Rich Results test schema validation passes on generated JSON-LD.

**Dependencies:** Task 4.6b  
**Files likely touched:**

- `frontend/web/src/components/seo/json-ld.tsx`
- `frontend/web/src/lib/seo-metadata.ts`

**Estimated scope:** Small (2 files)

---

### Task 4.7b: Implement DB-driven `sitemap.ts` & `robots.ts` _(superseded by R5.2)_

**Description:** Configure dynamic `sitemap.ts` querying active products, brands, and CMS pages, plus `robots.ts`. _(Deferred while active development shifts to Phase 5 Admin Panel.)_

**Acceptance criteria:**

- [ ] `/sitemap.xml` dynamically queries active products, brands, and CMS pages.
- [ ] `/robots.txt` configured cleanly.

**Verification:**

- [ ] Manual check: Inspect `http://localhost:3000/sitemap.xml` and verify valid XML structure.
- [ ] Build succeeds: `pnpm --filter @ruvlora/web build` compiles cleanly.

**Dependencies:** Task 4.7a  
**Files likely touched:**

- `frontend/web/src/app/sitemap.ts`
- `frontend/web/src/app/robots.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Storefront Major Pages Complete (Phase 4)

- [x] Storefront home, shop, product, cart (`/cart`), checkout (`/checkout`), and order confirmation (`/order-success/[orderNumber]`) pages built.
- [x] Fragrance note pyramid pre-renders on server via RSC.
- [x] Filtering, auto-opening Add-to-Cart sidebar, `/cart` view, and Turnstile COD checkout UI operational.
- [ ] Dynamic sitemap and JSON-LD schemas (`Task 4.7a`–`4.7b`) completed before Phase 6 launch.

---

## Phase 5: Admin Management Panel (`frontend/admin`) — ACTIVE

> Page-level spec: [spec/SPEC-admin-pages.md](../spec/SPEC-admin-pages.md) (updated 2026-11-28).
> Auth foundation (`GET /admin/auth/me`, TOTP MFA login/enrolment, recovery, middleware route guard) is already completed under [tasks/plan-auth.md](./plan-auth.md).
> Missing API endpoints get their own `api` sub-task, placed just before the page that uses them (D4).
> Admin tests: `pnpm --filter @ruvlora/admin test` (Vitest). API tests: `pnpm --filter @ruvlora/api exec jest test/<spec>.spec.ts`.

---

### Phase 5.1: Admin Panel UI Redesign & Shell Foundation

### Task 5.1a: Admin UI Design System & Theme Tokens (`DESIGN.md` & `globals.css`)

**Description:** Capture the owner's provided Admin Panel UI design screenshots in `DESIGN.md`, define native Tailwind CSS v4 `@theme` / `@theme inline` tokens in `frontend/admin/src/app/globals.css` (without `[var(--...)]` bracket syntax per `GEMINI.md`), and configure typography and metadata in `frontend/admin/src/app/layout.tsx`.

**Acceptance criteria:**

- [x] Admin visual tokens (surfaces, inks, accents, borders, status pills, radii, shadows, typography) documented in `DESIGN.md` matching owner screenshots.
- [x] `frontend/admin/src/app/globals.css` exposes all admin design tokens via `@theme` / `@theme inline` with zero `[var(--...)]` arbitrary token classes.
- [x] `frontend/admin/src/app/layout.tsx` loads configured Google Fonts and applies the redesigned canvas/ink classes cleanly.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` passes existing admin unit tests.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin lint`, `typecheck`, and `build` compile cleanly.
- [ ] Manual check: Compare rendered typography, surface colors, and spacing against owner's Admin UI design screenshots.

**Dependencies:** Checkpoint 4  
**Files likely touched:**

- `DESIGN.md`
- `frontend/admin/src/app/globals.css`
- `frontend/admin/src/app/layout.tsx`

**Estimated scope:** Small (3 files)

---

### Task 5.1b: Redesign Shared UI Primitives & RBAC Dashboard Shell (Sidebar, Topbar, Mobile Bottom Nav)

**Description:** Redesign `frontend/admin/src/components/ui/*` (`button.tsx`, `badge.tsx`, `input.tsx`, plus reusable card/table/tabs primitives) to match the owner's Admin UI design, and build the shared `(dashboard)` layout shell (`AdminSidebar`, `AdminTopbar`, `AdminMobileNav`) wired to live `GET /admin/auth/me` with role-filtered navigation (`owner`, `manager`, `staff`).

**Acceptance criteria:**

- [x] Shared UI primitives match the owner's Admin UI design tokens, focus rings, and WCAG 2.2 AA contrast.
- [x] `(dashboard)/layout.tsx` renders desktop sidebar, topbar, and mobile bottom bar (`Dashboard · Orders · Queue · More`), filtering links strictly by role from `GET /admin/auth/me`.
- [x] Unauthenticated or unverified MFA sessions continue routing cleanly through existing auth guards.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` verifies role-based nav visibility (`owner`, `manager`, `staff`) and redesigned UI primitives.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin lint`, `typecheck`, and `build` compile cleanly.

**Dependencies:** Task 5.1a  
**Files likely touched:**

- `frontend/admin/src/components/ui/button.tsx`
- `frontend/admin/src/components/ui/badge.tsx`
- `frontend/admin/src/components/ui/input.tsx`
- `frontend/admin/src/components/layout/admin-nav.tsx`
- `frontend/admin/src/app/(dashboard)/layout.tsx`
- `frontend/admin/test/admin-nav.spec.tsx`

**Estimated scope:** Medium (5–6 files)

---

### Task 5.1c: Redesign Overview (`/`), Account (`/account`), Auth Polish, System Pages & Owner-Only Settings Guard (D1)

**Description:** Align `frontend/admin/src/app/(dashboard)/page.tsx`, `/account`, auth screens (`/login`, `/login/mfa`, `/forgot-password`, `/reset-password`), and system pages (`403`, `404`, `error.tsx`) with the redesigned Admin UI system, and tighten `backend/api/src/modules/settings/settings.controller.ts` so admin settings, delivery zones, and redirects routes require `@Roles('owner')` (Decision D1).

**Acceptance criteria:**

- [ ] Dashboard overview shell, `/account`, auth screens, and `403`/`404`/error pages match the redesigned Admin UI system.
- [ ] Direct visit to a role-forbidden route renders the `403` page with a link back (no silent redirect).
- [ ] `settings/admin*`, delivery-zone, and redirect admin endpoints return `403 Forbidden` for `manager` and `staff`.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/api exec jest test/settings.service.spec.ts` and `pnpm --filter @ruvlora/admin test` pass.
- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build` and `pnpm --filter @ruvlora/api build` compile cleanly.

**Dependencies:** Task 5.1b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/page.tsx`
- `frontend/admin/src/app/(dashboard)/account/page.tsx`
- `frontend/admin/src/app/forbidden/page.tsx`
- `backend/api/src/modules/settings/settings.controller.ts`
- `backend/api/test/settings.service.spec.ts`

**Estimated scope:** Medium (5 files)

---

## Checkpoint: Admin UI Redesign & Shell (5.1)

- [ ] Admin UI matches owner-provided design screenshots with zero `[var(--...)]` arbitrary token syntax.
- [ ] Admin authenticates with TOTP MFA, resolves role via `GET /admin/auth/me`, and renders role-filtered navigation.
- [ ] Owner-only settings/delivery-zone/redirect guards enforced (`403` for `manager`/`staff`).
- [ ] Review redesigned Admin Shell with owner before starting Phase 5.2 Product Management.

---

### Phase 5.2: Product Management Feature (Phased Multi-Page Workspace)

> **Phased Delivery:** Built incrementally across Listing & Workspace Shell (`5.2.0`), followed by the 6 dedicated Product Management pages: **1. Product Information** (`5.2.1`) → **2. Pricing & SEO** (`5.2.2`) → **3. Add Variants** (`5.2.3`) → **4. Media** (`5.2.4`) → **5. FAQ** (`5.2.5`) → **6. Related Products** (`5.2.6`).

#### Sub-Phase 5.2.0: Catalog Foundation, Products Listing & Workspace Shell

### Task 5.2.0a: DB + Shared Schemas — `product_faqs`, `related_products` & Admin Product Contracts

**Description:** Add `product_faqs` (`id`, `product_id`, `question`, `answer`, `sort_order`, `is_active`, timestamps) and `related_products` (`product_id`, `related_product_id`, `sort_order`) Drizzle ORM tables and SQL migration in `backend/api/src/database`, and expand `packages/shared/src/schemas/catalog.ts` with admin product update, pricing/SEO patch, variant CRUD, product media, FAQ, and related-product Zod schemas.

**Acceptance criteria:**

- [ ] `product_faqs` and `related_products` tables defined with cascade deletes, self-relation constraint (`product_id <> related_product_id`), and indexes.
- [ ] Migration generated cleanly and `packages/shared` exports validated TypeScript DTOs for all 6 Product Management pages.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/shared test` validates all new Zod schemas (including rejecting self-related products).
- [ ] Build succeeds: `pnpm --filter @ruvlora/shared build` and `pnpm --filter @ruvlora/api build` compile cleanly.

**Dependencies:** Checkpoint 5.1  
**Files likely touched:**

- `backend/api/src/database/schema/catalog.ts`
- `backend/api/src/database/migrations/<next_migration>.sql`
- `packages/shared/src/schemas/catalog.ts`
- `packages/shared/tests/schemas.test.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.2.0b: API — Admin Products List/CRUD + Brands & Notes Update/Delete

**Description:** Add admin catalog endpoints (`GET /admin/products` including inactive products, aggregate stock, and low/out flags; `GET /admin/products/:id`; `PATCH/DELETE /admin/products/:id` with order-reference protection) plus `PATCH/DELETE` endpoints for Brands and Fragrance Notes (returning `409 Conflict` when in use), triggering storefront cache revalidation on mutations.

**Acceptance criteria:**

- [ ] `GET /admin/products` supports search (`q`), brand, concentration, gender, active/featured, stock status (`in`/`low`/`out`), and pagination.
- [ ] `PATCH/DELETE` product endpoints restricted to `owner`/`manager` and block hard delete when referenced by orders.
- [ ] Brand and note deletion returns `409 Conflict` when linked to any product.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/api exec jest test/products-admin.spec.ts` and `test/brands-notes-admin.spec.ts`.
- [ ] Build succeeds: `pnpm --filter @ruvlora/api build` compiles cleanly.

**Dependencies:** Task 5.2.0a  
**Files likely touched:**

- `backend/api/src/modules/catalog/products.controller.ts`
- `backend/api/src/modules/catalog/products.service.ts`
- `backend/api/src/modules/catalog/brands.controller.ts`
- `backend/api/src/modules/catalog/notes.controller.ts`
- `backend/api/test/products-admin.spec.ts`

**Estimated scope:** Medium (5 files)

---

### Task 5.2.0c: UI — Products Listing Page (`/products`) & 6-Page Product Workspace Shell

**Description:** Build `/products` with `@tanstack/react-table` (search by name/brand/SKU, filters for brand/concentration/gender/active/featured/stock, URL-synced state via query params, variant sizes summary, BDT price range, stock badges, active toggle, read-only mode for `staff`, and first-run empty state), plus the shared `ProductEditorShell` layout (`/products/[id]/layout.tsx`) with stepped/tabbed navigation across the 6 Product Management pages.

**Acceptance criteria:**

- [ ] `/products` supports URL-synced search, filters, sorting, pagination, stock badges, and row navigation to `/products/[id]/information`.
- [ ] `ProductEditorShell` provides consistent header, product status/slug summary, unsaved-change awareness, and 6-page step/tab navigation (`Product Information`, `Pricing & SEO`, `Add Variants`, `Media`, `FAQ`, `Related Products`).

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/admin test` verifies products table filtering, staff read-only state, and 6-page workspace navigation.
- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build` compiles cleanly.

**Dependencies:** Task 5.2.0b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/products/page.tsx`
- `frontend/admin/src/components/products/products-table.tsx`
- `frontend/admin/src/app/(dashboard)/products/[id]/layout.tsx`
- `frontend/admin/src/components/products/product-editor-shell.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 5.2.0d: UI — Brands (`/catalog/brands`) & Fragrance Notes (`/catalog/notes`) Pages

**Description:** Build `/catalog/brands` (list with logo, country, product count, active toggle, and side-sheet create/edit with logo upload & SEO fields) ~~and `/catalog/notes`~~ — dropped: notes are entered as comma-separated Top/Heart/Base text fields on the product form (no notes page or admin endpoints). Staff get view-only access.

**Acceptance criteria:**

- [x] Brands and fragrance notes can be created, edited, and (when unused) deleted by `owner`/`manager`.
- [x] `staff` sees read-only views with mutation actions hidden/disabled.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` covers brands and notes management UI.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build` compiles cleanly.

**Dependencies:** Task 5.2.0b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/catalog/brands/page.tsx`
- `frontend/admin/src/app/(dashboard)/catalog/notes/page.tsx`
- `frontend/admin/src/components/catalog/brand-sheet.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint: Product Listing & Workspace Shell (5.2.0)

- [ ] `product_faqs` and `related_products` schema/migrations applied; admin catalog endpoints green.
- [ ] `/products` listing, Brands/Notes pages, and 6-tab `ProductEditorShell` operational.

---

#### Sub-Phase 5.2.1: Page 1 — Product Information

### Task 5.2.1a: Tiptap ProseMirror JSON Rich-Text Editor & Fragrance Notes Pyramid Selector

**Description:** Configure a restricted Tiptap ProseMirror JSON schema (`headings`, `bold`, `italic`, `bullet/ordered lists`, `blockquote`; no raw HTML or script injection), build the toolbar and `TiptapEditor` component, and build the `NotesSelector` component (Top / Heart / Base tiers with search and inline note creation).

**Acceptance criteria:**

- [x] Tiptap editor reads and emits pure ProseMirror JSON (`descriptionJson`) and rejects script tags/arbitrary attributes.
- [x] `NotesSelector` assigns fragrance notes across `top`, `heart`, and `base` tiers with search and inline create.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` (`tiptap-editor.spec.ts` and notes selector tests) pass.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build` compiles cleanly.

**Dependencies:** Task 5.2.0c  
**Files likely touched:**

- `frontend/admin/src/components/editor/schema-config.ts`
- `frontend/admin/src/components/editor/editor-toolbar.tsx`
- `frontend/admin/src/components/editor/tiptap-editor.tsx`
- `frontend/admin/src/components/products/notes-selector.tsx`
- `frontend/admin/test/tiptap-editor.spec.ts`

**Estimated scope:** Medium (5 files)

---

### Task 5.2.1b: UI — Product Information Page (`/products/new` & `/products/[id]/information`)

**Description:** Build Page 1 of the Product Management workspace matching the owner's UI design: `/products/new` (creates the product record and redirects to `/products/[id]/information` or continues to `Pricing & SEO`) and `/products/[id]/information` (Name, auto/editable kebab-case Slug, Brand selector + inline new brand, Concentration, Gender, Active/Featured flags, Tiptap Description, and Top/Heart/Base Notes Pyramid), with sticky save bar and unsaved-changes guard.

**Acceptance criteria:**

- [x] Creating a product on `/products/new` persists core info and transitions cleanly into `/products/[id]/*` sub-pages.
- [x] Editing `/products/[id]/information` validates against `packages/shared`, maps server errors to fields, and warns on unsaved navigation.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` verifies form validation, slug auto-generation, and save flow.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build` compiles cleanly.

**Dependencies:** Task 5.2.1a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/products/new/page.tsx`
- `frontend/admin/src/app/(dashboard)/products/[id]/information/page.tsx`
- `frontend/admin/src/components/products/product-information-form.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint: Page 1 — Product Information (5.2.1)

- [ ] Admins can create a new perfume and edit its core information, Tiptap description, and fragrance note pyramid.

---

#### Sub-Phase 5.2.2: Page 2 — Pricing & SEO

### Task 5.2.2a: UI — Pricing & SEO Page (`/products/[id]/pricing-seo`)

**Description:** Build Page 2 of the Product Management workspace (`/products/[id]/pricing-seo`) matching the owner's UI design: base display price in BDT (`৳`), sort order / featured merchandising controls, Meta Title and Meta Description inputs with live character counters, OG image upload/URL, Canonical URL, `noindex` toggle, and a live Google SERP snippet preview, saving via `PATCH /admin/products/:id`.

**Acceptance criteria:**

- [x] Displays and updates BDT base pricing (`basePrice`), `sortOrder`, `metaTitle`, `metaDescription`, `ogImageUrl`, `canonicalUrl`, and `noindex`.
- [x] Live character counters (e.g. 60-char title / 160-char description guidance) and SERP preview update as the user types.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` verifies SERP preview, character counters, and Zod validation on BDT price/URLs.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build` compiles cleanly.

**Dependencies:** Task 5.2.1b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/products/[id]/pricing-seo/page.tsx`
- `frontend/admin/src/components/products/product-pricing-seo-form.tsx`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Page 2 — Pricing & SEO (5.2.2)

- [ ] BDT base pricing and full SEO metadata save cleanly and reflect in product detail/storefront responses.

---

#### Sub-Phase 5.2.3: Page 3 — Add Variants

### Task 5.2.3a: API — Product Variants CRUD (`/admin/products/:id/variants`)

**Description:** Add dedicated variant endpoints (`GET/POST /admin/products/:id/variants`, `PATCH/DELETE /admin/products/:id/variants/:variantId`) enforcing unique SKUs, positive BDT price/volume, initial stock on creation (post-create stock changes route through Inventory adjust), and soft deactivation when referenced by historical orders.

**Acceptance criteria:**

- [ ] Supports creating, updating, and deactivating/deleting bottle variants (`ml`, `sku`, `price`, `compareAtPrice`, `lowStockThreshold`, `isActive`).
- [ ] Duplicate SKUs return `409 Conflict`; mutations revalidate storefront product cache.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/api exec jest test/product-variants-admin.spec.ts`.
- [ ] Build succeeds: `pnpm --filter @ruvlora/api build` compiles cleanly.

**Dependencies:** Task 5.2.0b  
**Files likely touched:**

- `backend/api/src/modules/catalog/products.controller.ts`
- `backend/api/src/modules/catalog/products.service.ts`
- `backend/api/test/product-variants-admin.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.2.3b: UI — Add Variants Page (`/products/[id]/variants`)

**Description:** Build Page 3 of the Product Management workspace (`/products/[id]/variants`) matching the owner's UI design: add/edit/deactivate bottle variants (`volumeMl`, auto-suggested `BRAND-NAME-CONC-ML` SKU, BDT `price`, `compareAtPrice`, initial `stockQuantity` on create with read-only link to Inventory adjust after creation, `lowStockThreshold`, `isActive`), with inline Zod validation.

**Acceptance criteria:**

- [x] Admins can add multiple bottle sizes (e.g. 30 ml, 50 ml, 100 ml), auto-generate SKUs, and edit prices/thresholds.
- [x] Existing variant stock is read-only with a direct link to `/inventory` adjustment; staff see read-only view.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` verifies variant form rows, SKU suggestion, and validation.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build` compiles cleanly.

**Dependencies:** Task 5.2.3a, Task 5.2.2a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/products/[id]/variants/page.tsx`
- `frontend/admin/src/components/products/variant-form.tsx`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Page 3 — Add Variants (5.2.3)

- [ ] Perfume bottle variants (ml, SKU, BDT price, threshold) can be added, updated, and deactivated cleanly.

---

#### Sub-Phase 5.2.4: Page 4 — Media

### Task 5.2.4a: API — Product Media Attach, Reorder, Primary & Delete (`/admin/products/:id/media`)

**Description:** Add product image management endpoints (`GET/POST /admin/products/:id/media`, `PATCH /admin/products/:id/media/reorder`, `PATCH /admin/products/:id/media/:imageId`, `DELETE /admin/products/:id/media/:imageId`) linking Sharp/R2 uploaded URLs to `product_images` with atomic `isPrimary`, `sortOrder`, `altText`, and optional `variantId` binding.

**Acceptance criteria:**

- [ ] Setting `isPrimary = true` atomically clears `isPrimary` on sibling images for that product.
- [ ] Reorder persists `sort_order` cleanly and triggers storefront cache revalidation.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/api exec jest test/product-media-admin.spec.ts`.
- [ ] Build succeeds: `pnpm --filter @ruvlora/api build` compiles cleanly.

**Dependencies:** Task 5.2.0b  
**Files likely touched:**

- `backend/api/src/modules/catalog/products.controller.ts`
- `backend/api/src/modules/catalog/products.service.ts`
- `backend/api/test/product-media-admin.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.2.4b: UI — Media Gallery Manager Page (`/products/[id]/media`)

**Description:** Build Page 4 of the Product Management workspace (`/products/[id]/media`) matching the owner's UI design: multi-image upload via `/admin/media/upload` (WebP/AVIF R2 pipeline), live thumbnails, keyboard-accessible drag/button reorder, `Set Primary` badge toggle, `altText` input, optional bottle `variantId` assignment, and delete confirmation.

**Acceptance criteria:**

- [x] Images upload to R2, attach to the product, reorder, set primary image, edit alt text, and link optionally to a specific variant.
- [x] Validation rejects unsupported types or files > 10MB with clear inline feedback.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` verifies media list ordering, primary selection, and alt text editing.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build` compiles cleanly.

**Dependencies:** Task 5.2.4a, Task 5.2.3b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/products/[id]/media/page.tsx`
- `frontend/admin/src/components/products/image-upload.tsx`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Page 4 — Media (5.2.4)

- [ ] R2 product images upload, reorder, set primary, and link to variants cleanly.

---

#### Sub-Phase 5.2.5: Page 5 — FAQ

### Task 5.2.5a: API — Product FAQs CRUD & Reorder (`/admin/products/:id/faqs`)

**Description:** Implement product FAQ endpoints (`GET/POST /admin/products/:id/faqs`, `PATCH /admin/products/:id/faqs/reorder`, `PATCH/DELETE /admin/products/:id/faqs/:faqId`) and include active FAQs ordered by `sort_order` in `ProductsService.getProductBySlug` for storefront consumption.

**Acceptance criteria:**

- [ ] Admins (`owner`/`manager`) can create, edit, reorder, toggle active, and delete product FAQs.
- [ ] Public `GET /catalog/products/:slug` returns active FAQs ordered by `sortOrder`.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/api exec jest test/product-faqs-admin.spec.ts`.
- [ ] Build succeeds: `pnpm --filter @ruvlora/api build` compiles cleanly.

**Dependencies:** Task 5.2.0a  
**Files likely touched:**

- `backend/api/src/modules/catalog/products.controller.ts`
- `backend/api/src/modules/catalog/products.service.ts`
- `backend/api/test/product-faqs-admin.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.2.5b: UI — Product FAQ Page (`/products/[id]/faq`)

**Description:** Build Page 5 of the Product Management workspace (`/products/[id]/faq`) matching the owner's UI design: add/edit FAQ items (question, answer, active toggle), keyboard-accessible reorder up/down or drag, empty state, and delete confirmation.

**Acceptance criteria:**

- [x] Admins can add, edit, reorder, toggle active state, and delete FAQs for a product.
- [x] Staff sees read-only FAQ list; all form inputs validate against shared `ProductFaqSchema`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` covers FAQ add/edit/reorder/delete states.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build` compiles cleanly.

**Dependencies:** Task 5.2.5a, Task 5.2.4b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/products/[id]/faq/page.tsx`
- `frontend/admin/src/components/products/product-faq-manager.tsx`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Page 5 — FAQ (5.2.5)

- [ ] Product FAQs persist, reorder, and surface cleanly in product responses.

---

#### Sub-Phase 5.2.6: Page 6 — Related Products

### Task 5.2.6a: API — Related Products Query & Sync (`/admin/products/:id/related`)

**Description:** Implement related-products endpoints (`GET /admin/products/:id/related`, `PUT /admin/products/:id/related` accepting ordered `relatedProductIds`) preventing self-linking and duplicates, and include active related products in `ProductsService.getProductBySlug`.

**Acceptance criteria:**

- [ ] `PUT /admin/products/:id/related` atomically replaces and orders linked product IDs while rejecting self-references (`400 Bad Request`).
- [ ] Public `GET /catalog/products/:slug` returns active related products in `sortOrder`.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/api exec jest test/related-products-admin.spec.ts`.
- [ ] Build succeeds: `pnpm --filter @ruvlora/api build` compiles cleanly.

**Dependencies:** Task 5.2.0a  
**Files likely touched:**

- `backend/api/src/modules/catalog/products.controller.ts`
- `backend/api/src/modules/catalog/products.service.ts`
- `backend/api/test/related-products-admin.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.2.6b: UI — Related Products Page (`/products/[id]/related`)

**Description:** Build Page 6 of the Product Management workspace (`/products/[id]/related`) matching the owner's UI design: searchable catalog picker (excluding the current product), selected related-products list with thumbnail/brand/BDT price, reorder controls, remove button, and save action.

**Acceptance criteria:**

- [x] Admins can search active/inactive catalog perfumes, add/remove related items, reorder display priority, and save changes.
- [x] Current product is excluded from picker results; staff sees read-only list.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin test` verifies search filtering, self-exclusion, reorder, and save payload.
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build` compiles cleanly.

**Dependencies:** Task 5.2.6a, Task 5.2.5b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/products/[id]/related/page.tsx`
- `frontend/admin/src/components/products/related-products-manager.tsx`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Product Management Feature Complete (5.2.6)

- [ ] Full 6-page Product Management workspace (**Product Information**, **Pricing & SEO**, **Add Variants**, **Media**, **FAQ**, **Related Products**) plus Brands & Notes operational end-to-end and matching owner UI screenshots.

---

### Phase 5.7: Storefront Go-Live — Live Catalog, Sales Menu & End-to-End Order Flow (PRIORITY — runs before the rest of 5.3)

**Why:** Admin can now create products, but the storefront still renders hard-coded dummy data and the order flow has not been proven end to end. Added 2026-11-28.

**Execution order:** `5.7.1` (live catalog) → `5.7.2` (order flow) → `5.3a–5.3c` (All Orders / detail) → `5.3d` (call note) → `5.7.3` (Sales submenus). `5.7.2` needs real variant IDs from `5.7.1`; Manual Order in `5.7.3` reuses the checkout service from `5.7.2`.

**Schema approvals (owner, 2026-11-28): APPROVED** for `5.3d` (`call_status`, `call_note`), `5.7.3b` (`orders.source`), `5.7.3c` (`carts`, `cart_items`) and `5.7.3d` (`wishlist_items`). Still ask first for any change to the order state machine in `5.7.2`, and for schema changes beyond those listed.

**Decision (2026-11-28): Call tracking is minimal.** No call attempts, call history, call counts, or call-queue page. Each order has only a short `call_status` (`not_called` | `called`) and a short free-text `call_note` (max 200 chars). Supersedes decision D3 and the old Tasks `5.3d`/`5.3e`.

---

#### Sub-Phase 5.7.1: Live Catalog on the Storefront (no dummy products)

### Task 5.7.1a: API — public catalog read endpoints (list, detail, filters)

**Description:** Verify and complete `GET /catalog/products` and `GET /catalog/products/:slug` so they can fully replace the static data: only `isActive` products, brand/category/gender/concentration/price/note filters, sort (popularity, newest, price), pagination, `bestSeller` / `newArrival` flags for the home page, and detail with variants (ml, price, compare-at, stock state), media, notes pyramid, FAQs and related products. Never expose draft products, cost, or raw stock counts (only in/low/out).

**Acceptance criteria:**

- [x] Query is Zod-validated (`PublicProductListQuerySchema` in `packages/shared`); response schemas shared with the web app.
- [x] Draft/inactive products return 404 by slug and never appear in lists.
- [x] Stock state derived from active variants (same rule as admin); out-of-stock products still listed, flagged.
- [x] Brand list endpoint returns only brands that have published products.

**Verification:**

- [x] Tests pass: focused Jest spec for public list filters, sort, pagination, draft exclusion.
- [x] `pnpm --filter @ruvlora/shared build` and `pnpm --filter @ruvlora/api typecheck`.

**Dependencies:** Checkpoint 5.2.6  
**Files likely touched:** `backend/api/src/modules/catalog/products.controller.ts`, `products.service.ts`, `packages/shared/src/schemas/catalog.ts`, `backend/api/test/catalog-public.spec.ts`

**Estimated scope:** Medium (4 files)

**Done 2026-11-29:** query/response schemas in `packages/shared` (`PublicProductListQuerySchema`, `PublicProductDetailSchema` ...); filter/sort/mapping in `catalog/public-catalog.ts`; storefront brands at `GET /catalog/brands/published` (plain `/catalog/brands` stays for the admin picker). Best seller = at least 1 unit sold (cancelled/returned excluded). **Open:** the web `category` filter (middle-eastern/designer/niche) has no DB column; needs an owner decision before 5.7.1c.

---

### Task 5.7.1b: Web — catalog data layer (server fetch, caching, mapping)

**Description:** Add `frontend/web/src/lib/catalog-api.ts`: typed server-side fetchers using the shared Zod schemas, `next` revalidate + cache tags (`products`, `product:<slug>`), mapping API payloads to the existing `StorefrontProduct` / `ShopProduct` view models so current components keep working. Graceful error and empty handling.

**Acceptance criteria:**

- [x] One module owns all catalog fetching; no component imports static product arrays.
- [x] API failure renders an error state, never stale dummy data.
- [x] Media URLs built from `NEXT_PUBLIC_MEDIA_URL`.

**Verification:**

- [x] Tests pass: Vitest for mappers and fetch error paths.

**Dependencies:** Task 5.7.1a  
**Files likely touched:** `frontend/web/src/lib/catalog-api.ts`, `frontend/web/src/lib/catalog-mappers.ts`, `frontend/web/test/catalog-api.spec.ts`

**Estimated scope:** Small (3 files)

**Done 2026-11-29:** `catalog-api.ts` (`fetchCatalogProducts`, `fetchCatalogProduct`, `fetchPublishedBrands`, typed `CatalogResult` errors, tag `products` on every fetch) and `catalog-mappers.ts` (`CatalogListItem` / `CatalogProductDetail` view models, Tiptap to plain-text paragraphs, `/products/placeholder.svg` image fallback). New view models carry only real API data: no `category`, reviews, SKU or stock counts, so 5.7.1c/d adapt components to them instead of the old `ShopProduct` / `ProductDetail`. The web app has no `/api/revalidate` route yet (the API posts tag `products` to it); add it in 5.7.1c.

---

### Pre-5.7.1c follow-ups (done 2026-11-29, owner decisions)

- [x] **Category:** stored on the brand (`brands.category`: `middle-eastern` | `designer` | `niche`, migration 0008, applied to dev). Set in the admin brand form; API filter `category`.
- [x] **Sorts:** API adds `best_selling` (units sold) and `discount` (cheapest variant % off).
- [x] **Notes:** API `notes` takes several values (comma or repeated), each matches a note slug or note family (any match).
- [x] **Revalidation:** web `POST /api/revalidate` (header `x-revalidate-secret`, tags `products`, `brands`, `product:<slug>`, expires immediately). The API sends the header, and brand changes refresh `products` too.
- [x] **Shop filters in the API (owner: keep the shop filters):** `brand` and `concentration` take several values; new `size` (active variant ml), `price` brackets (`min-max`, any match on the card price), `sale` (cheapest variant discounted) and `season` (case-insensitive; a season also lists All-Season products). `gender=male|female` also includes unisex; `unisex` is exact.
- **Known data issue:** notes saved by the product editor all get category `Aromatic` (`DEFAULT_NOTE_CATEGORY`), so family filters (Woody, Spicy…) match little until note categories are fixed. On `rayhaan-lion` the heart notes also duplicate the base notes. Needs its own task.

---

### Task 5.7.1c: Shop page (`/shop`) on live data

**Description:** Switch `/shop` (filters, sort, search, URL state) to the API. Server-side filtering and pagination replace `shop-catalog.ts` client filtering. Skeleton, empty ("no products yet"), no-results, and error states.

**Acceptance criteria:**

- [x] Admin-created and published product appears in `/shop`; unpublishing removes it after revalidation.
- [x] Filter/sort state stays in the URL (checked at 1440 and 390; full 320–1440 sweep in `5.7.1c-r`).

**Verification:**

- [x] Manual check: create a product in admin, publish, see it in `/shop`; unpublish, it disappears.
- [x] `pnpm --filter web typecheck && pnpm --filter web test`.

**Dependencies:** Task 5.7.1b  
**Files likely touched:** `frontend/web/src/app/shop/page.tsx`, `components/shop/shop-catalog-client.tsx`, `lib/search-params.ts`

**Estimated scope:** Small (3 files)

**Done 2026-11-29:** `app/shop/page.tsx` is a server component: nuqs `createLoader` reads the URL, `toCatalogListQuery` (`lib/shop-query.ts`) maps it to the API query (unsafe hand-edited values are dropped), and `fetchCatalogProducts` + `fetchPublishedBrands` load the data. The client uses `shallow: false` with a transition (grid dims while loading) and a 350 ms search debounce. States: error with Try Again, empty catalog, no results, out of stock (cart buttons disabled), `loading.tsx` skeleton. The Brands filter lists only brands with published products. `search-params.ts` now imports parsers from `nuqs/server`, because the client entry breaks server components. Verified live (draft, publish, filters, unpublish) and in headless Edge (brand click, sort, debounced search: one request). The cart page and product pages still use dummy data until 5.7.1d–f.

---

### Task 5.7.1c-r: `/shop` responsive pass (live data)

- [x] 320/640/768/1024/1280/1440: no horizontal overflow on grid, filter chips, no-results, and the mobile filter drawer.
- [x] Interactive targets at least 24px (breadcrumb inline links excepted).

**Done 2026-11-29:** grid is 3 columns from `md` (768) instead of 2 cards at ~340px; skeleton matches. Pagination is hidden on error/empty/no-results. State panels are tighter at 320 (`px-5 py-12`, 22px title). Mobile "Clear all" chip button and sidebar accordion/Clear All hit areas raised to 24px+ with negative margins (desktop layout unchanged). Error and empty-catalog panels share the no-results markup; checked by unit test, not live (the dev catalog has products).

---

### Task 5.7.1d-b: Checkout `?buyNow` deep link on live data

**Done 2026-11-29:** `app/checkout/page.tsx` loads the product with `fetchCatalogProduct`, and `lib/buy-now.ts` (`resolveBuyNowCartItem`, tested) picks the requested size, else the default, else any in-stock variant, with the real variant UUID and net price; qty clamped to 1..stock. Sold-out or unknown slug adds nothing and shows a toast. The client no longer imports dummy `product-details`. Verified live (in stock, sold out, unknown slug). Nothing in the app links to `?buyNow` today; PDP/shop Buy Now add to the cart and go to `/checkout`.

---

### Task 5.7.1d-c (bug): card add-to-cart creates real orders

**Done 2026-11-29:** cards built fake variant IDs (`<productId>-<size>`) because the public list had none, and `submitCodCheckout` then returned a preview receipt without creating an order. The API now sends `defaultVariant` per list item (cheapest in-stock, else cheapest; shared schema defaults to `null`), cards add that UUID and show its price, and checkout only builds a preview receipt when no API is configured; a non-UUID item throws a "remove and re-add" error. Tests in shared, api and web; verified live from `/shop`.

---

### Task 5.7.1d: Product detail page (`/product/[slug]`) on live data

**Description:** Render detail from the API: variant picker with real variant IDs and stock state, gallery from media, note pyramid, accordion, FAQs, related products, SEO metadata. Unknown/draft slug → `notFound()`. Add-to-cart uses real `productId` / `variantId` (UUIDs).

**Acceptance criteria:**

- [ ] Out-of-stock variants disabled; low-stock message shown.
- [ ] `generateMetadata` uses the product's SEO fields.
- [ ] Cart item carries real variant ID, name, size and image.

**Verification:**

- [ ] Manual check: open an admin-created product and add each variant to the cart.
- [ ] Tests pass: `pnpm --filter web test`.

**Dependencies:** Task 5.7.1b  
**Files likely touched:** `frontend/web/src/app/product/[slug]/page.tsx`, `components/product/variant-picker.tsx`, `components/product/variant-purchase-actions.tsx`, `lib/product-details.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.7.1d-r: Product page responsive pass (live data)

**Done 2026-11-29:** swept `/product/rayhaan-lion` (in stock) and the sold-out Liquid Brun at 320/640/768/1024/1280/1440 with every accordion open: no horizontal overflow; purchase area, note pyramid, FAQ and similar shelf hold up. Brand link and "View All" hit areas raised to 24px+ (negative margins, layout unchanged); breadcrumb inline links excepted. Content issues for the owner (admin data, not code): Rayhaan Lion's short description is Lattafa Khamrah text, and descriptions contain a literal `[Store Name]`.

---

### Task 5.7.1e: Home page, header search & brand pages on live data

**Description:** Replace home sections (best sellers, new arrivals, brands) and header search/brand links with API data. Hide a section entirely when it has no products rather than showing placeholders.

**Acceptance criteria:**

- [x] No home section shows hard-coded products.
- [x] Empty store renders a clean "collection coming soon" state, not a broken layout.

**Verification:**

- [ ] Manual check: with zero published products, home, shop and header render without errors.

**Dependencies:** Task 5.7.1b  
**Files likely touched:** `frontend/web/src/app/page.tsx`, `components/home/*`, `components/layout/header.tsx`, `lib/storefront-brands.ts`

**Estimated scope:** Medium (4–5 files)

---

### Task 5.7.1f: Remove dummy data & guard against regression

**Description:** Delete `SHOP_CATALOG_PRODUCTS`, `EXTRA_HOMEPAGE_PRODUCTS`, static product seeds and unused `/public/products/*` images. Bump the persisted cart store version so stale dummy items in customers' localStorage are discarded. Add a test that fails if static product arrays return.

**Acceptance criteria:**

- [x] `grep` for the removed constants returns nothing; build passes.
- [x] Old persisted carts migrate cleanly (dropped, no crash).

**Verification:**

- [x] `pnpm --filter web build && pnpm --filter web test`.

**Dependencies:** Tasks 5.7.1c–5.7.1e  
**Files likely touched:** `frontend/web/src/lib/shop-catalog.ts`, `lib/product-details.ts`, `stores/cart-store.ts`, `frontend/web/test/no-dummy-catalog.spec.ts`

**Estimated scope:** Small (4 files)

---

## Checkpoint: Live Catalog (5.7.1)

- [x] Every product the storefront shows comes from the backend; no static product data remains.
- [ ] Create → publish → visible, unpublish → hidden verified manually; web build, typecheck and tests pass.

---

#### Sub-Phase 5.7.2: Complete Customer Order Flow (storefront → backend → admin)

### Task 5.7.2a: Audit the current flow and write the gap list

**Description:** Trace cart → checkout → `POST /checkout/cod` → order → success page → admin list. Check against `checkout.service.ts`, `anti-fraud.service.ts`, delivery zones, coupons, Turnstile. Record gaps in this file (no code).

**Acceptance criteria:**

- [ ] Gap list covers: server-side price/stock revalidation, zone charge source, coupon, duplicate/blocklist handling, stock lock, status history, inventory log.

**Verification:**

- [ ] Gap list reviewed and tasks 5.7.2b–f adjusted.

**Dependencies:** Checkpoint 5.7.1  
**Files likely touched:** `tasks/todo.md`

**Estimated scope:** XS (1 file)

---

### Task 5.7.2b: API — hardened order placement transaction

**Description:** Make `POST /checkout/cod` authoritative: recompute prices and totals from DB variants (ignore client prices), validate each variant is active and in stock, apply zone charge from `delivery_zones` and coupon server-side, upsert the customer by phone, then in one transaction `SELECT … FOR UPDATE` the variants, decrement stock, insert order, items, `order_status_history` (`pending`), and `inventory_logs`. Rejections return field-level Zod errors (e.g. "only 2 left").

**Acceptance criteria:**

- [ ] Tampered client price has no effect on stored totals.
- [ ] Two concurrent orders for the last unit: one succeeds, one gets a 409 with a clear message.
- [ ] Idempotency key prevents double-submit duplicates.
- [ ] Anti-fraud (Turnstile, blocklist, duplicate suspicion) still runs and flags the order.

**Verification:**

- [ ] Tests pass: Jest specs for tamper, oversell race, blocklist, coupon, idempotency.

**Dependencies:** Task 5.7.2a  
**Files likely touched:** `backend/api/src/modules/orders/checkout.service.ts`, `orders.repository.ts`, `packages/shared/src/schemas/order.ts`, `backend/api/test/checkout.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.7.2c: Web — cart & checkout wired to the real API

**Description:** Cart revalidates items against the API on load (price/stock changes surface as messages). Checkout loads delivery zones and charges from the API, shows server field errors inline, handles out-of-stock/price-changed responses by updating the cart, and submits with Turnstile and an idempotency key. Cart clears only on success.

**Acceptance criteria:**

- [ ] Changed price or exhausted stock is shown before the customer can place the order.
- [ ] Submit button blocks double clicks; failed submit keeps the cart and form data.
- [ ] BDT / COD only; Bangladesh phone validation matches the API.

**Verification:**

- [ ] Tests pass: Vitest for cart revalidation and checkout error mapping.
- [ ] Manual check at 360px.

**Dependencies:** Task 5.7.2b  
**Files likely touched:** `frontend/web/src/lib/checkout-client.ts`, `components/checkout/checkout-form-client.tsx`, `components/cart/cart-page-client.tsx`, `stores/cart-store.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.7.2d: Order success page & order tracking

**Description:** `/order-success/[orderNumber]` reads the real order (signed access, not guessable by number alone). ~~`/track-order` for guests~~ dropped (owner, 2026-12-15): guests track only by registering with the same phone/email they ordered with; tracking lives in `/account/orders`. Show COD amount to prepare and delivery estimate.

**Acceptance criteria:**

- [ ] Unrelated visitors cannot read other people's orders; lookups are rate-limited.
- [ ] Status timeline reflects admin status changes.

**Verification:**

- [ ] Tests pass: API spec for tracking auth and rate limit.
- [ ] Manual check: place an order, move it to Confirmed in admin, see it in `/account/orders` after registering with that phone.

**Dependencies:** Task 5.7.2b  
**Files likely touched:** `backend/api/src/modules/orders/orders.controller.ts` (public tracking), `frontend/web/src/app/order-success/[orderNumber]/page.tsx`, `frontend/web/src/app/track-order/page.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 5.7.2e: Customer account — My Orders

**Description:** For logged-in customers, `/account/orders` lists orders (phone/email matched to the customer record) with detail and a "Cancel order" action while still `pending`. Cancelling restores stock in a transaction and logs history.

**Acceptance criteria:**

- [ ] Customers see only their own orders.
- [ ] Cancel allowed only in `pending`; stock restored with `inventory_logs` entry.
- [ ] Any change to the order state machine is confirmed with the owner first.

**Verification:**

- [ ] Tests pass: API spec for ownership and cancel-restores-stock.

**Dependencies:** Task 5.7.2d  
**Files likely touched:** `backend/api/src/modules/orders/orders.controller.ts`, `orders.service.ts`, `frontend/web/src/app/account/orders/page.tsx`, `backend/api/test/customer-orders.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.7.2f: Admin handling closes the loop (stock restore & history)

**Description:** Verify and fix admin status transitions for orders from the storefront: `cancelled`/`returned` restore stock transactionally with `inventory_logs`; every change writes `order_status_history` with actor and reason. Realtime notice and the `5.3a–c` list/detail show the new order.

**Acceptance criteria:**

- [ ] Cancel and return put stock back exactly once; repeat requests are rejected.
- [ ] Invalid transitions return 409.

**Verification:**

- [ ] Tests pass: transition and stock-restore Jest specs.

**Dependencies:** Task 5.7.2b (admin UI part pairs with `5.3c`)  
**Files likely touched:** `backend/api/src/modules/orders/orders-admin.service.ts`, `orders.repository.ts`, `backend/api/test/order-transitions.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.7.2g: E2E — full customer journey

**Description:** Playwright test (feeds `6.1a`/`6.1b`): browse live catalog → add variant → cart → checkout (Inside Dhaka) → success → tracking → admin confirms → ships → delivers. Also an out-of-stock and a tampered-price case.

**Acceptance criteria:**

- [ ] Journey passes against a seeded dev DB; stock decrements and history rows exist.

**Verification:**

- [ ] `pnpm --filter web exec playwright test cod-fulfillment-flow`.

**Dependencies:** Tasks 5.7.2c–5.7.2f, `5.3c`  
**Files likely touched:** `frontend/web/e2e/order-journey.spec.ts`, `frontend/web/playwright.config.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Order Flow (5.7.2)

- [ ] A real customer can order a live product from the storefront, track it, and admin can fulfil it; stock and history are correct at every step.

---

#### Sub-Phase 5.7.3: Admin Sidebar — Sales Submenus

> **Superseded 2026-11-30:** 5.7.3a–b are replaced by `tasks/todo-orders.md` (O-5, O-11, O-12). 5.7.3c Carts and 5.7.3d Wishlist stay here as later work.

**Target Sales menu (final, owner delegated extras to Claude 2026-11-28):** All Orders · Pending Confirmation · Add Manual Order · Carts · Wishlist · Returns & Cancellations, with Customers and Blocklist joining the group when Phase 5.5 lands. **Call Queue is removed** from the nav (see call-tracking decision).

**Extras decision:** include Pending Confirmation and Returns & Cancellations now (cheap saved filters on All Orders); Customers and Blocklist move under Sales in 5.5; the rest stay in the v1.1 backlog.

| Suggestion                           | Why it matters in BD COD                                                                   | Cost                                  | Recommendation                 |
| ------------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------- | ------------------------------ |
| **Pending Confirmation** (filter)    | One-click view of orders awaiting a phone call; replaces the call queue                    | Tiny (saved filter on All Orders)     | **Included now**               |
| **Returns & Cancellations** (filter) | RTO is the main COD loss; track reasons and stock restored                                 | Small (saved filter + reason summary) | **Included now**               |
| **Customers**                        | Order history, repeat buyers, phone lookup (already planned in `5.5`)                      | Planned                               | Move under Sales               |
| **Blocklist**                        | Fake-order phones/IPs (already planned in `5.5c`)                                          | Planned                               | Move under Sales               |
| **Coupons**                          | Promotions; schema exists, UI is v1.1 backlog                                              | Medium                                | Later                          |
| **Reviews moderation**               | Trust signal; v1.1 backlog                                                                 | Medium                                | Later                          |
| **Shipments / courier**              | Tracking number and courier per order (`courier_notes` exists); Steadfast/Pathao API later | Medium                                | Later                          |
| **Sales reports**                    | Revenue by day, product, brand, zone, RTO rate; export                                     | Medium                                | Later (after `5.4d` dashboard) |

### Task 5.7.3a: Sidebar restructure & route shells

**Description:** Update `nav-config.ts` Sales children to: All Orders (`/orders`), Pending Confirmation (`/orders?status=pending`), Add Manual Order (`/orders/new`), Carts (`/orders/carts`), Wishlist (`/orders/wishlists`), Returns & Cancellations (`/orders?status=cancelled,returned`); remove Call Queue and the mobile "Queue" tab (bottom bar becomes Dashboard · Orders · More). Create the three route shells with empty states so the links never 404. Roles: staff can view all four and add manual orders; only owner/manager can delete or convert.

**Acceptance criteria:**

- [ ] Sidebar shows the four items, active state correct, role filtering unchanged.
- [ ] Each new route renders a titled shell; `/orders/queue` removed.
- [ ] Spec `SPEC-admin-pages.md` updated (IA, sidebar table, mobile bar).

**Verification:**

- [ ] Tests pass: nav-config role-filter spec updated.
- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Checkpoint 5.7.1 (no hard dependency; can ship early)  
**Files likely touched:** `frontend/admin/src/components/layout/nav-config.ts`, `app/(dashboard)/orders/new/page.tsx`, `orders/carts/page.tsx`, `orders/wishlists/page.tsx`, `frontend/admin/test/nav-config.spec.ts`

**Estimated scope:** Medium (5 files)

---

### Task 5.7.3b: Add Manual Order (phone/WhatsApp/Facebook orders)

**Description:** `/orders/new` form: search or create customer by phone, add variants (live search, stock shown), delivery zone and address, optional discount, source (`phone` / `whatsapp` / `facebook` / `walk-in`), note. `POST /admin/orders/manual` reuses the `5.7.2b` placement transaction (stock lock, history, inventory log) but skips Turnstile and records the creating admin. **Schema change (approved 2026-11-28):** `orders.source varchar(20) not null default 'web'`.

**Acceptance criteria:**

- [ ] Manual order decrements stock and appears in All Orders with a source badge and creator.
- [ ] Prices come from the server, with an optional owner/manager-only discount.
- [ ] Usable on a 360px phone.

**Verification:**

- [ ] Tests pass: Jest spec for manual order (stock, source, role).
- [ ] `pnpm --filter @ruvlora/api db:check`.

**Dependencies:** Tasks 5.7.2b, 5.7.3a  
**Files likely touched:** `backend/api/src/database/schema/orders.ts`, migration, `orders-admin.controller.ts`, `packages/shared/src/schemas/order.ts`, `frontend/admin/src/app/(dashboard)/orders/new/page.tsx`

**Estimated scope:** Medium–Large (split UI into `5.7.3b-ui` if > 5 files)

---

### Task 5.7.3c: Carts — capture API & admin Carts page _(superseded by R6.1a–c)_

**Description:** Capture storefront carts server-side so staff can follow up on abandoned ones. **Schema change (approved 2026-11-28):** `carts` (id, session/customer id, phone/email if known, status `active|abandoned|converted`, subtotal, timestamps) and `cart_items`. Storefront syncs the cart (debounced, only after contact info is entered at checkout or the user is logged in). Admin `/orders/carts`: list with value, items, contact, age, status; "Convert to manual order"; abandoned = no activity for 24h; owner/manager can delete.

**Acceptance criteria:**

- [ ] Carts with a phone number show a tap-to-call/WhatsApp action; anonymous carts show value only.
- [ ] Placing an order marks the cart `converted`.
- [ ] Privacy: no cart data stored for visitors who have not reached checkout contact fields; retention 30 days.

**Verification:**

- [ ] Tests pass: Jest spec for cart upsert, abandon job, convert.
- [ ] Manual check: abandon a checkout, see it in admin.

**Dependencies:** Tasks 5.7.2c, 5.7.3a  
**Files likely touched:** `backend/api/src/database/schema/carts.ts`, migration, `backend/api/src/modules/orders/carts.*`, `frontend/web/src/lib/cart-sync.ts`, `frontend/admin/src/app/(dashboard)/orders/carts/page.tsx` (split API / web / admin into 3 sub-slices)

**Estimated scope:** Large (split `5.7.3c-api`, `5.7.3c-web`, `5.7.3c-admin`)

---

### Task 5.7.3d: Wishlist — storefront feature & admin Wishlist page _(superseded by R6.2a–c)_

**Description:** No wishlist exists today. Storefront: heart button on cards/detail, `/wishlist` page, guest list in localStorage merged into the account on login. **Schema change (approved 2026-11-28):** `wishlist_items` (customer_id, product_id, created_at; unique pair). Admin `/orders/wishlists`: products ranked by wishlist count (demand signal), drill down to customers (phone for follow-up), filter by in/out of stock.

**Acceptance criteria:**

- [ ] Guest and logged-in flows work; merge on login without duplicates.
- [ ] Admin sees top wishlisted products and who wishlisted them.

**Verification:**

- [ ] Tests pass: Jest spec for add/remove/merge; Vitest for guest store.

**Dependencies:** Tasks 5.7.1d, 5.7.3a  
**Files likely touched:** `backend/api/src/database/schema/wishlist.ts`, migration, `backend/api/src/modules/catalog/wishlist.*`, `frontend/web/src/stores/wishlist-store.ts`, `frontend/admin/src/app/(dashboard)/orders/wishlists/page.tsx` (split API / web / admin)

**Estimated scope:** Large (split into 3 sub-slices)

---

## Checkpoint: Sales Menu (5.7.3)

- [ ] All Sales submenus work, role-filtered, usable on phone; approved suggestions scheduled.

---

### Phase 5.3: Order Operations

> **Superseded 2026-11-30:** 5.3a–5.3h are replaced by `tasks/todo-orders.md` (plan `tasks/plan-orders.md`). 5.3d call status and 5.3f realtime notice are not scheduled there; pick them up after Checkpoint B if still wanted.

### Task 5.3a: API — order search/filters, notes endpoint & per-phone history

**Description:** Extend `GET /admin/orders` with search (order no., phone, name), status/date/zone/duplicate filters and status counts. Add `POST /admin/orders/:id/notes` (admin/courier notes) and a per-phone order history summary.

**Acceptance criteria:**

- [ ] List supports `q`, `status`, `from`, `to`, `zoneId`, `flag`, pagination, and returns per-status counts.
- [ ] Notes endpoint updates `admin_notes` / `courier_notes` (all roles).
- [ ] Order detail includes the phone's history: delivered / returned / cancelled counts.

**Verification:**

- [ ] Tests pass: focused Jest spec for orders admin filters and notes.

**Dependencies:** Checkpoint 5.2.6  
**Files likely touched:**

- `backend/api/src/modules/orders/orders-admin.controller.ts`
- `backend/api/src/modules/orders/orders-admin.service.ts`
- `packages/shared/src/schemas/order.ts`
- `backend/api/test/orders-admin.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.3b: Orders list page with status tabs, search & tap-to-call

**Description:** Build `/orders`: status tabs with counts, search, filters (date, zone, duplicate flag), status badges (text + icon), `tel:` action, URL-synced state. Uses a table on desktop and a card list on mobile.

**Acceptance criteria:**

- [ ] Tabs, search, and filters work and are kept in the URL.
- [ ] Mobile card layout is fully usable at 360px width.
- [ ] Skeleton, empty-per-tab, no-results, and error states.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.
- [ ] Manual check: filter by Pending on a 360px viewport and call a customer via `tel:`.

**Dependencies:** Task 5.3a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/orders/page.tsx`
- `frontend/admin/src/components/orders/orders-table.tsx`
- `frontend/admin/src/components/orders/status-badge.tsx`

**Estimated scope:** Small (3 files)

---

### Task 5.3c: Order detail page & status transition dialog

**Description:** Build the full page `/orders/[id]` (D2): customer block, items, BDT totals, zone, status timeline, notes, fraud panel (Turnstile, IP, duplicate flag, phone history), and a transition dialog offering only valid next states, with a required note/reason.

**Acceptance criteria:**

- [ ] Shows the full item breakdown, BDT pricing, delivery zone, and status history.
- [ ] Transition dialog offers only valid next states; reason required for cancel/return; role-limited (staff can't cancel or return).
- [ ] Admin and courier notes are editable.

**Verification:**

- [ ] Manual check: advance an order PENDING → CONFIRMED and verify the history entry.
- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.3b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/orders/[id]/page.tsx`
- `frontend/admin/src/components/orders/status-dialog.tsx`
- `frontend/admin/src/components/orders/order-timeline.tsx`

**Estimated scope:** Small (3 files)

---

### Task 5.3d: DB + API — simple call status & note (replaces call-attempt tracking)

**Decision 2026-11-28:** Ignore call history entirely. No attempt counter, no call log, no call queue. Each order only carries whether the customer was called and one short note. (Supersedes D3 and the former Tasks 5.3d/5.3e; `/orders/queue` is not built.)

**Description:** **Schema change (approved 2026-11-28):** add `orders.call_status varchar(12) not null default 'not_called'` (`not_called` | `called`) and `orders.call_note varchar(200)` via a Drizzle migration. Add `PATCH /admin/orders/:id/call` (all roles) taking `{ callStatus, callNote? }`; it updates the two columns only, with no history rows and no timestamps. Replace the 5.3a list/detail fields accordingly. Orders list shows a "Called / Not called" chip with a one-tap toggle; "Pending confirmation" is a filter on All Orders (`status=pending`), optionally `callStatus=not_called`. Order detail has the status select and the note field.

**Acceptance criteria:**

- [ ] Migration applies cleanly; `call_attempts` / `last_call_attempt_at` are never added.
- [ ] Endpoint is Zod-validated (note max 200 chars, trimmed); works for any order status.
- [ ] List filter `callStatus` works and is URL-synced; toggle and note are usable on a 360px phone.

**Verification:**

- [ ] Tests pass: focused Jest spec for the call endpoint and list filter.
- [ ] `pnpm --filter @ruvlora/api db:check` passes.

**Dependencies:** Task 5.3c  
**Files likely touched:**

- `backend/api/src/database/schema/orders.ts` + migration
- `backend/api/src/modules/orders/orders-admin.controller.ts`
- `packages/shared/src/schemas/order.ts`
- `frontend/admin/src/components/orders/call-status-control.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 5.3e: (Removed) Call queue page

Removed 2026-11-28 with the call-tracking decision. Staff use All Orders → Pending filter instead.

---

### Task 5.3f: New-order notice ✅ (2026-12-01)

**Description:** Show a non-blocking "N new orders" notice on Orders, plus a badge on the Orders nav item.

**Decision (2026-12-01): polling, not Supabase Realtime.** Admin auth is our own JWT, so Realtime would need anon read access to `orders` (customer phones/addresses). The admin polls `GET /admin/orders/new-count?since=` every 20 s while the tab is visible; no new dependency or schema change. Counts storefront (`source = web`) orders not in trash. "Seen" time lives in localStorage (`ruvlora_admin_orders_seen_at`), moves forward only, and is set from the server clock / newest order time.

**Acceptance criteria:**

- [x] New orders appear as a notice without disrupting the current view; clicking refreshes the list (or opens All Orders when the current filter would hide them).
- [x] Badge on Sales → All Orders (and on the Sales header when collapsed) and the mobile Orders tab.
- [x] A fresh load of the first page of All/Pending orders marks them seen.

**Verification:**

- [x] Tests: shared `tests/new-orders.test.ts`, api `test/new-orders.spec.ts`, admin `test/new-orders.spec.ts` + `test/new-orders-notice.spec.tsx`.
- [x] Live on dev DB (test API): baseline, 30-day count, invalid `since` = 400, `since` = newest order time returns 0 (millisecond rounding).
- [x] Owner check: place a test COD order and see the notice within ~20 s.

**Files:** `frontend/admin/src/lib/new-orders.ts`, `frontend/admin/src/components/orders/new-orders-notice.tsx`, sidebar, Orders page, API orders module, shared `order-admin.ts`.

---

### Task 5.3g: Dual-layout print CSS (A4 & 80mm thermal) & layout toggle

**Description:** Create `@media print` CSS for Standard A4 and 80mm POS thermal receipts, plus a layout toggle remembered per device.

**Acceptance criteria:**

- [ ] Toggle between "Standard A4 Invoice" and "80mm Thermal Receipt".
- [ ] Each layout prints without clipping or horizontal overflow.

**Verification:**

- [ ] Tests pass: print CSS validates without syntax errors.

**Dependencies:** Task 5.3c  
**Files likely touched:**

- `frontend/admin/src/styles/print-invoice.css`
- `frontend/admin/src/components/orders/print-layout-toggle.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.3h: Print invoice & packing slip page (single + bulk)

**Description:** Build `/orders/[id]/print` and bulk `/orders/print?ids=` showing the store header (from settings), order number, customer phone/address, items, BDT total, and "Cash on Delivery: collect ৳X".

**Acceptance criteria:**

- [ ] Single and bulk print previews render all required fields.

**Verification:**

- [ ] Manual check: A4 fits on one page; 80mm fits the receipt width.
- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.3g  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/orders/[id]/print/page.tsx`
- `frontend/admin/src/app/(dashboard)/orders/print/page.tsx`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Order Operations (5.3)

- [ ] Pending → confirmed → shipped flow works end to end from list and detail, including on a phone.
- [ ] Call status/note persist (no call history); print layouts verified in browser print preview.

---

### Phase 5.4: Inventory & Dashboard

### Task 5.4a: API — inventory stock list & dashboard summary

**Description:** Add `GET /admin/inventory` (variant stock with low/out status and filters) and `GET /admin/dashboard/summary?range=` (order counts, pending age, low-stock count, cancel/return rate; revenue only for owner/manager).

**Acceptance criteria:**

- [x] Both endpoints are role-guarded; staff responses omit revenue fields.

**Verification:**

- [x] Tests pass: focused Jest specs (`test/dashboard-inventory.spec.ts`, shared `tests/dashboard.test.ts`).

**Dependencies:** Checkpoint 5.3  
**Files likely touched:**

- `backend/api/src/modules/inventory/inventory.controller.ts`
- `backend/api/src/modules/dashboard/dashboard.controller.ts`
- `backend/api/src/modules/dashboard/dashboard.service.ts`
- `backend/api/test/dashboard-inventory.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.4b: Inventory stock page & adjust dialog

**Description:** Build `/inventory`: per-variant stock list defaulting to low/out, with an Adjust dialog (+/- quantity, type, required note). Staff view only.

**Acceptance criteria:**

- [x] Adjustments go through `POST /admin/inventory/adjust` and update the list; the note is required.

**Verification:**

- [x] Manual check (Edge, 1280 + 360 px): list, filters and Adjust dialog verified on the dev DB; the restock itself was not saved (the API path is covered by Jest).

**Dependencies:** Task 5.4a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/inventory/page.tsx`
- `frontend/admin/src/components/inventory/adjust-dialog.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.4c: Inventory audit log page (`/inventory/logs`)

**Description:** Log table showing time, SKU, change type, change, previous → new stock, a linked reference (order/admin), and note, with filters.

**Acceptance criteria:**

- [x] Every stock increment and decrement is shown with its reference linked (order number -> order; manual -> admin name; hard-deleted orders show "Deleted order").

**Verification:**

- [x] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.4b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/inventory/logs/page.tsx`

**Estimated scope:** XS (1 file)

---

### Task 5.4d: Dashboard (action strip, KPIs & lazy charts)

**Description:** Build `/`: action strip (pending to call + oldest age, confirmed awaiting shipment, low stock), KPIs by range, lazy-loaded Recharts (orders/revenue over time, status mix), and recent orders. Staff see no revenue.

**Acceptance criteria:**

- [x] Action strip links to Pending orders (Orders filter), Orders, and Inventory; first-run state explains the order flow.
- [x] ~~Charts bundle is split and lazy-loaded.~~ Superseded: the owner design (`ruvlora-design/admin-panel/Dashboard.svg`) has no charts, so none were built. Excel/PDF libraries stay lazy-loaded.

**Verification:**

- [x] Build succeeds; verified in Edge at 1440/1280/1024/768/360 against the dev DB.

**Dependencies:** Task 5.4c  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/page.tsx`
- `frontend/admin/src/components/dashboard/action-strip.tsx`
- `frontend/admin/src/components/dashboard/sales-chart.tsx`

**Estimated scope:** Small (3 files)

---

### Phase 5.5: Customers & Fraud

### Task 5.5a: API — customers directory & blocklist CRUD

**Description:** Add customer list/detail (order outcomes, total spent) with block/unblock, plus blocklist CRUD (`phone` | `ip`) with normalized phones. Owner/manager only.

**Acceptance criteria:**

- [x] Customer search by phone/name; detail includes order history outcomes.
- [x] Blocklist add/remove records `blocked_by` and reason; duplicates rejected.

**Verification:**

- [x] Tests pass: focused Jest spec (`test/customers-blocklist.spec.ts`).

**Dependencies:** Task 5.4d  
**Files likely touched:**

- `backend/api/src/modules/customers/customers.controller.ts`
- `backend/api/src/modules/customers/customers.service.ts`
- `backend/api/src/modules/customers/blocklist.controller.ts`
- `backend/api/test/customers-blocklist.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Task 5.5b: Customers directory & detail pages

**Description:** Build `/customers` (search, outcomes columns) and `/customers/[id]` (profile, order history, block/unblock with reason).

**Acceptance criteria:**

- [x] Return/cancel history is visible at a glance; block action requires a reason.

**Verification:**

- [x] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.5a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/customers/page.tsx`
- `frontend/admin/src/app/(dashboard)/customers/[id]/page.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.5c: Phone/IP fraud blocklist page

**Description:** Build `/customers/blocklist` with Phone / IP tabs, add (validated + normalized), remove with confirmation, and search.

**Acceptance criteria:**

- [x] Phone numbers and IPs can be added and removed from the COD blocklist.

**Verification:**

- [x] Manual check: add a test phone; checkout with it is rejected.

**Dependencies:** Task 5.5b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/customers/blocklist/page.tsx`

**Estimated scope:** XS (1 file)

---

### Phase 5.6: Storefront Banners & Settings

### Task 5.6a: API — banners CRUD & reorder

**Description:** Add banners CRUD, bulk reorder, and active/schedule fields; mutations revalidate `site-settings`.

**Acceptance criteria:**

- [x] Reorder persists `sort_order` atomically per display location.

**Verification:**

- [x] Tests pass: focused Jest spec (`test/banners.spec.ts`).

**Dependencies:** Task 5.5c  
**Files likely touched:**

- `backend/api/src/modules/marketing/banners.controller.ts`
- `backend/api/src/modules/marketing/banners.service.ts`
- `backend/api/test/banners.spec.ts`

**Estimated scope:** Small (3 files)

---

### Task 5.6b: Banners page with drag-and-drop (`@dnd-kit`)

**Description:** Build `/banners` grouped by location, with keyboard-accessible drag reorder, active toggle, schedule status (Scheduled/Live/Expired), and a sheet editor with desktop + mobile images.

**Acceptance criteria:**

- [x] Banners can be reordered (mouse and keyboard) and activated or deactivated.

**Verification:**

- [x] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.6a  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/banners/page.tsx`
- `frontend/admin/src/components/banners/banner-sheet.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.6c: Settings page — General, SEO & Delivery zones (owner) _(superseded by R2.1–R2.4)_

**Description:** Build `/settings` tabs: General (store name, logo, contact, invoice address), SEO (title template, default meta, OG image, GA4/GTM), and Delivery zones (3 tiers: charge ৳, coverage, days, active).

**Acceptance criteria:**

- [ ] Owner can edit delivery charges for Inside Dhaka, Sub-Dhaka, and Outside Dhaka.
- [ ] Owner can update branding, title templates, and tracking IDs.

**Verification:**

- [ ] Build succeeds: `pnpm --filter @ruvlora/admin build`.

**Dependencies:** Task 5.6b  
**Files likely touched:**

- `frontend/admin/src/app/(dashboard)/settings/page.tsx`
- `frontend/admin/src/components/settings/delivery-zones-form.tsx`

**Estimated scope:** Small (2 files)

---

### Task 5.6d: Settings — 301 Redirects tab _(superseded by R2.3)_

**Description:** Redirects list (source → target, 301/302, active, hit count) with add/edit/delete and validation (source starts with `/`, no loops).

**Acceptance criteria:**

- [ ] Redirects can be created, edited, toggled, and deleted; loops are rejected.

**Verification:**

- [ ] Manual check: create a redirect and confirm `GET /settings/redirects/resolve` returns it.

**Dependencies:** Task 5.6c  
**Files likely touched:**

- `frontend/admin/src/components/settings/redirects-table.tsx`

**Estimated scope:** XS (1 file)

---

## Checkpoint: Admin Panel Ready (Phase 5)

- [ ] Redesigned Admin UI matches owner screenshots and authenticates with TOTP MFA.
- [ ] Phased 6-page Product Management workspace (Product Information, Pricing & SEO, Add Variants, Media, FAQ, Related Products), Brands & Notes operational.
- [ ] Orders list, detail, status transitions, and dual print verified (including on a phone).
- [ ] Inventory stock and logs, dashboard, customers, blocklist, banners, settings, and redirects manageable.

### Deferred: v1.1 Admin Backlog

- Coupons & promotions · Reviews moderation · CMS pages (Tiptap) · Homepage sections · Audit-log viewer · Admin users & invitations

---

## Phase 6: System Verification, E2E Testing & Dokploy Production Packaging

### Task 6.1a: Configure Playwright 1.65 & E2E test environment _(superseded by R7.1)_

**Description:** Set up `frontend/web/playwright.config.ts` and test environment configuration for headless E2E execution.

**Acceptance criteria:**

- [ ] Playwright 1.65 configured for headless execution against staging/preview environment.

**Verification:**

- [ ] `pnpm --filter @ruvlora/web exec playwright --version` executes cleanly.

**Dependencies:** Task 4.7b, Task 5.6d  
**Files likely touched:**

- `frontend/web/playwright.config.ts`

**Estimated scope:** XS (1 file)

---

### Task 6.1b: Implement full COD fulfillment E2E test (`cod-fulfillment-flow.spec.ts`) _(superseded by R7.1)_

**Description:** Build Playwright E2E test simulating: browse catalog → add variant to cart → COD checkout → admin MFA login → confirm order → print invoice → stock ledger verified.

**Acceptance criteria:**

- [ ] Validates that stock decrements by exactly the purchased quantity after checkout.
- [ ] Verifies order status transition in admin and invoice print view.

**Verification:**

- [ ] Tests pass: Run `pnpm --filter @ruvlora/web exec playwright test` with all specs green.

**Dependencies:** Task 6.1a  
**Files likely touched:**

- `frontend/web/e2e/cod-fulfillment-flow.spec.ts`

**Estimated scope:** XS (1 file)

---

### Task 6.2: Execute Lighthouse mobile performance audit _(superseded by R7.3)_

**Description:** Audit storefront homepage and product detail page against the performance budget using mobile simulation (Lighthouse score ≥ 95, LCP < 2.0s, CLS < 0.05).

**Acceptance criteria:**

- [ ] Mobile Lighthouse score is ≥ 95.
- [ ] Largest Contentful Paint (LCP) is < 2.0 seconds on throttled 4G.
- [ ] Cumulative Layout Shift (CLS) is < 0.05.

**Verification:**

- [ ] Manual check: Run Lighthouse audit on production build and confirm green metrics.

**Dependencies:** Task 6.1b  
**Files likely touched:**

- `frontend/web/next.config.ts`

**Estimated scope:** XS (1 file)

---

### Task 6.3a: Verify multi-stage Dockerfiles (`web`, `admin`, `api`) _(dropped from launch: Vercel only, VPS is post-launch backlog)_

**Description:** Verify multi-stage Dockerfiles for `frontend/web`, `frontend/admin`, and `backend/api` using `turbo prune`, ensuring image sizes < 150MB each.

**Acceptance criteria:**

- [ ] Multi-stage Docker builds pass for all 3 apps with image sizes < 150MB each.

**Verification:**

- [ ] Build succeeds for all 3 Dockerfiles without layer caching errors.

**Dependencies:** Task 6.2  
**Files likely touched:**

- `frontend/web/Dockerfile`
- `frontend/admin/Dockerfile`
- `backend/api/Dockerfile`

**Estimated scope:** Small (3 files)

---

### Task 6.3b: Verify `docker-compose.prod.yml` orchestration & Dokploy deployment docs _(dropped from launch: Vercel only, VPS is post-launch backlog)_

**Description:** Test container orchestration via `docker-compose.prod.yml` on `dokploy-network` and verify `docs/docker-dokploy-deployment-guide.md` accuracy.

**Acceptance criteria:**

- [ ] `docker compose -f docker-compose.prod.yml up` starts all 3 services cleanly on `dokploy-network`.
- [ ] API healthcheck and frontend pages respond through container ports.

**Verification:**

- [ ] Tests pass: `docker compose -f docker-compose.prod.yml build` succeeds.
- [ ] Manual check: Dokploy deployment documentation in `docs/docker-dokploy-deployment-guide.md` matches compose configuration.

**Dependencies:** Task 6.3a  
**Files likely touched:**

- `docker-compose.prod.yml`
- `docs/docker-dokploy-deployment-guide.md`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Production Launch Ready (Phase 6)

- [ ] Playwright E2E test passes end-to-end.
- [ ] Mobile Lighthouse score is ≥ 95 with LCP < 2.0s.
- [ ] Docker Compose containers build cleanly and are ready for Dokploy VPS deployment.
- [ ] Review final checklist with human before cutover.
