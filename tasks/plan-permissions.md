# Implementation Plan: Roles & Permissions page (admin)

Source: owner request 2026-12-10. Replaces the hard-coded matrix in `spec/SPEC-architecture.md` §5.2 and the "until a Roles & Permissions page exists" note in `spec/SPEC-admin-pages.md`.
Task list: `tasks/todo-permissions.md`.

## Overview

The owner opens **System → Roles & Permissions** and ticks what each role (Manager, Staff) may see and do: which pages, which actions (create a manual order, change status, adjust stock…) and which sensitive fields (purchase price, revenue…). The API enforces every tick; the admin UI only hides what the API already refuses.

Day one behaves exactly like today: the defaults are the current `@Roles(...)` rules, so shipping the foundation changes nothing until the owner edits something.

## How it works today (what we are replacing)

- API: `@Roles('owner','manager','staff')` on ~50 admin handlers across 16 controllers + `RolesGuard` (hierarchy: owner > manager > staff, owner bypasses).
- Admin UI: `nav-config.ts` filters sidebar items by `roles`; pages do not check anything themselves.
- One field-level rule already exists: dashboard leaves out revenue for staff (`dashboard.mappers.ts` `includeRevenue`). That is the pattern we generalise.
- Sensitive money fields: `products.base_purchase_price`, `product_variants.purchase_price` (admin product list, detail, workspace, CSV import, summary dialog); revenue on the dashboard and sales report.
- The access token carries `role` only. `GET /admin/auth/me` returns the role to the UI.

## Architecture decisions

1. **Permissions are code-defined keys, not free-form.** A catalog in `packages/shared` (`orders.view`, `orders.create`, `orders.status`, `orders.trash`, `products.edit`, `products.costPrice`, `dashboard.revenue`, …) with label, group, help text, `requires` (e.g. `orders.edit` needs `orders.view`) and the default roles. API, admin UI and the page all read the same list, so a key can't exist in one place only.
2. **Per role, with per-person exceptions** (owner decision 2026-12-10). The owner (super admin) sees every permission and sets them for the Manager and Staff roles. For one person who needs different access, the owner can allow or deny individual permissions on top of their role. A person's access = role permissions + their allows − their denies. Owner is always "everything" and not editable, so nobody can lock the store out. Only two roles exist: Manager and Staff (no custom roles).
3. **Owner-only, never grantable:** Admin Users, Roles & Permissions, and the courier fraud-check API settings (API keys). These stay `owner` in code and show as locked rows. The **Fraud Checker** page itself (lookup) is on for Staff by default (owner decision; today it is manager-only).
4. **Storage:** one `site_settings` row, key `admin_role_permissions`, value `{ manager: string[], staff: string[], people: { [adminId]: { allow: string[], deny: string[] } } }`. No migration, also for per-person exceptions. Missing row → defaults; unknown keys and unknown admin ids ignored on read; `requires` applied on save. Deleting an admin removes their entry. Changes are written to `audit_logs`.
5. **Enforcement on the server:** new `@Can('orders.create')` decorator + `PermissionsGuard` replace `@Roles` on admin routes. The guard looks up the role's permissions per request (in-process cache, 30 s TTL, cleared on save in the same instance). Changes therefore apply within ~30 s on Vercel, not 15 min, because they don't live in the token.
6. **Fail closed.** A test enumerates every admin controller route and fails if one has neither `@Can` nor `@Roles('owner')` nor `@Public`. A forgotten route can't silently become open or closed.
7. **Field-level = strip on read, keep on write.** If the role lacks `products.costPrice`, the API removes purchase prices from every response (list, detail, workspace, export, variant lookups) and **ignores** them on write so a save from a hidden form never blanks the stored value. Same for revenue keys. The UI hides the columns/inputs using the same permission.
8. **UI gating** through one `useCan(key)` hook fed by `/admin/auth/me` (now returns `permissions: string[]`). Nav items declare a permission instead of roles. A page the user can't open shows a "You don't have access to this page" state, not a broken table.

## Dependency graph

```
shared permission catalog + defaults (P1)
   ├── API resolver + storage (P2) ── guard/@Can + /me permissions (P3)
   │        └── GET/PUT /admin/permissions (P4) ── Permissions page (P5)
   └── admin useCan + nav (P6)
P3 + P6 ──> per-area migration: orders (P7), catalog/inventory (P8), cost price (P9),
            revenue & reports (P10), customers/coupons/fraud (P11), content/media (P12),
            settings (P13) ──> route-coverage test + docs + live role check (P14)
```

## Task list

See `tasks/todo-permissions.md` for acceptance criteria and verification.

### Phase 1: Foundation (no visible change)

- [ ] P1: Permission catalog + defaults in shared
- [ ] P2: API permission resolver (settings row, cache, owner = all)
- [ ] P3: `@Can` guard, `/me` returns permissions, orders list as tracer

### Checkpoint A — defaults reproduce today's access exactly

### Phase 2: The page

- [ ] P4: `GET/PUT /admin/permissions` (owner-only, audited)
- [ ] P5: Roles & Permissions page
- [ ] P6: `useCan` + sidebar + no-access state

### Checkpoint B — owner can untick a page for Staff and Staff loses it (API + UI)

### Phase 3: Area by area

- [ ] P7: Orders actions
- [ ] P8: Catalog + inventory actions
- [ ] P9: Field: purchase price
- [ ] P10: Field: revenue + Sales Report
- [ ] P11: Customers, blocklist, fraud check, coupons
- [ ] P12: Content, banners, reviews, media
- [ ] P13: Settings, delivery zones, redirects

### Checkpoint C — every admin route behind a permission

### Phase 4: Lock-in

- [ ] P15: Per-person exceptions on the page
- [ ] P14: Route-coverage test, remove `@Roles` on admin routes, docs (ADR-006, SPEC §5.2), live staff/manager check

### Checkpoint D — owner walkthrough

## Risks and mitigations

| Risk                                                                                                | Impact | Mitigation                                                                          |
| --------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------- |
| A route is missed and stays open (or closes)                                                        | High   | Route-coverage test (P14) + area-by-area tasks each list their routes               |
| Hidden field still leaks via another endpoint (CSV export, variant lookup, summary dialog, invoice) | High   | P9 lists every read path; test asserts no `purchasePrice` key in staff responses    |
| Hidden field wiped on save                                                                          | High   | Writes ignore unpermitted fields; test: staff PATCH leaves purchase price unchanged |
| Owner locks themselves out                                                                          | High   | Owner is not in the matrix; always all permissions                                  |
| Stale permissions across Vercel instances                                                           | Med    | 30 s TTL; page says "takes up to a minute"                                          |
| Defaults drift from today's behaviour during migration                                              | Med    | P1 test pins defaults to the current `@Roles` table; Checkpoint A compares          |
| UI shows a button the API refuses                                                                   | Low    | Same key in UI and API; 403 shows a clear toast                                     |

## Owner decisions (2026-12-10)

1. Per role, plus per-person exceptions set by the owner.
2. Staff keep selling price and order total; purchase price is the hidden field (the staff example was illustrative).
3. Admin Users and Roles & Permissions are owner-only. Fraud Checker is on for Staff.
4. Reuse the Admin Users / All Products table look.
5. Roles stay Manager and Staff.

## Original questions (answered above)

1. **Per role or per person?** Plan does per role (Manager, Staff). Do you also need "this one staff member gets X"? That adds a migration and an override column on the Admin Users page (Phase 5).
2. **"Not all details" of orders — which ones exactly?** Purchase price / profit is clear. Should Staff also be unable to see the **selling price and order total**? Note: staff who call customers to confirm COD orders usually need the amount to collect.
3. **Can Manager ever be given access to Roles & Permissions or Admin Users?** Plan says no (owner-only, locked).
4. **Design:** no screenshot exists. Plan reuses the Admin Users / All Products look: a table with one row per permission grouped by area (Orders, Catalog, …) and a checkbox column per role. OK, or will you send a screenshot?
5. **New roles** (e.g. "Packer", "Accountant")? Plan keeps the three roles; custom roles would need a schema change.
