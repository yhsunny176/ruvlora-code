# Task List: Roles & Permissions

Plan: `tasks/plan-permissions.md`. Status: **approved 2026-12-10** (owner decisions in the plan). Start at P1. Each task ≤ 5 files, test-first.

Verification commands: api `pnpm test` / `pnpm exec tsc --noEmit -p .`; admin + shared `pnpm exec vitest run`, `pnpm exec tsc --noEmit -p .`; shared rebuild `pnpm --filter @ruvlora/shared build`.

---

## Phase 1: Foundation (no visible change)

### Task P1: Permission catalog + defaults in shared

**Description:** Add `packages/shared/src/schemas/permissions.ts`: `PERMISSIONS` (key, group, label, help, `requires`, `defaultRoles`), `OWNER_ONLY` keys, `PermissionKey` type, `RolePermissionsSchema` (Zod, `{ manager, staff, people: { [adminId]: { allow, deny } } }` of known keys), `withRequires(keys)`, `defaultPermissions(role)` and `effectivePermissions(role, person?)` (role + allow − deny). Defaults mirror today's `@Roles` per route, except `fraudCheck.lookup` which is on for Staff (owner decision).

**Acceptance criteria:**

- [x] Every current admin action from the `@Roles` table maps to one key; defaults reproduce today's access
- [x] `withRequires` adds missing prerequisites (e.g. `orders.edit` → `orders.view`); unknown keys rejected by the schema
- [x] Owner-only keys are not accepted in the `manager`/`staff` arrays

**Verification:** shared vitest; `pnpm --filter @ruvlora/shared build`; typecheck.
**Dependencies:** None
**Files:** `packages/shared/src/schemas/permissions.ts`, `packages/shared/src/index.ts`, `packages/shared/test/permissions.spec.ts`
**Scope:** S

### Task P2: API permission resolver

**Description:** `PermissionsService` in a new `modules/permissions`: `forAdmin({ id, role })` reads `site_settings` key `admin_role_permissions`, falls back to defaults, drops unknown keys, applies that person's allow/deny, owner → all; 30 s in-process cache with `invalidate()`.

**Acceptance criteria:**

- [x] No settings row → defaults; owner always gets every key including owner-only
- [x] Corrupt/unknown values never grant extra access (parsed with the shared schema)
- [x] Cache returns the stored value within the TTL and refetches after `invalidate()`

**Verification:** jest unit tests with mocked db; typecheck.
**Dependencies:** P1
**Files:** `backend/api/src/modules/permissions/permissions.service.ts`, `permissions.module.ts`, `backend/api/test/permissions.service.spec.ts`
**Scope:** S

### Task P3: `@Can` guard, `/me` permissions, orders list as tracer

**Description:** `@Can(key)` decorator + `PermissionsGuard` (403 with a plain message). `GET /admin/auth/me` adds `permissions: string[]`. Switch `GET /admin/orders` from `@Roles` to `@Can('orders.view')` as the tracer bullet.

**Acceptance criteria:**

- [x] Staff without `orders.view` gets 403 on `GET /admin/orders`; with it, 200
- [x] Owner passes every `@Can`
- [x] `/me` returns the resolved list; admin `auth-client` Zod schema accepts it

**Verification:** jest guard + controller tests; admin vitest for the `/me` parser.
**Dependencies:** P2
**Files:** `modules/auth/can.decorator.ts`, `modules/permissions/permissions.guard.ts`, `modules/auth/admin-auth.controller.ts`, `modules/orders/orders-admin.controller.ts`, `frontend/admin/src/lib/auth-client.ts`
**Scope:** M

### Checkpoint A

- [x] All api/admin/shared tests, typecheck, lint pass
- [x] Live on dev API: manager/staff get the same responses as before on orders list (owner: unit/HTTP tests only, no owner credentials)
- [x] Commit + push; review with owner before Phase 2

---

## Phase 2: The page

### Task P4: `GET/PUT /admin/permissions`

**Description:** Owner-only controller. GET returns `{ catalog, roles: { manager, staff }, people, admins }` (admins = non-owner id/name/role for the person picker); PUT validates with `RolePermissionsSchema`, applies `withRequires`, upserts the settings row, invalidates the cache, writes `audit_logs` (`admin_permissions.update`, before/after diff). CSRF origin check like Admin Users.

**Acceptance criteria:**

- [x] Non-owner → 403; cross-site → 403 before any write
- [x] Owner-only or unknown keys → 400; prerequisites auto-added
- [x] Audit row shows added/removed keys per role (unit-tested diff; owner save not run live: no owner creds)

**Verification:** jest; live curl on :4100 with owner + staff cookies.
**Dependencies:** P3
**Files:** `modules/permissions/permissions.controller.ts`, `permissions.service.ts`, `permissions.module.ts`, `app.module.ts`, `test/permissions.controller.spec.ts`
**Scope:** M

### Task P5: Roles & Permissions page (`/permissions`, owner)

**Description:** Admin page matching the Admin Users / All Products look (or owner screenshot): rows grouped by area, columns Owner (locked ✓), Manager, Staff; ticking a key ticks its prerequisites, unticking a prerequisite unticks dependents (shown inline). Save / Discard bar, "unsaved changes" warning on leave, "changes apply within a minute" note. Owner-only rows shown locked with a reason.

**Acceptance criteria:**

- [x] Load, toggle, save, discard; skeleton, error + Retry states
- [x] Keyboard and screen-reader usable (checkbox labels "Staff: Create manual order")
- [x] 320/768/1440 without horizontal page overflow (table scrolls inside its card)

**Verification:** admin vitest for the toggle/requires logic; browser check at 3 widths.
**Dependencies:** P4
**Files:** `frontend/admin/src/app/(dashboard)/permissions/page.tsx`, `components/permissions/permissions-matrix.tsx`, `lib/permissions-client.ts`, `test/permissions.spec.ts`
**Scope:** M

### Task P6: `useCan` + sidebar + no-access state

**Description:** `useCan(key)` from the session. `nav-config.ts` items take `permission` instead of `roles` (owner-only items keep owner). Add the Roles & Permissions nav item. Shared `<NoAccess />` state for pages opened by URL without permission.

**Acceptance criteria:**

- [x] Sidebar for each role equals today's with defaults (test per role)
- [x] Unticking `orders.view` for Staff removes All Orders / Pending from their sidebar and the URL shows No Access
- [x] Preview mode (no API) still shows everything

**Verification:** admin vitest (nav per role); browser check as staff.
**Dependencies:** P3 (P5 for the end-to-end check)
**Files:** `lib/use-admin-session.ts`, `components/layout/nav-config.ts`, `components/ui/no-access.tsx`, `test/nav-config.spec.ts`
**Scope:** M

### Checkpoint B

- [x] Owner unticks a page for Staff → within a minute Staff loses the nav item, the URL shows No Access, the API returns 403
- [x] Audit log row present; commit + push; owner reviews the page

---

## Phase 3: Area by area (each: swap `@Roles` → `@Can` on the listed routes + hide matching UI buttons)

### Task P7: Orders

Keys: `orders.view`, `orders.create` (manual + lookups), `orders.status`, `orders.edit` (items, details, notes), `orders.trash` (trash/restore), `orders.deletePermanently`, `orders.overrideBlocklist` (owner default).
**Acceptance:** each route 403s without its key (table-driven test); order page hides Edit/Status/Trash buttons without the key; defaults unchanged.
**Files:** `orders-admin.controller.ts`, `fraud-check.controller.ts` (order check), orders detail/table action components, test. **Deps:** P6. **Scope:** M

- [x] Done 2026-12-10: class-level `@Can('orders.view')` + per-route keys (shared names: `orders.delete`, `orders.blocklistOverride` stays owner-only in the service); 18-route table test; detail/table/cards/bulk bar/trash page/notes/fraud re-check follow keys; `/orders/:id/edit` needs `orders.edit`

### Task P8: Catalog + inventory

Keys: `products.view`, `products.edit` (create/workspace/bulk/import/delete), `brands.edit`, `inventory.view`, `inventory.adjust`.
**Acceptance:** route table test; Add Product / Drafts / bulk actions / Adjust stock hidden without keys.
**Files:** `products-admin.controller.ts`, `products.controller.ts`, `brands.controller.ts`, `inventory.controller.ts`, test. **Deps:** P6. **Scope:** M

- [x] Done 2026-12-10: `products.view` reads (incl. `GET /catalog/brands/admin`), `products.edit` writes, `products.import` for `POST /admin/products/bulk-import`, `brands.edit`, `inventory.view`/`inventory.adjust`; 18-route table test (`test/catalog-permissions.spec.ts`); products list/editor, CSV import, brands, inventory pages use `useCan` instead of `isReadOnly`

### Task P9: Field — purchase price (`products.costPrice`)

**Description:** Strip `basePurchasePrice` / `purchasePrice` (and any margin) from every admin read path when missing; ignore them on writes and CSV import; hide the column, summary dialog rows, pricing/variant inputs.
**Acceptance:**

- [x] Staff responses for product list, detail, workspace, stats, export and order variant lookup contain no purchase-price key (test walks the JSON)
- [x] Staff PATCH/workspace save leaves stored purchase price unchanged
- [x] Admin UI shows no purchase-price column/input for Staff
      **Files:** `products.service.ts` (one `withoutCost()` mapper), `products-admin.controller.ts`, `tab-pricing.tsx` + `variants-ledger-table.tsx` + `products-table.tsx` via `useCan`, test. **Deps:** P8. **Scope:** M (split if CSV import needs its own slice)

### Task P10: Field — revenue + Sales Report

Keys: `dashboard.revenue` (replaces the hard-coded `includeRevenue` role check), `reports.view`, `reports.export`. Order selling price and totals stay visible to everyone (owner decision).
**Acceptance:** dashboard revenue follows the key; report routes 403 without key; nav hides Sales Report.
**Files:** `dashboard.controller.ts`, `reports.controller.ts`, dashboard/report UI gate, test. **Deps:** P6. **Scope:** S–M

### Task P11: Customers, blocklist, fraud check, coupons

Keys: `customers.view`, `customers.edit` (incl. merge/delete), `blocklist.manage`, `fraudCheck.lookup` (**default on for Staff**: owner decision, a change from today), `coupons.view`, `coupons.edit`. Fraud-check **settings** stay owner-only.
**Files:** 4 controllers + test. **Deps:** P6. **Scope:** M

- [x] Done 2026-12-10: real keys are `pages.manage`, `banners.manage`, `reviews.manage`, `media.view` (list) and `media.edit` (upload/convert/batches/edit/delete), not the names above. Controllers now `@Roles('owner','manager','staff')` + `PermissionsGuard`; 22-route table test (`test/content-media-permissions.spec.ts`). Admin nav was already keyed (P6). There is no menus/footer/homepage controller yet

- [x] Done 2026-12-10: class `@Can('customers.view')` + `customers.edit` on every write (merge/delete/block incl.); `blocklist.manage` on the blocklist; `fraudCheck.lookup` on lookup, `fraudCheck.settingsView` on GET settings, PUT settings stays `@Roles('owner')`; `coupons.view`/`coupons.edit`; 25-route table test (`test/customers-coupons-permissions.spec.ts`). Admin: Fraud Checker nav uses `fraudCheck.lookup`, settings card needs `fraudCheck.settingsView`

### Task P12: Content, banners, reviews, media

Keys: `content.edit` (pages, menus, footer, homepage), `banners.edit`, `reviews.moderate`, `media.view`, `media.upload` (upload/convert/edit/delete).
**Files:** 4 controllers + test. **Deps:** P6. **Scope:** M

### Task P13: Settings, delivery zones, redirects

Keys: `settings.view`, `settings.edit`, `deliveryZones.edit`, `redirects.edit`.
**Files:** `settings.controller.ts` + test (+ settings page buttons). **Deps:** P6. **Scope:** S

- [x] Done 2026-12-10: admin routes `@Roles('owner','manager','staff')` + `PermissionsGuard`; `deliveryZones.view|edit`, `settings.view|edit`, `redirects.view|edit`; 9-route table test (`test/settings-permissions.spec.ts`). Admin: Settings nav/page now `settings.view` (managers see it by default, was owner-only); Delivery/Redirects tabs need their view key; General/SEO fields disabled without `settings.edit`; zone/redirect edit controls hidden without the edit key

### Checkpoint C

- [x] No admin route uses `@Roles('owner','manager'…)` any more (owner-only routes may keep `@Roles('owner')`)
- [ ] Full api/admin/shared suites pass; live dev API run as staff + manager with defaults matches today (staff done 2026-12-14 via live script; manager not run)

---

## Phase 4: Lock-in

### Task P14: Coverage test, cleanup, docs, live check

**Description:** Jest test that walks all admin controllers via Nest metadata and fails if a non-public route lacks `@Can` or `@Roles('owner')`. Remove the role-hierarchy path from `RolesGuard` if unused. ADR-006 (permission model). Update SPEC-architecture §5.2 and SPEC-admin-pages. Live script: create a staff admin, untick keys, assert 403/field stripping, restore, clean up.
**Acceptance:** coverage test fails when a `@Can` is removed (proved once); docs merged; live script all green.
**Files:** `test/admin-route-coverage.spec.ts`, `roles.guard.ts`, `docs/decisions/ADR-006-admin-permissions.md`, `spec/SPEC-architecture.md`, `spec/SPEC-admin-pages.md`. **Deps:** P7–P13. **Scope:** M

- [x] Coverage test `backend/api/test/admin-route-coverage.spec.ts` (no `@Can`/`@Roles('owner')`, missing guard, or `@Can` on `@Public` fails); proved by removing `@Can('redirects.edit')` once. It found `GET /admin/dashboard/summary` ungated: now `@Can('dashboard.view')` (default on for both roles)
- [x] Role hierarchy removed from `RolesGuard` (only `['owner']` and `['owner','manager','staff']` were in use)
- [x] ADR-006, SPEC-architecture §5.2 (defaults table from the catalog), SPEC-admin-pages
- [x] Live script `backend/api/scripts/live-permissions-check.mts` run 2026-12-14 (owner OK) against the shared DB: staff defaults (18 keys) and per-person exceptions (allow customers.view, deny dashboard.view/orders.view/products.costPrice -> 10 keys, prerequisite cascade) all green, incl. 403 on POST and purchase price stripping; temp admin + settings row removed

### Checkpoint D (owner)

- [ ] Owner sets Staff = "create order + see orders, no purchase price" and confirms in a staff login
- [ ] Prod: no migration needed (settings row); first save creates it

---

## Phase 2b: Per-person exceptions (owner decision: required; no schema change)

### Task P15: Per-person exceptions on the page

**Description:** Page selector "Set permissions for: Manager role | Staff role | <person>". In person view, ticks start from their role; changing a tick saves an allow/deny exception, shown with a "Differs from Staff role" marker and a "Reset to role" button. Resolver (P2) already merges `people`; `PUT` accepts it. Admin Users delete (`admin-users.service.ts` `remove`) drops the person's entry.

**Acceptance criteria:**

- [x] Owner gives one staff member `products.costPrice`; only that person sees purchase prices (API + UI) — 2026-12-14: UI checked in browser with stubbed API (21 checks); live script (owner OK) green: staff default 17 keys without purchase price, person allow shows it; cleanup verified
- [x] Owner-only keys can't be allowed for a person; owners can't be picked
- [x] Changing a person's role keeps their exceptions; Reset to role clears them

Done 2026-12-14: no separate `person-picker.tsx` (house `Select` inline on the page). Admin delete is not touched: `adminView` hides people who are no longer managers/staff, so the next save drops them.

**Verification:** jest resolver merge + PUT tests; admin vitest; browser check.
**Dependencies:** P5 (resolver support lands in P1/P2)
**Files:** `components/permissions/permissions-matrix.tsx`, `components/permissions/person-picker.tsx`, `modules/permissions/permissions.service.ts`, `modules/admin-users/admin-users.service.ts`, tests
**Scope:** M
