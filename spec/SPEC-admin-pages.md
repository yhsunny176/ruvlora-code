# Spec: Admin Panel — Page Plan (`frontend/admin`)

> Status: **Approved 2026-11-23** · Mode: **Operate** (task tools for a small team) · Source of truth for product facts: [`PRODUCT.md`](../PRODUCT.md), [`SPEC-architecture.md`](SPEC-architecture.md) §5–7.
> This spec covers pages, jobs, features, states, and roles. It deliberately sets **no visual direction**; that's decided later (Impeccable new-work → `DESIGN.md`) when Task 4.1a starts.

## 1. Scope decisions (confirmed 2026-11-23)

- **Launch scope:** the existing Phase 4 todo pages plus the gaps needed to run the shop: Brands/Notes, Inventory stock, Customers, Redirects, Account/MFA.
- **Deferred to "v1.1 admin":** Coupons, Reviews moderation, CMS pages, Homepage sections, Audit-log viewer, Admin user management.
- **Devices:** desktop-first for catalog, inventory and settings. **Orders, order detail and the call queue must work fully on a phone** (staff call customers and confirm on the go).
- **Volume:** up to ~50 orders/day at launch, a few hundred per day during sales. Orders therefore gets a focused **call queue**, not just a table.

## 2. Information architecture

```mermaid
flowchart LR
  Login["/login + /login/mfa"] --> Dash["/ Dashboard"]
  Dash --> Orders["/orders"]
  Orders --> Queue["/orders/queue (call queue)"]
  Orders --> OrderDetail["/orders/[id]"]
  OrderDetail --> Print["/orders/[id]/print"]
  Dash --> Products["/products"]
  Products --> ProductEdit["/products/new, /products/[id]"]
  Dash --> Catalog["/catalog/brands, /catalog/notes"]
  Dash --> Inventory["/inventory"]
  Inventory --> InvLogs["/inventory/logs"]
  Dash --> Customers["/customers"]
  Customers --> Blocklist["/customers/blocklist"]
  Dash --> Banners["/banners"]
  Dash --> Settings["/settings (General, SEO, Delivery zones, Redirects)"]
  Dash --> Account["/account"]
```

**Sidebar groups** (filtered by role; hidden, not disabled, when access is denied):

| Group      | Items                                              | Owner | Manager |            Staff             |
| ---------- | -------------------------------------------------- | :---: | :-----: | :--------------------------: |
| —          | Dashboard                                          |  ✅   |   ✅    | ✅ (counts only, no revenue) |
| Sales      | Orders · Call queue                                |  ✅   |   ✅    |              ✅              |
| Sales      | Customers · Blocklist                              |  ✅   |   ✅    |              ❌              |
| Catalog    | Products                                           |  ✅   |   ✅    |         👁 view only          |
| Catalog    | Brands · Notes                                     |  ✅   |   ✅    |         👁 view only          |
| Catalog    | Inventory · Logs                                   |  ✅   |   ✅    |         👁 view only          |
| Storefront | Banners                                            |  ✅   |   ✅    |              ❌              |
| System     | Settings (General, SEO, Delivery zones, Redirects) |  ✅   |   ❌    |              ❌              |
| —          | Account (profile, MFA, sign out)                   |  ✅   |   ✅    |              ✅              |

**Mobile:** the sidebar becomes a bottom bar with Dashboard · Orders · Queue · More. Sections not fully supported on phones (catalog editing, settings) stay readable but show a hint to use a larger screen for editing.

## 3. Cross-cutting behaviour (applies to every page)

- **Auth & session:** Supabase session plus a mandatory TOTP step. TanStack Query retries once on 401 after a silent refresh; if refresh fails, go to `/login?next=…`. A session that isn't MFA-verified is always sent to `/login/mfa`.
- **Role guard:** server-side route guard plus UI filtering. A direct visit to a forbidden route shows a 403 page ("Your role can't open this page") with a link back. No silent redirect.
- **Data states:** every list/detail has skeleton, empty (the empty state explains what to do next), error (with message and Retry), and permission states. Long lists paginate on the server.
- **URL as state:** filters, search, sort, page and active tab live in search params, so views can be shared and the Back button works.
- **Mutations:** a toast confirms success or failure. Destructive or irreversible actions (cancel order, mark returned, delete redirect, block phone) go through a confirm step with a required reason where the domain requires one. No optimistic updates on stock or order status: wait for the server.
- **Money & time:** BDT formatted as `৳1,250` (no decimals unless non-zero). Times shown in Asia/Dhaka with relative time ("12 min ago") and the absolute time on hover.
- **Phones:** always shown normalized (`+880 1XXX-XXXXXX`) with a one-tap `tel:` link.
- **Accessibility:** WCAG 2.2 AA, full keyboard operation, visible focus, status never conveyed by colour alone (badge text plus icon).
- **Realtime:** new orders arrive via Supabase Realtime and show a non-blocking "N new orders" notice on Orders/Queue plus a badge on the Orders nav item. Optional sound, off by default.

## 4. Pages

Each page lists: **Job**, **Roles**, **Features**, **States/edge cases**, **API**, **Todo**.

### 4.1 Login — `/login`, `/login/mfa`

- **Job:** an invited admin signs in securely.
- **Features:** email + password → TOTP 6-digit code step (auto-advance, paste support) → redirect to `next`. Turnstile on the password step. First login with no MFA enrolled → **enrolment** screen (QR + manual secret + verify code). Generic error messages (never reveal whether an email exists). Lockout message after the rate limit.
- **States:** wrong password, wrong/expired code, rate-limited, Turnstile failure, network error.
- **API:** Supabase Auth client-side; `/admin/auth/me` ⚠ (not present in the API yet; currently the role comes from JWT claims).
- **Todo:** 4.1b (+ enrolment screen added).

### 4.2 Dashboard — `/`

- **Job:** "What needs my attention right now?" Answer it in 5 seconds.
- **Features:**
  - **Action strip, first:** Pending to call (count, oldest age) → Queue · Confirmed awaiting shipment → Orders · Low-stock variants → Inventory.
  - **Today / 7 days / 30 days:** orders count, delivered revenue (owner/manager only), cancel and return rate (RTO signal).
  - Charts (lazy-loaded): orders and revenue over time, status distribution.
  - Recent orders (last 10) with status.
- **States:** zero orders (first-run: explain the flow pending → confirmed → shipped), staff view without revenue.
- **API:** ❌ no stats endpoint. Needs `GET /admin/dashboard/summary?range=`.
- **Todo:** 4.6a.

### 4.3 Orders — `/orders`

- **Job:** find any order and move it forward.
- **Features:**
  - Status tabs with counts: All · Pending · Confirmed · Shipped · Delivered · Cancelled · Returned.
  - Search by order number, phone, or name. Filters: date range, delivery zone, "Duplicate suspicion" flag.
  - Columns: order no., placed (relative), customer + phone (tap to call), city/zone, items count, total ৳, status, flags (duplicate, blocked-match, repeat customer).
  - Row → order detail. Bulk action: "Mark shipped" for selected confirmed orders (with courier note), plus bulk print.
  - **Mobile:** card list instead of table; status tabs scroll horizontally.
- **States:** empty per tab, no search results, realtime new-order notice.
- **API:** ✅ `GET /admin/orders` (check that it supports the search/filter params).
- **Todo:** 4.4a.

### 4.4 Call queue — `/orders/queue` _(new)_

- **Job:** work through pending COD orders one by one. This is the core anti-RTO ritual.
- **Features:**
  - Oldest-first list of `pending` orders. Focus mode shows one order at a time: customer, phone (big tap-to-call), address, items, total, flags, previous orders by this phone (delivered/returned history).
  - Outcome buttons: **Confirmed** · **No answer** (logs an attempt, moves the order down the queue, shows the attempt count) · **Cancel** (reason required: fake, unreachable 24h, customer declined, duplicate) · **Block & cancel** (owner/manager).
  - Keyboard shortcuts on desktop (C confirm, N no answer, X cancel, J/K next/previous).
  - Orders older than 24h with no answer are highlighted for cancellation.
- **States:** queue empty ("All pending orders handled"), concurrent edit (another staff member already confirmed → refresh notice).
- **API:** ✅ status transition `PATCH /admin/orders/:id/status`. ❌ "call attempts" storage and per-phone order history need an endpoint (decision D3).
- **Todo:** ❌ not in todo.md. New task.

### 4.5 Order detail — `/orders/[id]`

- **Job:** see everything about one order and act on it.
- **Features:** header (order no., status, placed time, primary next action); customer block (name, phone tap-to-call, email, address, city, zone); items (product, ml, SKU, unit ৳, qty, line ৳); totals (subtotal, delivery charge, discount, total ৳, "COD"); status timeline from `order_status_history` (who, when, note); admin notes and courier notes (tracking number); fraud panel (Turnstile verified, IP, duplicate flag, blocklist match, customer's past order outcomes); actions limited to valid next states with a required note/reason; Print (A4 / 80mm).
- **Layout:** a full page rather than the drawer in the todo, so it has a shareable URL and works on mobile. Opening it from the table can use a side sheet on desktop.
- **States:** terminal statuses (no actions), invalid transition rejected by the server, not found.
- **API:** ✅ `GET /admin/orders/:id`, `PATCH …/status`. ⚠ `POST /admin/orders/:id/notes` is in the spec but not in the API.
- **Todo:** 4.4b.

### 4.6 Print — `/orders/[id]/print` (+ bulk `?ids=`)

- **Job:** print an invoice/packing slip or a thermal receipt.
- **Features:** layout toggle A4 / 80mm (remembered per device); store header from settings; order no.; customer phone and address; items; totals ৳; "Cash on Delivery: collect ৳X"; auto-opens the print dialog (optional).
- **Todo:** 4.5a, 4.5b (+ bulk print).

### 4.7 Products — `/products`

- **Job:** find, audit and manage the catalog.
- **Features:** search (name/brand/SKU); filters (brand, concentration, gender, active, featured, stock: in/low/out); columns: image, name + brand, concentration, variants (e.g. "30 · 50 · 100 ml"), price range ৳, total stock with low/out badge, active toggle, updated. "New product" button. Staff: read-only (no toggles/buttons).
- **States:** empty catalog first-run ("Add your first brand, then a product"), no results.
- **API:** ✅ `GET /catalog/products` (public endpoint; needs an admin variant that includes inactive products ⚠). ❌ no PATCH/DELETE.
- **Todo:** 4.2a.

### 4.8 Product editor — `/products/new`, `/products/[id]`

- **Job:** create or edit a perfume completely in one place.
- **Sections:**
  1. **Basics:** name, slug (auto, editable), brand (select + inline "new brand"), concentration, gender, active, featured.
  2. **Description:** Tiptap JSON editor (restricted schema).
  3. **Notes pyramid:** top / heart / base pickers with search and inline "new note".
  4. **Variants:** rows of ml, SKU (auto-suggested `BRAND-NAME-CONC-ML`), price ৳, compare-at ৳, stock (on create only; later changes go through Inventory adjust), low-stock threshold, active.
  5. **Images:** upload with preview, reorder, set primary, alt text, optional link to a variant.
  6. **SEO:** meta title/description with length counters, OG image, canonical, noindex, and a search-result preview.
- **Behaviour:** sticky save bar showing dirty state, warning on unsaved navigation, inline validation using the shared Zod schemas, server errors mapped to fields.
- **API:** ✅ create, media upload. ❌ update/delete product, variant CRUD.
- **Todo:** 4.2b, 4.2c, 4.3a, 4.3b.

### 4.9 Brands & Notes — `/catalog/brands`, `/catalog/notes` _(new)_

- **Brands:** list with logo, name, country, product count, active; create/edit in a side sheet (logo upload, description, SEO fields).
- **Notes:** list grouped by category (Citrus, Floral, Woody, Oriental, Fresh, Gourmand); create/edit inline; usage count; can't delete a note that's in use.
- **API:** ✅ list + create. ❌ update/delete.
- **Todo:** partly in 4.2a ("brands accessible"). Needs its own task.

### 4.10 Inventory — `/inventory` _(new)_, `/inventory/logs`

- **Stock view:** one row per variant (product, ml, SKU, stock, threshold, status: ok/low/out). Default filter is low and out of stock. **Adjust** action: +/- quantity, type (manual restock / admin adjustment), required note. Staff: view only.
- **Logs:** every change with time, variant/SKU, type, change, previous → new, reference (link to the order or admin), note. Filters: SKU, type, date.
- **API:** ✅ `GET /admin/inventory/logs`, `POST /admin/inventory/adjust`. ❌ no variant stock list endpoint (`GET /admin/inventory`).
- **Todo:** 4.6b (logs). Stock view is a new task.

### 4.11 Customers — `/customers` _(new)_, `/customers/[id]`

- **Job:** understand a customer before confirming, and handle repeat offenders.
- **Features:** search by phone/name; columns: name, phone, orders, delivered, returned/cancelled, total spent ৳, last order, blocked. Detail: profile, order history with outcomes, block/unblock with reason.
- **API:** ❌ none.
- **Todo:** ❌ new task (plus an API task).

### 4.12 Blocklist — `/customers/blocklist`

- **Features:** tabs Phone / IP; add (value, reason; phone normalized and validated); remove (with confirm); who blocked it and when; search.
- **API:** ❌ no blocklist endpoints.
- **Todo:** 4.7c (+ API task).

### 4.13 Banners — `/banners`

- **Features:** grouped by location (hero, promo, mid-page); drag to reorder (with keyboard-accessible reordering); active toggle; schedule (valid from/until) with a "Scheduled / Live / Expired" label; edit in a sheet with desktop + mobile image upload, title, subtitle, button text, link.
- **API:** ❌ none.
- **Todo:** 4.7b (+ API task).

### 4.14 Settings — `/settings` (tabs, owner)

- **General:** store name, logo, contact phone/email, address (used on invoices), social links.
- **SEO:** title template, default meta description, default OG image, GA4/GTM IDs.
- **Delivery zones:** 3 tiers: name, charge ৳, coverage areas, estimated days, active.
- **Redirects** _(new UI)_: list (source → target, 301/302, active, hit count); add/edit/delete; validation (no loops, source starts with `/`).
- **API:** ✅ settings get/put, zones CRUD, redirects CRUD.
- **Todo:** 4.7a (+ redirects tab is new).

### 4.15 Account — `/account` _(new)_

- **Features:** name, email, role (read-only); MFA status and re-enrol; active sessions (later); sign out.
- **Todo:** ❌ new (small; can fold into 4.1b).

### 4.16 System pages

- 403 (forbidden by role), 404, error boundary with retry, offline notice.

## 5. Deferred: "v1.1 admin" backlog

Coupons · Reviews moderation · CMS pages (Tiptap) · Homepage sections · Audit-log viewer · Admin users & invitations.

## 6. Decisions (resolved 2026-11-23)

| ID  | Decision                                     | Resolution                                                                                                   |
| --- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| D1  | Settings / delivery zones / redirects access | **Owner only.** API guards will be tightened (Task 4.1b).                                                    |
| D2  | Order detail: page or drawer                 | **Full page** `/orders/[id]`.                                                                                |
| D3  | Storing "no answer" call attempts            | **New DB fields** `orders.call_attempts`, `orders.last_call_attempt_at` (schema change approved; Task 4.2d). |
| D4  | Where missing API endpoints go               | **Phase 4 `api` sub-task just before each page** that needs it.                                              |

Task breakdown: [`tasks/todo.md`](../tasks/todo.md) Phase 4 (Tasks 4.1a–4.6d).

## 7. API gaps summary (for planning)

| Needed                                                                        | For page              |
| ----------------------------------------------------------------------------- | --------------------- |
| `GET /admin/dashboard/summary`                                                | Dashboard             |
| Admin product list (incl. inactive), `PATCH/DELETE` products, variant CRUD    | Products, Editor      |
| `PATCH/DELETE` brands, notes                                                  | Brands & Notes        |
| `GET /admin/inventory` (variant stock list)                                   | Inventory             |
| `POST /admin/orders/:id/notes`, order search/filter params, per-phone history | Orders, Queue, Detail |
| Customers list/detail/block                                                   | Customers             |
| Blocklist CRUD                                                                | Blocklist             |
| Banners CRUD + reorder                                                        | Banners               |
| `GET /admin/auth/me` (role, MFA status)                                       | Shell, Account        |
