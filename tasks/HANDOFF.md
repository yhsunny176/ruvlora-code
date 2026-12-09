# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-09):**
  - **Customer "My Orders" + self-cancel (owner-approved, todo 5.7.2e).** Orders placed while signed in record `orders.placed_by_profile_id` (migration **0018**, applied on dev; **prod needs `db:migrate` for 0017 + 0018 before merge**). Ownership never uses the phone number (unverified: anyone can register with someone's phone). API `GET /account/orders`, `GET /account/orders/:orderNumber`, `POST …/cancel` (pending only, row lock vs staff confirm, same-site origin check, live-session check, 10/h/IP, no admin fields returned). Checkout links the account best-effort (bad session -> guest order). Web `/account/orders` + detail with Cancel (optional reason), link on `/account`. Admin: timeline shows "by Customer"; customer page warns "Cancelled N orders from their account in the last 30 days". Live API run on dev DB: 22/22 security checks passed, data cleaned up.
  - **Not verified in a browser:** web `next dev` on :3000 is stuck in a Fast Refresh reload loop (also on the old `/account` and `/profile`), so pages were not screenshotted. Restart it, then check `/account/orders` at 320/768/1440 and click Cancel.
  - **Policy drafts complete:** all owner answers in, 0 `[CONFIRM]`; dev DB pages refreshed (still unpublished; seed now refreshes drafts never saved in admin). Owner reviews + publishes in admin `/content/footer-contact`.
  - **Coupons: once per customer phone** (checkout refuses reuse; cancelled orders count, trashed do not). Checkout preview has no phone, so the refusal shows only when placing the order.
  - Dashboard "Download Reports" already exports the selected tab only (owner Q14: no change).
  - Earlier: R4.1–R4.4 reviews done; Checkpoint R4 recheck (reject -> strip leaves) also waits on the web dev restart.
- **Owner decisions (2026-12-09):** Admin Users page is **owner-only**; new admins get a **set-password email** (reuse admin password-reset token flow, no temp passwords); Sales Report **SR-6 build it** (breakdown tabs + chart below table, `tasks/plan-sales-report.md`).
- **E2E/test API recipe:** in `backend/api`: `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start`. Checkout allows 3 orders/15 min per IP (in-memory; restart resets). Test customers: insert a verified `customer_profiles` row (scrypt hash) and log in on :4100; the cookies also work on :3000 (same DB/secret). Clean up orders **after restoring stock**.
- **API has no global prefix**; `/api/v1` is only the frontends' proxy path.

## Next Task

1. **[ ] Restart web `next dev`**, then browser-check My Orders (320/768/1440, cancel flow) and Checkpoint R4.
2. **[ ] Admin users page** (owner approved): list, add (set-password email), change role, deactivate, reset two-factor, sign out everywhere; owner-only, audit-logged, never remove the last owner. Spec first.
3. **[ ] Sales Report SR-6** (owner approved).
4. **[ ] R5 SEO** (R5.1 metadata helper + JSON-LD), `tasks/todo.md` Phase R.
5. Owner: Checkpoints R2/R3 walkthroughs, Sales Report Checkpoint C (SR-6 open), prod banners + migrations 0017/0018.

- **Skills to Use (invoke before coding):** `ruvlora-workflow`; browser check: `/agent-skills:browser-testing-with-devtools`; R5: `/agent-skills:spec-driven-development`, `/agent-skills:test-driven-development`, `/agent-skills:incremental-implementation`; before push: `/agent-skills:code-review-and-quality`.

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Git Bash rewrites `/path` args: prefix `MSYS_NO_PATHCONV=1`.
- Admin Vitest runs in `node` (no jsdom). `next build` rewrites `frontend/admin/next-env.d.ts`; `git checkout` it after.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. commitlint rejects sentence-case subjects.
- Ad-hoc dev-DB scripts: use pooler :6543. Playwright: `channel: 'msedge'`. Web settings cache: POST `/api/revalidate?tag=site-settings` with `x-revalidate-secret`.
