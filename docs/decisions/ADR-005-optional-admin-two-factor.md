# ADR-005: Admin two-factor is optional per admin, with "remember this device"

- **Status:** Accepted (2026-12-01), owner decision
- **Supersedes:** "Mandatory TOTP MFA" for admins in `spec/SPEC-architecture.md` (7.1 and threat 4)

## Context

Every admin had to enter an authenticator-app code at each sign-in. The owner asked for a way to turn
two-factor off from the admin panel, for an easier option than typing a code every time, and for a dummy
admin to run tests with. The admin panel shows customer names, phone numbers and addresses, so turning
two-factor off weakens the main defence against a stolen password.

## Decision

1. **Per-admin setting, default on.** `admin_users.mfa_enabled` (migration `0013`, default `true`). Each
   admin changes their own on the Account page:
   - **Off:** `POST /admin/auth/mfa/disable` with the current password (lockout-counted, audit
     `mfa_disabled`). Clears the authenticator secret and forgets remembered devices.
   - **On:** `POST /admin/auth/mfa/setup` (pending secret, idempotent) then `POST /admin/auth/mfa/enable`
     with a code. The current session is upgraded to aal2.
2. **Password-only sessions are marked, not trusted blindly.** Login for an admin with two-factor off
   creates a session with `mfa_verified = false` and an access token with `aal: aal1` plus `mfa_off: true`.
   The API guard and the admin route guard accept `aal2` or `mfa_off === true`. Refresh and `/me` re-read
   the admin: once two-factor is back on, password-only sessions are refused (`MFA_REQUIRED`); access
   tokens already issued last at most 15 minutes.
3. **Remember this device (the easier option).** Ticking it on the code step stores a SHA-256 hashed
   random token in `admin_trusted_devices` (30 days) and sets an HttpOnly `ruvlora_admin_td` cookie
   (`__Host-` in production). At the next password login on that browser, a live token of the same admin
   skips the code (audit `trusted_device_used`). The password and Turnstile are still required.
   "Sign out all devices", "Forget remembered devices" and turning two-factor off revoke them.
4. **Test admin.** `pnpm --filter @ruvlora/api db:seed:test-admin` creates or resets a `manager` with
   two-factor off from `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD`. It refuses production and owner emails.

## Alternatives not chosen

- **Email codes and backup codes:** offered; the owner picked only "remember this device".
- **One switch for the whole panel:** weakest option; rejected in favour of per-admin.

## Consequences

- An admin with two-factor off is protected only by the password, Turnstile, login lockout and audit
  logs. The Account page warns about this.
- Owners cannot yet turn two-factor off or reset it for another admin; there is no admin-users page.
