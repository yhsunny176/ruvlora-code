# ADR-006: Admin access is decided by permission keys, set per role by the owner

- **Status:** Accepted (2026-12-10), owner decision; implemented P1–P14 (`tasks/todo-permissions.md`)
- **Supersedes:** the fixed RBAC matrix in `spec/SPEC-architecture.md` §5.2 and the role hierarchy in
  `RolesGuard` (owner > manager > staff)

## Context

Admin access was hard-coded with `@Roles(...)` on each route plus a role hierarchy. The owner asked to
choose what Managers and Staff may see and do (which pages, which actions, which money fields) from the
admin panel, and to give one person different access without a new role.

## Decision

1. **Code-defined keys.** `PERMISSIONS` in `packages/shared/src/schemas/permissions.ts` lists every key
   (`orders.create`, `products.costPrice`, `dashboard.revenue`, ...) with label, group, help, `requires`
   and default roles. API, admin UI and the Roles & Permissions page read the same list.
2. **Two roles plus per-person exceptions.** Access = role keys + person's allows − person's denies.
   Owner always has every key and cannot be edited, so nobody can lock the store out.
3. **Owner-only keys** (`adminUsers.manage`, `permissions.manage`, `fraudCheck.settings`,
   `orders.blocklistOverride`) can never be granted; those routes keep `@Roles('owner')`.
4. **Storage without a migration:** one `site_settings` row `admin_role_permissions`
   (`{ manager, staff, people }`). Missing row = defaults, which reproduce the old `@Roles` access.
   Unknown keys are dropped on read; `requires` is applied on save; saves are audited.
5. **Enforced on the server.** Admin routes carry `@Roles('owner','manager','staff')` (keeps customers
   out and selects the admin auth scope) plus `@Can(key)` checked by `PermissionsGuard`. Keys are resolved
   per request with a 30 s in-process cache, so changes apply within ~30 s; they are not in the token.
6. **No role hierarchy.** `RolesGuard` only checks that the role is listed (owner always passes). A
   manager is not implicitly a staff member; keys decide.
7. **Field level: strip on read, ignore on write.** Without `products.costPrice` purchase prices are
   removed from responses and ignored in writes, so a save from a hidden field never blanks the stored
   value. Same for `dashboard.revenue` and the sales report.
8. **UI follows the API.** `/admin/auth/me` returns `permissions`; `useCan(key)` hides nav items and
   controls. The UI only hides what the API already refuses.
9. **Fail closed in CI.** `backend/api/test/admin-route-coverage.spec.ts` walks every controller via Nest
   metadata and fails when a non-public admin route has neither `@Can` nor `@Roles('owner')`, when a
   route lacks the guard that reads its metadata, or when a `@Can` route is `@Public`. Only the admin's
   own session routes under `admin/auth/*` are exempt.

## Alternatives not chosen

- **Custom roles:** more flexible but more to explain; per-person exceptions cover the real cases.
- **Permissions in the JWT:** no DB read per request, but changes would wait up to 15 min for refresh.
- **New tables:** one settings row is enough for two roles and a handful of people.

## Consequences

- Every new admin route needs a key (or `@Roles('owner')`), or CI fails.
- A new key needs an entry in `PERMISSIONS` with defaults; the page picks it up automatically.
- Revoking access takes up to ~30 s per API instance (cache TTL).
- Some UI edit buttons still show for view-only keys (media, customers, coupons); the API returns 403.
