# Spec: Admin Panel — Page Plan (`frontend/admin`)

> Status: **Updated 2026-12-01** (Sales section shipped) · Mode: **Operate** (task tools for a small team) · Source of truth for product facts: [`PRODUCT.md`](../PRODUCT.md), [`SPEC-architecture.md`](SPEC-architecture.md) §5–7.
> Visual direction & tokens for the Admin UI redesign are captured in `DESIGN.md` and `frontend/admin/src/app/globals.css` (Phase 5.1) from the owner's UI design screenshots.

## 1. Scope decisions (confirmed 2026-11-23; updated 2026-11-28)

- **Launch scope:** Admin UI redesign (Phase 5.1), phased 6-page Product Management workspace + Brands/Notes (Phase 5.2), Order Operations (Phase 5.3), Storefront Go-Live & Sales submenus (Phase 5.7), Inventory & Dashboard (Phase 5.4), Customers & Blocklist (Phase 5.5), Banners & Settings/Redirects (Phase 5.6), plus Account/MFA (already implemented under `tasks/plan-auth.md`).
- **Sales section (shipped 2026-12-01):** plan [`tasks/plan-orders.md`](../tasks/plan-orders.md), tasks O-1…O-16. Coupons moved out of the deferred list (O-14).
- **Deferred to "v1.1 admin":** Reviews moderation, CMS pages, Homepage sections, Audit-log viewer, Admin user management.
- **Devices:** desktop-first for catalog, inventory and settings. **Orders and order detail must work fully on a phone** (staff call customers and confirm on the go).
- **Volume:** up to ~50 orders/day at launch, a few hundred per day during sales. Orders are worked from the Orders list with a Pending filter; each order has only a called/not-called status and a short note (no call history).

## 2. Information architecture

```mermaid
flowchart LR
  Login["/login + /login/mfa"] --> Dash["/ Dashboard"]
  Dash --> Orders["/orders (+ ?status=pending)"]
  Orders --> NewOrder["/orders/new (manual order)"]
  Orders --> Trash["/orders/trash"]
  Orders --> Returns["/orders/returns"]
  Orders --> OrderDetail["/orders/[id]"]
  OrderDetail --> OrderEdit["/orders/[id]/edit"]
  OrderDetail --> Invoice["/orders/[id]/invoice"]
  Orders --> BulkInvoice["/orders/invoices?ids="]
  Dash --> Coupons["/sales/coupons"]
  Dash --> Reports["/sales/reports"]
  Dash --> Products["/products"]
  Products --> ProductNew["/products/new"]
  Products --> ProductInfo["/products/[id]/information"]
  ProductInfo --> ProductPricingSeo["/products/[id]/pricing-seo"]
  ProductPricingSeo --> ProductVariants["/products/[id]/variants"]
  ProductVariants --> ProductMedia["/products/[id]/media"]
  ProductMedia --> ProductFaq["/products/[id]/faq"]
  ProductFaq --> ProductRelated["/products/[id]/related"]
  Dash --> Catalog["/catalog/brands, /catalog/notes"]
  Dash --> Inventory["/inventory"]
  Inventory --> InvLogs["/inventory/logs"]
  Dash --> Customers["/customers"]
  Customers --> Blocklist["/customers/blocklist"]
  Dash --> Banners["/banners"]
  Dash --> Settings["/settings (General, SEO, Delivery zones, Redirects)"]
  Dash --> Account["/account"]
```

**Sidebar groups** (matches `frontend/admin/src/components/layout/nav-config.ts`; filtered by role, hidden rather than disabled when access is denied):

| Group              | Items                                                                                                       | Owner | Manager |          Staff          |
| ------------------ | ----------------------------------------------------------------------------------------------------------- | :---: | :-----: | :---------------------: |
| —                  | Dashboard                                                                                                   |  ✅   |   ✅    |           ✅            |
| Product Management | All Products · Image Gallery · Brands · Inventory                                                           |  ✅   |   ✅    |       👁 view only       |
| Product Management | Add New Product · Image Converter · Drafts                                                                  |  ✅   |   ✅    |           ❌            |
| Sales              | All Orders · Pending Confirmation · Manual Order · Trash · Returns & Cancellations · Coupons · Sales Report |  ✅   |   ✅    | ✅ (no new role limits) |
| —                  | Customers · Fraud Blocklist                                                                                 |  ✅   |   ✅    |           ❌            |
| —                  | Banners                                                                                                     |  ✅   |   ✅    |           ❌            |
| —                  | Settings (General, SEO, Delivery zones, Redirects)                                                          |  ✅   |   ❌    |           ❌            |
| —                  | Account (profile, MFA, sign out; header menu)                                                               |  ✅   |   ✅    |           ✅            |

Every admin sees every Sales page until a Roles & Permissions page exists (owner decision 2026-11-30); the one owner-only Sales action is overriding the blocklist on a manual order. Abandoned Carts and Wishlist are not built (todo.md 5.7.3c/d).

**Mobile:** the sidebar becomes a bottom bar with Dashboard · Orders · More. Sections not fully supported on phones (catalog editing, settings) stay readable but show a hint to use a larger screen for editing.

## 3. Cross-cutting behaviour (applies to every page)

- **Auth & session:** Supabase session plus a mandatory TOTP step. TanStack Query retries once on 401 after a silent refresh; if refresh fails, go to `/login?next=…`. A session that isn't MFA-verified is always sent to `/login/mfa`.
- **Role guard:** server-side route guard plus UI filtering. A direct visit to a forbidden route shows a 403 page ("Your role can't open this page") with a link back. No silent redirect.
- **Data states:** every list/detail has skeleton, empty (the empty state explains what to do next), error (with message and Retry), and permission states. Long lists paginate on the server.
- **URL as state:** filters, search, sort, page and active tab live in search params, so views can be shared and the Back button works.
- **Mutations:** a toast confirms success or failure. Destructive or irreversible actions (cancel order, mark returned, delete redirect, block phone) go through a confirm step with a required reason where the domain requires one. No optimistic updates on stock or order status: wait for the server.
- **Money & time:** BDT formatted as `৳1,250` (no decimals unless non-zero). Times shown in Asia/Dhaka with relative time ("12 min ago") and the absolute time on hover.
- **Phones:** always shown normalized (`+880 1XXX-XXXXXX`) with a one-tap `tel:` link.
- **Accessibility:** WCAG 2.2 AA, full keyboard operation, visible focus, status never conveyed by colour alone (badge text plus icon).
- **Realtime:** new orders arrive via Supabase Realtime and show a non-blocking "N new orders" notice on Orders plus a badge on the Orders nav item. Optional sound, off by default.

## 4. Pages

Each page lists: **Job**, **Roles**, **Features**, **States/edge cases**, **API**, **Todo**.

### 4.1 Login — `/login`, `/login/mfa`

- **Job:** an invited admin signs in securely.
- **Features:** email + password → TOTP 6-digit code step (auto-advance, paste support) → redirect to `next`. Turnstile on the password step. First login with no MFA enrolled → **enrolment** screen (QR + manual secret + verify code). Generic error messages (never reveal whether an email exists). Lockout message after the rate limit.
- **States:** wrong password, wrong/expired code, rate-limited, Turnstile failure, network error.
- **API:** ✅ Auth endpoints and `GET /admin/auth/me` live (`backend/api/src/modules/auth/admin-auth.controller.ts`).
- **Todo:** UI redesign polish in Phase `5.1c` (core auth flow already completed under `tasks/plan-auth.md`).

### 4.2 Dashboard — `/`

- **Job:** "What needs my attention right now?" Answer it in 5 seconds.
- **Features:**
  - **Action strip, first:** Pending to call (count, oldest age) → Orders (Pending filter) · Confirmed awaiting shipment → Orders · Low-stock variants → Inventory.
  - **Today / 7 days / 30 days:** orders count, delivered revenue (owner/manager only), cancel and return rate (RTO signal).
  - Charts (lazy-loaded): orders and revenue over time, status distribution.
  - Recent orders (last 10) with status.
- **States:** zero orders (first-run: explain the flow pending → confirmed → shipped), staff view without revenue.
- **API:** ❌ no stats endpoint. Needs `GET /admin/dashboard/summary?range=`.
- **Todo:** `5.1c` (UI shell redesign), `5.4a` + `5.4d` (live summary & lazy charts).

### 4.3 Orders — `/orders`

- **Job:** find any order and move it forward.
- **Features:**
  - Status tabs with counts: All · Pending · Confirmed · Shipped · Delivered · Cancelled · Returned.
  - Search by order number, phone, or name. Filters: date range, delivery zone, "Duplicate suspicion" flag.
  - Columns: order no., placed (relative), customer + phone (tap to call), city/zone, items count, total ৳, status, flags (duplicate, blocked-match, repeat customer).
  - Row → order detail. Bulk action: "Mark shipped" for selected confirmed orders (with courier note), plus bulk print.
  - **Mobile:** card list instead of table; status tabs scroll horizontally.
- **States:** empty per tab, no search results, realtime new-order notice.
- **API:** ✅ `GET /admin/orders` (extend with search/filter params in `5.3a`).
- **Todo:** `5.3a`, `5.3b`.

### 4.4 Call status — no queue page (decision 2026-11-28)

- **Job:** know whether a pending COD order's customer has been called.
- **Features:** each order has `call_status` (`not_called` | `called`) and one short `call_note` (≤200 chars). Shown as a chip with one-tap toggle on the Orders list and as a field on order detail. "Pending confirmation" is the Orders list filtered by `status=pending` (optionally `callStatus=not_called`).
- **Explicitly out of scope:** call attempts, call history, attempt counters, timestamps, call-queue page and shortcuts.
- **API:** `PATCH /admin/orders/:id/call` (Task `5.3d`; schema change, ask first). Status changes still use `PATCH /admin/orders/:id/status`.

### 4.5 Order detail — `/orders/[id]`

- **Job:** see everything about one order and act on it.
- **Features:** header (order no., status, placed time, primary next action); customer block (name, phone tap-to-call, email, address, city, zone); items (product, ml, SKU, unit ৳, qty, line ৳); totals (subtotal, delivery charge, discount, total ৳, "COD"); status timeline from `order_status_history` (who, when, note); admin notes and courier notes (tracking number); fraud panel (Turnstile verified, IP, duplicate flag, blocklist match, customer's past order outcomes); actions limited to valid next states with a required note/reason; Print (A4 / 80mm).
- **Layout:** a full page rather than a drawer (D2), so it has a shareable URL and works on mobile. Opening it from the table can use a side sheet on desktop.
- **States:** terminal statuses (no actions), invalid transition rejected by the server, not found.
- **API:** ✅ `GET /admin/orders/:id`, `PATCH …/status`. ⚠ `POST /admin/orders/:id/notes` needed (`5.3a`).
- **Todo:** `5.3c`.

### 4.5a Sales pages (shipped 2026-12-01)

| Page                    | Route                    | What it does                                                                                                                                                                                          | Task                      |
| ----------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| All Orders              | `/orders`                | Status tabs, search, filters, call status, bulk actions (status, print, trash)                                                                                                                        | O-2, O-5, O-6             |
| Pending Confirmation    | `/orders?status=pending` | Saved filter of All Orders (has its own nav item)                                                                                                                                                     | O-5                       |
| Order detail / edit     | `/orders/[id]`, `/edit`  | Customer, items, totals, history; status moves per the shared state machine (stock restored on cancel/return); edit details and items                                                                 | O-3, O-7, O-8, O-E4, O-E5 |
| Invoice                 | `/orders/[id]/invoice`   | Minimal branded invoice (name + email), A4 or 80mm; bulk print at `/orders/invoices?ids=`                                                                                                             | O-9…O-10b                 |
| Manual Order            | `/orders/new`            | Phone/WhatsApp/Facebook orders through the same placement transaction as checkout ([ADR-004](../docs/decisions/ADR-004-shared-order-placement.md)); starts `confirmed`; owner-only blocklist override | O-11, O-12                |
| Trash                   | `/orders/trash`          | Soft-deleted orders; restore or delete for good                                                                                                                                                       | O-E1…O-E3                 |
| Returns & Cancellations | `/orders/returns`        | Reasons, RTO rate, restocked units                                                                                                                                                                    | O-13                      |
| Coupons                 | `/sales/coupons`         | Coupon CRUD; checkout previews the real discount (`POST /checkout/coupon-preview`)                                                                                                                    | O-14a/b                   |
| Sales Report            | `/sales/reports`         | Date range + presets, KPIs, revenue-by-day chart, Day/Product/Brand/Zone breakdown, CSV (`GET /admin/reports/sales`)                                                                                  | O-15a/b                   |

### 4.6 Print — `/orders/[id]/invoice` (+ bulk `/orders/invoices?ids=`)

> Shipped as a minimal branded invoice: A4 (O-10) plus bulk print and an 80mm thermal layout (O-10b).

- **Job:** print an invoice/packing slip or a thermal receipt.
- **Features:** layout toggle A4 / 80mm (remembered per device); store header from settings; order no.; customer phone and address; items; totals ৳; "Cash on Delivery: collect ৳X"; auto-opens the print dialog (optional).
- **Todo:** `5.3g`, `5.3h` (+ bulk print).

### 4.7 Products — `/products`

- **Job:** find, audit and manage the catalog.
- **Features:** search (name/brand/SKU); filters (brand, concentration, gender, active, featured, stock: in/low/out); columns: image, name + brand, concentration, variants (e.g. "30 · 50 · 100 ml"), price range ৳, total stock with low/out badge, active toggle, updated. "New product" button. Staff: read-only (no toggles/buttons).
- **States:** empty catalog first-run ("Add your first brand, then a product"), no results.
- **API:** ✅ `GET /catalog/products` (public endpoint; needs `GET /admin/products` including inactive products + `PATCH/DELETE` in `5.2.0b`).
- **Todo:** `5.2.0b`, `5.2.0c`.

### 4.8 Product Management Workspace — `/products/new`, `/products/[id]/*` (Phased 6 Pages)

- **Job:** create or edit every aspect of a perfume across 6 focused, stepped/tabbed pages inside a shared `ProductEditorShell`.
- **Pages (built in phases `5.2.1`–`5.2.6`):**
  1. **Product Information (`/products/new`, `/products/[id]/information` — Phase `5.2.1`):** name, slug (auto, editable), brand (select + inline "new brand"), concentration, gender, active, featured, Tiptap ProseMirror JSON description editor, and Top / Heart / Base fragrance notes pyramid picker (with search and inline "new note").
  2. **Pricing & SEO (`/products/[id]/pricing-seo` — Phase `5.2.2`):** BDT base display price (`basePrice`), sort order, meta title/description with character counters, OG image, canonical URL, `noindex` toggle, and live Google SERP snippet preview.
  3. **Add Variants (`/products/[id]/variants` — Phase `5.2.3`):** variant rows (`volumeMl`, auto-suggested `BRAND-NAME-CONC-ML` SKU, BDT `price`, `compareAtPrice`, initial `stockQuantity` on create — post-create changes route to Inventory adjust, `lowStockThreshold`, `isActive`).
  4. **Media (`/products/[id]/media` — Phase `5.2.4`):** Sharp/R2 multi-image uploader (`/admin/media/upload`) with preview, keyboard-accessible reorder, `isPrimary` toggle, `altText`, and optional `variantId` link.
  5. **FAQ (`/products/[id]/faq` — Phase `5.2.5`):** per-product Q&A items (`question`, `answer`, `isActive`, `sortOrder`) with reorder, empty state, and delete confirm.
  6. **Related Products (`/products/[id]/related` — Phase `5.2.6`):** searchable product picker (excluding current product), ordered related products list with brand/price summary, and sync action.
- **Behaviour:** shared `ProductEditorShell` with sticky save bar per page showing dirty state, warning on unsaved navigation, inline validation using `packages/shared` Zod schemas, server errors mapped to fields, and read-only mode for `staff`.
- **API:** ✅ product create, media upload. ❌ admin product CRUD (`5.2.0b`), variant CRUD (`5.2.3a`), product media attach/reorder (`5.2.4a`), product FAQs CRUD (`5.2.5a`), related products sync (`5.2.6a`).
- **Todo:** `5.2.0a`–`5.2.6b`.

### 4.9 Brands & Notes — `/catalog/brands`, `/catalog/notes`

- **Brands:** list with logo, name, country, product count, active; create/edit in a side sheet (logo upload, description, SEO fields).
- **Notes:** list grouped by category (Citrus, Floral, Woody, Oriental, Fresh, Gourmand, etc.); create/edit inline; usage count; can't delete a note that's in use.
- **API:** ✅ list + create. ❌ update/delete (`5.2.0b`).
- **Todo:** `5.2.0b`, `5.2.0d`.

### 4.10 Inventory — `/inventory`, `/inventory/logs`

- **Stock view:** one row per variant (product, ml, SKU, stock, threshold, status: ok/low/out). Default filter is low and out of stock. **Adjust** action: +/- quantity, type (manual restock / admin adjustment), required note. Staff: view only.
- **Logs:** every change with time, variant/SKU, type, change, previous → new, reference (link to the order or admin), note. Filters: SKU, type, date.
- **API:** ✅ `GET /admin/inventory/logs`, `POST /admin/inventory/adjust`. ❌ variant stock list (`GET /admin/inventory` in `5.4a`).
- **Todo:** `5.4a`, `5.4b`, `5.4c`.

### 4.11 Customers — `/customers`, `/customers/[id]`

- **Job:** understand a customer before confirming, and handle repeat offenders.
- **Features:** search by phone/name; columns: name, phone, orders, delivered, returned/cancelled, total spent ৳, last order, blocked. Detail: profile, order history with outcomes, block/unblock with reason.
- **API:** ❌ none (`5.5a`).
- **Todo:** `5.5a`, `5.5b`.

### 4.12 Blocklist — `/customers/blocklist`

- **Features:** tabs Phone / IP; add (value, reason; phone normalized and validated); remove (with confirm); who blocked it and when; search.
- **API:** ❌ no blocklist endpoints (`5.5a`).
- **Todo:** `5.5a`, `5.5c`.

### 4.13 Banners — `/banners`

- **Features:** grouped by location (hero, promo, mid-page); drag to reorder (with keyboard-accessible reordering); active toggle; schedule (valid from/until) with a "Scheduled / Live / Expired" label; edit in a sheet with desktop + mobile image upload, title, subtitle, button text, link.
- **API:** ❌ none (`5.6a`).
- **Todo:** `5.6a`, `5.6b`.

### 4.14 Settings — `/settings` (tabs, owner)

- **General:** store name, logo, contact phone/email, address (used on invoices), social links.
- **SEO:** title template, default meta description, default OG image, GA4/GTM IDs.
- **Delivery zones:** 3 tiers: name, charge ৳, coverage areas, estimated days, active.
- **Redirects:** list (source → target, 301/302, active, hit count); add/edit/delete; validation (no loops, source starts with `/`).
- **API:** ✅ settings get/put, zones CRUD, redirects CRUD (tighten to owner-only in `5.1c`).
- **Todo:** `5.6c`, `5.6d`.

### 4.15 Account — `/account`

- **Features:** name, email, role (read-only); MFA status and re-enrol; active sessions (later); sign out.
- **Todo:** UI redesign alignment in `5.1c` (core page and MFA controls already built under `tasks/plan-auth.md`).

### 4.16 System pages

- 403 (forbidden by role), 404, error boundary with retry, offline notice (`5.1c`).

## 5. Deferred: "v1.1 admin" backlog

Reviews moderation · CMS pages (Tiptap) · Homepage sections · Audit-log viewer · Admin users & invitations.

## 6. Decisions (resolved 2026-11-23; extended 2026-11-28)

| ID  | Decision                                     | Resolution                                                                                                                                       |
| --- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | Settings / delivery zones / redirects access | **Owner only.** API guards tightened on `settings.controller.ts` in Task `5.1c`.                                                                 |
| D2  | Order detail: page or drawer                 | **Full page** `/orders/[id]`.                                                                                                                    |
| D3  | Call tracking                                | **Superseded 2026-11-28:** no attempts/history/queue. Only `orders.call_status` (`not_called`/`called`) + `call_note` (≤200 chars); Task `5.3d`. |
| D4  | Where missing API endpoints go               | **Phase 5 `api` sub-task just before each page** that needs it.                                                                                  |
| D5  | Product editor structure                     | **Phased 6-page workspace** (`/products/[id]/{information,pricing-seo,variants,media,faq,related}`; Phase `5.2`).                                |
| D6  | Checkout vs manual order placement           | **One transaction** (`placeOrderInTx`) with two callers: [ADR-004](../docs/decisions/ADR-004-shared-order-placement.md).                         |

Task breakdown: [`tasks/todo.md`](../tasks/todo.md) Phase 5 (Tasks `5.1a`–`5.6d`).

## 7. API gaps summary (for planning)

| Needed                                                                          | Status / Phase             | For page                             |
| ------------------------------------------------------------------------------- | -------------------------- | ------------------------------------ |
| `GET /admin/auth/me` (role, MFA status)                                         | ✅ Built (`plan-auth.md`)  | Shell (`5.1b`), Account (`5.1c`)     |
| Owner-only guard on `settings/admin*`, zones, redirects                         | ⚠ Guard tighten (`5.1c`)   | Settings                             |
| `product_faqs` + `related_products` DB tables & migrations                      | ❌ Needed (`5.2.0a`)       | Product FAQ, Related Products        |
| Admin product list (incl. inactive), `GET/PATCH/DELETE /admin/products/:id`     | ❌ Needed (`5.2.0b`)       | Products, Information, Pricing & SEO |
| `PATCH/DELETE` brands, notes                                                    | ❌ Needed (`5.2.0b`)       | Brands & Notes                       |
| Variant CRUD (`/admin/products/:id/variants`)                                   | ❌ Needed (`5.2.3a`)       | Add Variants                         |
| Product media attach/reorder/primary (`/admin/products/:id/media`)              | ❌ Needed (`5.2.4a`)       | Media                                |
| Product FAQs CRUD/reorder (`/admin/products/:id/faqs`)                          | ❌ Needed (`5.2.5a`)       | FAQ                                  |
| Related products sync (`/admin/products/:id/related`)                           | ❌ Needed (`5.2.6a`)       | Related Products                     |
| `POST /admin/orders/:id/notes`, search/filter params, call status/note, history | ❌ Needed (`5.3a`, `5.3d`) | Orders, Detail                       |
| `GET /admin/inventory`, `GET /admin/dashboard/summary`                          | ❌ Needed (`5.4a`)         | Inventory, Dashboard                 |
| Customers list/detail/block + Blocklist CRUD                                    | ❌ Needed (`5.5a`)         | Customers, Blocklist                 |
| Banners CRUD + reorder                                                          | ❌ Needed (`5.6a`)         | Banners                              |
