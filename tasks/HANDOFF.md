# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-10):**
  - Saved address cards: edit/delete are now icon-only buttons in the top-right corner (`saved-addresses.tsx`); delete confirm and "Set as default" stay below the address. Not browser-checked.
  - **Saved delivery addresses** (owner-approved: new table, location only, existing styling). Migration **0019** `customer_profile_addresses` (account-owned, never phone-matched; one default per account via partial unique index; max 10). **Applied on dev; prod picks it up via the `migrate-production` job.**
    - Shared: `CustomerAddressInputSchema` / `CustomerAddressSchema` / `CUSTOMER_ADDRESSES_MAX` (`schemas/customer-addresses.ts`); dedupe reuses `customerAddressKey`.
    - API `account/addresses`: GET, POST, PATCH `:id`, DELETE `:id`, POST `:id/default` (web scope, live-session check, same-site origin on writes, 60/10 min/IP). Every write locks the `customer_profiles` row. Deleting the default promotes the newest remaining one. 409 `ADDRESS_EXISTS`, 400 `ADDRESS_LIMIT`, 404 `ADDRESS_NOT_FOUND`.
    - Checkout: signed-in orders save their address after the order (skipped if duplicate/full; failure only logged, order still returned).
    - Web: `components/account/saved-addresses.tsx` (cards + native `<dialog>` form, inline delete confirm). Checkout shows the cards above the address fields for signed-in users, preselects the default, picking fills district/thana/street, manual edits drop the selection. `/profile` has a "Saved addresses" card (add/edit/delete/set default).
    - Checked: unit tests (API service + checkout controller, shared schema), live API run on :4100 against dev DB (CRUD, dup 409, bad district 400, cross-site 403, unknown id 404, default handoff); test account deleted. **Not browser-checked** (dialog + CheckoutSelect dropdown inside it, 320–1440). Checkout auto-save not run live (needs a real order).
  - Earlier today: admin trash keeps orders in customer history, admin orders Source column, best-selling curved cards, home discount pill, order details layout, My Orders redesign + live tracking, shared invoice, inline rate-limit notices, register/forgot-password account-state messages, Permissions P1 (`packages/shared/src/schemas/permissions.ts`), automatic prod migrations.
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Customer login is `POST /auth/login` (`identifier`, `password`, any `turnstileToken`). Test customers: insert a verified `customer_profiles` row (`scrypt$salt$hex`, keylen 64). Checkout allows 3 orders/15 min per IP. Clean up orders **after restoring stock**.
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path. Fastify rejects DELETE with `Content-Type: application/json` and no body (web client only sets it with a body).

## Next Task

0. **[ ] Browser-check saved addresses** (checkout as signed-in user + `/profile`, 320/768/1440): dialog dropdown not clipped, preselect, edit refills the form, delete confirm, place one order and see the address saved.
1. **[ ] Roles & Permissions — P2** (`tasks/todo-permissions.md`): `PermissionsService` reading `site_settings.admin_role_permissions`; filter unknown keys before `RolePermissionsSchema.parse`, then `effectivePermissions`.
2. **[ ] Browser-check My Orders with a real signed-in account** (cancel flow) and Checkpoint R4.
3. **[ ] Owner adds `MIGRATION_DATABASE_URL`** (GitHub → Environments → production) before the next merge to `main` (0017–0019 pending on prod).
4. **[ ] R5 SEO** (R5.1 metadata helper + JSON-LD), `tasks/todo.md` Phase R. Open for owner: guest Track Order page; `products.costPrice` default for Staff.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; browser checks: `/agent-skills:browser-testing-with-devtools`; P2: `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:security-and-hardening`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom). `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: `node --env-file=.env -e` in `backend/api` (pg resolves there). Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
