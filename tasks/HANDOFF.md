# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):**
  - **Register now says when an account exists** (owner request): verified email -> 409 `EMAIL_IN_USE` "This email already has an account. Sign in or reset your password."; phone on any account -> 409 `PHONE_IN_USE`. Unverified email still re-sends the link. Web form already toasts the API message. Was silent before (looked like "no email sent"; Brevo itself fine). Register limit is 3/IP then 1-5-15 min lockout.
  - **Permissions P1 done:** `packages/shared/src/schemas/permissions.ts` — `PERMISSIONS` catalog (38 keys, defaults = today's `@Roles`; Fraud Checker lookup on for Staff), `OWNER_ONLY_PERMISSIONS` (admin users, permissions, fraud-check API keys, blocked-phone override), `RolePermissionsSchema`, `withRequires`, `defaultPermissions`, `effectivePermissions(role, settings?, adminId?)`. Not wired into the API yet. **Open for owner:** `products.costPrice` defaults ON for Staff (today they see it); untick on the page later, or say so and the default changes.
  - **Register form:** red `*` on Full Name, Phone, Email, Password, Confirm; **phone now required** (shared `CustomerRegisterSchema`). Checkout already had red `*` (Name/Phone/Address). **Owner decision (2026-12-10): email stays required on register until SMS OTP exists**, then make it optional (needs `customer_profiles.email` nullable).
  - **Admin Users: owner can delete other admins** (`DELETE /admin/users/:id`, row "Delete" + confirm). Same guards as edit: not self, last active owner kept; signs out everywhere, voids unused set-password links, audit row keeps email/name/role (orders/history keep the old id, names show blank). Delete button stays off until the admin's email is typed. Unit tests only, not clicked in a browser.
  - **Sales Report SR-6 was already built** (e4e10f4); plan just unticked. Browser-checked: Daily = Product/Brand/Zone tabs, no chart; Monthly = Day tab + chart; 1440/768/375 no overflow; units/discount now correct (9 units, ৳800 for Dec).
  - **Prod migrations now automatic:** `deploy.yml` job `migrate-production` runs `db:migrate` before production deploys (push to `main`). Needs GitHub `production` environment secret `MIGRATION_DATABASE_URL` (Supabase Session pooler, 5432); without it the main deploy stops before deploying. Owner adds it once.
  - **Customer "My Orders" + self-cancel (owner-approved, todo 5.7.2e).** Orders placed while signed in record `orders.placed_by_profile_id` (migration **0018**, applied on dev; **prod needs `db:migrate` for 0017 + 0018 before merge**). Ownership never uses the phone number (unverified: anyone can register with someone's phone). API `GET /account/orders`, `GET /account/orders/:orderNumber`, `POST …/cancel` (pending only, row lock vs staff confirm, same-site origin check, live-session check, 10/h/IP, no admin fields returned). Checkout links the account best-effort (bad session -> guest order). Web `/account/orders` + detail with Cancel (optional reason), link on `/account`. Admin: timeline shows "by Customer"; customer page warns "Cancelled N orders from their account in the last 30 days". Live API run on dev DB: 22/22 security checks passed, data cleaned up.
  - **Not verified in a browser:** web `next dev` on :3000 is stuck in a Fast Refresh reload loop (also on the old `/account` and `/profile`), so pages were not screenshotted. Restart it, then check `/account/orders` at 320/768/1440 and click Cancel.
  - **Policy drafts complete:** all owner answers in, 0 `[CONFIRM]`; dev DB pages refreshed (still unpublished; seed now refreshes drafts never saved in admin). Owner reviews + publishes in admin `/content/footer-contact`.
  - **Coupons: once per customer phone** (checkout refuses reuse; cancelled orders count, trashed do not). Checkout preview has no phone, so the refusal shows only when placing the order.
  - **Admin Users (owner-only, `/admin-users`)**: list (role, status, two-factor, last sign-in), add (set-password email, 24 h link; two-factor setup at first sign-in), edit role / turn off, reset 2FA, sign out everywhere, send password link. Owner can't act on self; last active owner protected; every change revokes sessions + logged in `audit_logs`; writes origin-checked. Live: 17/17 API checks; page screenshotted at 375/768/1440. A demoted/turned-off admin keeps access up to 15 min (access-token TTL).
  - **Fixed:** sales report showed 0 units and missed product markdowns in discount (Drizzle renders `${orders.id}` unqualified in single-table selects); My Orders showed 0 items. Use `common/qualified-order-id.ts` for such subqueries.
- **Owner decisions (2026-12-09):** Admin Users page is **owner-only**; new admins get a **set-password email** (reuse admin password-reset token flow, no temp passwords); Sales Report **SR-6 build it** (breakdown tabs + chart below table, `tasks/plan-sales-report.md`).
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Checkout allows 3 orders/15 min per IP (in-memory; restart resets). Test customers: insert a verified `customer_profiles` row (scrypt hash) and log in on :4100; the cookies also work on :3000 (same DB/secret). Clean up orders **after restoring stock**.
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

0. **[ ] Roles & Permissions — P2 next** (`tasks/todo-permissions.md`): `PermissionsService` reading `site_settings.admin_role_permissions`; filter unknown keys before `RolePermissionsSchema.parse`, then `effectivePermissions`. Skills: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:security-and-hardening`.
1. **[ ] Restart web `next dev`**, then browser-check My Orders (320/768/1440, cancel flow) and Checkpoint R4.
2. **[ ] Owner adds `MIGRATION_DATABASE_URL`** (GitHub → Environments → production) before the next merge to `main`.
3. **[ ] R5 SEO** (R5.1 metadata helper + JSON-LD), `tasks/todo.md` Phase R.
4. Owner: Checkpoints R2/R3 walkthroughs, Sales Report Checkpoint C (real day/week/month vs known orders), prod banners.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; browser check: `/agent-skills:browser-testing-with-devtools`; R5: `/agent-skills:spec-driven-development`, `/agent-skills:test-driven-development`, `/agent-skills:incremental-implementation`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom). `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: use pooler :6543. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
