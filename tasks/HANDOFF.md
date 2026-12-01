# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed (2026-12-01):** **Checkout zone-loading bug fixed.** Root cause: until `/settings/delivery-zones` loads (or if it fails) the form holds placeholder zones whose ids the API rejects ("Selected delivery zone is invalid or inactive"). Now `submitCodCheckout` swaps a placeholder for the live zone before posting; if zones can't load it stops with a friendly message (never posts a placeholder); if the live charge differs from the one shown it stops, and the form shows the live zones so the customer re-confirms. Unit tests + O-16 E2E now blocks the page's zones requests (fails without the fix, passes with it).
- **Before that (2026-12-01):** **Optional admin two-factor + test admin + O-16 done.** Owner decisions: each admin may turn two-factor off on their own Account page (password re-check); the only "easier" option wanted is **Remember this device (30 days)**; migration approved; test admin is a **manager**. See **ADR-005**.
  - DB `0013` (applied to dev): `admin_users.mfa_enabled` (default true) + `admin_trusted_devices`.
  - API: two-factor-off login = password-only session (`mfa_verified=false`, token `aal1` + `mfa_off: true`); API guard and admin `proxy.ts` accept `aal2` or `mfa_off`. Refresh/`me` refuse password-only sessions once two-factor is back on. New `POST /admin/auth/mfa/disable|setup|enable`, `/admin/auth/trusted-devices/revoke`; `mfa/verify` takes `rememberDevice` (cookie `ruvlora_admin_td`); logout-all forgets devices. `/me` returns `mfaEnabled`, `trustedDeviceCount`.
  - Admin UI: Account page is live (identity, On/Off, QR enable dialog, password disable dialog, forget devices). Code step has "Remember this device for 30 days"; login checkbox renamed "Keep me signed in (7 days)".
  - **Test admin:** `pnpm --filter @ruvlora/api db:seed:test-admin` (creates/resets `E2E_ADMIN_EMAIL` from `backend/api/.env` as manager, two-factor off). Created in dev DB as `e2e-manager@ruvlora.test`; its password is only in your local `backend/api/.env`. No `#` in `.env` values (comment).
  - **O-16:** Playwright (`@playwright/test` in web) `e2e/order-admin-journey.spec.ts` passed 2/2 on 2026-12-01. Run: start an API with the Turnstile test secret, e.g. `PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start` in `backend/api`, then `E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test` (web :3000 + admin :3001 running). Default product `lattafa-khamrah-qahwa-...` (needs 2+ units; `rayhaan-lion` has 1). Each run leaves its web order **confirmed** (holds 1 unit): cancel E2E orders after. Checkout throttle is 3 orders / 15 min per IP (restart the test API to reset).
  - Live-verified on dev DB: password-only login, enable → code required → remember device skips code → disable with password. All E2E test orders cancelled, stock restored.
- **Before that (2026-12-01):** O-15a/b Sales Report API + page, Checkpoint E; O-14a/b Coupons; delivery district; CSV bulk upload; converter MC-10 (see `git log`).
- **API has no global prefix** (`/checkout/...`, `/admin/...`); `/api/v1` is only the frontends' proxy path.
- **Open owner questions:** should cancelling/returning an order give the coupon use back? Per-customer coupon limits need a schema change. Owner-side reset of another admin's two-factor needs an admin-users page.
- **Owner rule:** every admin page with a table must match `ruvlora-design/admin-panel/all-products.jpg` and reuse the All Products components.
- **Known data issue:** product-editor notes all get category `Aromatic`; `rayhaan-lion` heart notes duplicate base notes.

## Next Task

1. **[ ] Next:** pick the next slice from `tasks/todo.md` (Sales/Order Management O-1…O-16 is complete).
2. Still open for the owner: real CSV upload + publish switch on dev DB; converter Checkpoint C (~20 real photos); O-13 owner check (edit/trash/restore/delete a real order).

- **Skills to Use:** `ruvlora-workflow`, `test-driven-development`, `frontend-ui-engineering`

## Environment & Tooling Notes (Do Not Re-Debug)

- Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`. Node runs `.mts` scripts directly (no tsx installed).
- Only one `next dev` per app folder: a second instance on another port exits ("Another next dev server is already running").
- Web has no direct `zod` dependency. Next 16 `revalidateTag(tag, profile)` needs a profile (`{ expire: 0 }`).
- `pnpm add` rewrites `pnpm-lock.yaml`; run prettier on it. Prettier on a whole folder can flip CRLF; fix with `git add --renormalize`.
- Tailwind v4: never `[var(--...)]`. Tiptap needs `immediatelyRender: false`. R2 domain env quirks as in CLAUDE.md.
- commitlint rejects a sentence-case subject (e.g. starting with "Playwright").
