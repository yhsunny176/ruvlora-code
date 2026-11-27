# Task Breakdown: Production-Grade Authentication & Account Security

> **Parent Plan:** [tasks/plan-auth.md](./plan-auth.md)
> **Workflow Rules:** Follow `.agents/skills/ruvlora-workflow/SKILL.md` (Desktop → Responsive `-r` paired tasks for `frontend/web`, restrained GSAP motion, PowerShell 5.1 `; if ($?) { ... }` chaining, commit & push to `dev`, update `tasks/HANDOFF.md` before finishing each task).

---

## Phase 1: Shared Auth Contracts (`packages/shared`)

## Task A1: Define shared auth Zod schemas, identifier normalizer, and redirect sanitizer

**Description:** Create `@ruvlora/shared` auth validation contracts used identically across `frontend/web`, `frontend/admin`, and `backend/api`. Includes a unified Storefront login `identifier` parser (email OR Bangladesh E.164 phone `+8801XXXXXXXXX`), Storefront registration schema (required email + optional BD phone + password), Admin login schema (email + password), password strength rules, TOTP 6-digit schema, and strict `sanitizeRedirectPath` utility preventing open redirects.

**Acceptance criteria:**

- [x] `packages/shared/src/schemas/auth.ts` exports `normalizeBdPhone`, `parseLoginIdentifier`, `customerRegisterSchema`, `customerLoginSchema`, `adminLoginSchema`, `totpCodeSchema`, `forgotPasswordSchema`, `resetPasswordSchema`, `sanitizeRedirectPath`, and inferred TypeScript types.
- [x] `sanitizeRedirectPath` accepts safe relative paths (`/account`, `/orders?status=pending`) and rejects external URLs, `//evil.com`, `/\evil.com`, and `javascript:` schemes by falling back to `/`.
- [x] Unit tests cover valid/invalid BD phones (`017...`, `+88017...`, `88017...`), email normalization, password policy boundaries, and open-redirect edge cases.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/shared lint; if ($?) { pnpm --filter @ruvlora/shared typecheck }; if ($?) { pnpm --filter @ruvlora/shared test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/shared build`
- [x] Manual check: Verify all auth schemas import cleanly from `@ruvlora/shared`.

**Dependencies:** None

**Files likely touched:**

- `packages/shared/src/schemas/auth.ts`
- `packages/shared/src/index.ts`
- `packages/shared/tests/auth.test.ts`

**Estimated scope:** Small (3 files)

---

## Phase 2: Customer Storefront Auth UI (`frontend/web`) — Built First

## Task A2a: Build Storefront `AuthShell` and `/login` desktop page

**Description:** Create the reusable quiet-luxury `AuthShell` wrapper and the desktop `/login` page for `frontend/web` matching `DESIGN.md` tokens (`#FDFDFD` canvas, `#EEEDE9` hairline borders, `Instrument Serif` headline, `Plus Jakarta Sans` UI). Includes a single unified `"Email or Phone Number"` input, password input with accessible show/hide toggle, `"Remember me (30 days)"` checkbox, `"Forgot password?"` link, Cloudflare Turnstile widget slot, client-side Zod validation from `@ruvlora/shared`, and restrained GSAP entrance animation (`y: 14 -> 0`, `once: true`).

**Acceptance criteria:**

- [x] `/login` renders `AuthShell` with `noindex` metadata (`robots: { index: false, follow: false }`), single unified `Email or Phone Number` field, password visibility toggle, `Remember me` checkbox, Turnstile container, and link to `/register`.
- [x] Client validation uses `customerLoginSchema` from `@ruvlora/shared` and displays calm, accessible field errors without revealing sensitive details.
- [x] GSAP entrance respects `prefers-reduced-motion: reduce` and never obscures inputs on initial render if JS is slow.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web build`
- [ ] Manual check: Inspect `/login` at `1440px` desktop viewport for `DESIGN.md` fidelity and keyboard tab order.

**Dependencies:** Task A1

**Files likely touched:**

- `frontend/web/src/components/auth/auth-shell.tsx`
- `frontend/web/src/components/auth/turnstile-field.tsx`
- `frontend/web/src/components/auth/login-form.tsx`
- `frontend/web/src/app/login/page.tsx`
- `frontend/web/test/auth-login-page.spec.tsx`

**Estimated scope:** Medium (5 files)

---

## Task A2a-r: Make Storefront `AuthShell` and `/login` responsive (`320px–1440px`)

**Description:** Execute the mandatory responsive conversion pair for `AuthShell` and `/login` across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), and `xl` (`1440px`), guaranteeing zero horizontal overflow, `≥ 44px` mobile touch targets on inputs/buttons/checkboxes, and comfortable mobile keyboard input types.

**Acceptance criteria:**

- [x] Zero horizontal overflow across `320px`, `375px`, `768px`, `1024px`, and `1440px`.
- [x] All interactive controls (inputs, password toggle, Remember Me tap area, primary submit CTA, links) meet `≥ 44px` height/touch target rules on mobile.
- [x] Responsive layout tests verify structure and accessibility attributes.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web build`
- [ ] Manual check: Inspect `/login` in browser responsive mode at `320px`, `768px`, `1024px`, and `1440px`.

**Dependencies:** Task A2a

**Files likely touched:**

- `frontend/web/src/components/auth/auth-shell.tsx`
- `frontend/web/src/components/auth/login-form.tsx`
- `frontend/web/test/auth-login-page.spec.tsx`

**Estimated scope:** Small (3 files)

---

## Task A2b: Build Storefront `/register` and `/verify-email` desktop pages

**Description:** Implement `/register` and `/verify-email` in `frontend/web`. Registration collects Full Name, **Email** (required for mandatory verification), **Phone Number (Optional)** (`+8801XXXXXXXXX` with helper text noting upcoming SMS OTP & faster COD checkout), Password with an accessible live strength indicator, Confirm Password, and Turnstile slot. `/verify-email` handles `?token=` verification states (verifying, verified, invalid/expired) and post-signup `"Verify your email"` inbox instructions with a rate-limited resend button.

**Acceptance criteria:**

- [x] `/register` enforces `customerRegisterSchema`, shows live password requirements, clearly marks Email verification as required and Phone as optional (noting future SMS OTP), and transitions to the check-inbox state on submit.
- [x] `/verify-email` gracefully renders pending-inbox, token-verified, and expired-token states with accessible status announcements (`role="status"` / `aria-live="polite"`).
- [x] Unit tests cover form validation, password strength feedback, and `/verify-email` state rendering.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web build`
- [ ] Manual check: Inspect `/register` and `/verify-email` at `1440px`.

**Dependencies:** Task A2a

**Files likely touched:**

- `frontend/web/src/components/auth/password-strength-meter.tsx`
- `frontend/web/src/components/auth/register-form.tsx`
- `frontend/web/src/app/register/page.tsx`
- `frontend/web/src/app/verify-email/page.tsx`
- `frontend/web/test/auth-register-verify.spec.tsx`

**Estimated scope:** Medium (5 files)

---

## Task A2b-r: Make Storefront `/register` and `/verify-email` responsive (`320px–1440px`)

**Description:** Refine `/register`, `PasswordStrengthMeter`, and `/verify-email` for mobile and tablet breakpoints (`320px` through `1440px`), ensuring crisp field spacing, readable helper hints on `320px`, `≥ 44px` touch targets, and zero horizontal scroll.

**Acceptance criteria:**

- [x] `/register` and `/verify-email` fit cleanly at `320px`, `768px`, `1024px`, and `1440px` with zero horizontal overflow.
- [x] Phone input uses `inputMode="tel"` and `autoComplete="tel"`; email uses `type="email"` and `autoComplete="email"`; password fields use `autoComplete="new-password"`.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web build`
- [ ] Manual check: Verify `/register` and `/verify-email` at `320px`, `768px`, and `1440px`.

**Dependencies:** Task A2b

**Files likely touched:**

- `frontend/web/src/components/auth/register-form.tsx`
- `frontend/web/src/app/verify-email/page.tsx`
- `frontend/web/test/auth-register-verify.spec.tsx`

**Estimated scope:** Small (3 files)

---

## Task A2c: Build Storefront `/forgot-password`, `/reset-password`, and Header Account/Logout UI

**Description:** Implement `/forgot-password` (email + Turnstile + enumeration-safe confirmation banner), `/reset-password` (`?token=` + new password strength meter + confirm password), and the Storefront `/account` & Header Account popover/link wiring in `frontend/web/src/components/layout/header.tsx` so guests navigate cleanly to `/login` and authenticated shoppers can access `/account` and trigger **Sign out** / **Sign out all devices**.

**Acceptance criteria:**

- [x] `/forgot-password` always displays an enumeration-safe confirmation message after valid submit.
- [x] `/reset-password` validates `resetPasswordSchema` and handles missing/expired `?token=` cleanly with a link back to `/forgot-password`.
- [x] `StorefrontHeader` account action routes guests to `/login` and shows Sign Out / Account actions when signed in, with `/account` preview page wired.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web build`
- [ ] Manual check: Verify `/forgot-password`, `/reset-password`, `/account`, and header account navigation at `1440px`.

**Dependencies:** Task A2b

**Files likely touched:**

- `frontend/web/src/app/forgot-password/page.tsx`
- `frontend/web/src/app/reset-password/page.tsx`
- `frontend/web/src/app/account/page.tsx`
- `frontend/web/src/components/layout/header.tsx`
- `frontend/web/test/auth-recovery-account.spec.tsx`

**Estimated scope:** Medium (5 files)

---

## Task A2c-r: Make Storefront `/forgot-password`, `/reset-password`, and `/account` responsive (`320px–1440px`)

**Description:** Complete the responsive conversion pair for `/forgot-password`, `/reset-password`, `/account`, and the header account menu across `320px–1440px`, ensuring mobile touch targets (`≥ 44px`), accessible dialog/dropdown dismissal, and zero overflow.

**Acceptance criteria:**

- [x] All recovery and account pages render cleanly across `320px`, `768px`, `1024px`, and `1440px` with zero horizontal overflow.
- [x] Header account menu/link remains accessible on both mobile (`320px`) and desktop (`1440px`).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web build`
- [ ] Manual check: Inspect all storefront auth routes across `320px`, `768px`, `1024px`, and `1440px`.

**Dependencies:** Task A2c

**Files likely touched:**

- `frontend/web/src/app/forgot-password/page.tsx`
- `frontend/web/src/app/reset-password/page.tsx`
- `frontend/web/src/app/account/page.tsx`
- `frontend/web/test/auth-recovery-account.spec.tsx`

**Estimated scope:** Small (4 files)

---

## Checkpoint A1: After Tasks A1–A2c-r (Storefront Auth UI Complete)

- [x] `@ruvlora/shared` and `@ruvlora/web` pass `lint`, `typecheck`, `test`, and `next build`
- [x] All Storefront auth routes (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/account`) verified across `320px–1440px`
- [ ] Owner reviews Storefront Auth UI before or alongside Admin Auth UI

---

## Phase 3: Admin Operations Desk Auth UI (`frontend/admin`)

## Task A3a: Build Admin `/login` and `/login/mfa` UI (No Public Registration)

**Description:** Build the Apothecary-styled Admin authentication pages in `frontend/admin`: `/login` (Email + Password + `"Remember this device (7 days)"` checkbox + Turnstile slot + `"Forgot password?"` link, with **zero public signup** and a clear personnel-only notice) and `/login/mfa` (6-digit auto-advancing TOTP code verification with paste support, plus first-login TOTP QR code enrollment view).

**Acceptance criteria:**

- [x] `/login` enforces `adminLoginSchema`, shows no registration option, includes `noindex` metadata, and works cleanly on desktop (`1440px`) and mobile (`360px`).
- [x] `/login/mfa` supports 6-digit OTP entry (keyboard auto-advance, backspace, full-code paste) and switches cleanly to the TOTP enrollment QR + manual secret view when MFA is not yet enrolled.
- [x] Unit tests verify validation, no-signup invariant, and 6-digit TOTP paste/input behavior.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin lint; if ($?) { pnpm --filter @ruvlora/admin typecheck }; if ($?) { pnpm --filter @ruvlora/admin test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build`
- [ ] Manual check: Inspect `/login` and `/login/mfa` at `360px` and `1440px`.

**Dependencies:** Task A1

**Files likely touched:**

- `frontend/admin/src/components/auth/admin-auth-shell.tsx`
- `frontend/admin/src/app/login/page.tsx`
- `frontend/admin/src/app/login/mfa/page.tsx`
- `frontend/admin/src/components/auth/totp-input.tsx`
- `frontend/admin/test/auth-login-mfa.spec.tsx`

**Estimated scope:** Medium (5 files)

---

## Task A3b: Build Admin `/forgot-password`, `/reset-password`, and Logout Controls

**Description:** Implement `/forgot-password` and `/reset-password` (requiring 12+ character strong admin passwords) in `frontend/admin`, plus a reusable Logout button in the Admin sidebar/account footer and `/account` view (`SPEC-admin-pages.md` §4.15) showing session status, MFA badge, and Sign Out / Sign Out All Devices actions.

**Acceptance criteria:**

- [x] Admin `/forgot-password` and `/reset-password` use Apothecary tokens, enforce 12+ char admin password rules, and never leak account existence.
- [x] Admin dashboard sidebar and `/account` page expose clear Logout / Sign Out All Devices actions usable on desktop and mobile (`360px`).
- [x] Unit tests cover password recovery validation and Logout control rendering.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin lint; if ($?) { pnpm --filter @ruvlora/admin typecheck }; if ($?) { pnpm --filter @ruvlora/admin test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build`
- [ ] Manual check: Inspect `/forgot-password`, `/reset-password`, and `/account` in `frontend/admin` at `360px` and `1440px`.

**Dependencies:** Task A3a

**Files likely touched:**

- `frontend/admin/src/app/forgot-password/page.tsx`
- `frontend/admin/src/app/reset-password/page.tsx`
- `frontend/admin/src/app/account/page.tsx`
- `frontend/admin/src/app/page.tsx`
- `frontend/admin/test/auth-recovery-logout.spec.tsx`

**Estimated scope:** Medium (5 files)

---

## Checkpoint A2: After Tasks A3a–A3b (Admin Auth UI Complete)

- [x] `@ruvlora/admin` passes `lint`, `typecheck`, `test`, and `next build`
- [ ] Admin `/login`, `/login/mfa`, `/forgot-password`, `/reset-password`, and `/account` verified on `360px` and `1440px`
- [ ] All Storefront & Admin Auth UI screens reviewed before starting Phase 4 backend implementation

---

## Phase 4: Backend Auth Engine, Database & Security Controls (`backend/api`)

## Task A4a: Add Drizzle auth schema tables and PostgreSQL migration

**Description:** Define `customer_profiles`, `auth_sessions`, `auth_tokens`, `auth_attempts`, and `auth_audit_logs` in `backend/api/src/database/schema/auth.ts`, export them from `schema/index.ts`, and generate/verify the Drizzle SQL migration with appropriate unique constraints and lookup indexes (`token_hash`, `family_id`, `(scope, identifier_hash, ip_address)`).

**Acceptance criteria:**

- [x] `auth.ts` defines all 5 auth tables with strict foreign keys, `timestamptz` columns, and indexes.
- [x] Schema compiles cleanly with Drizzle ORM and TypeScript strict mode.
- [x] Migration SQL is generated and reviewed for safe additive deployment.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/api lint; if ($?) { pnpm --filter @ruvlora/api typecheck }; if ($?) { pnpm --filter @ruvlora/api test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/api build`
- [x] Manual check: Inspect generated Drizzle migration SQL for all 5 auth tables and indexes.

**Dependencies:** Task A1

**Files likely touched:**

- `backend/api/src/database/schema/auth.ts`
- `backend/api/src/database/schema/index.ts`
- `backend/api/src/database/migrations/` (generated migration)

**Estimated scope:** Small (2–3 files)

---

## Task A4b: Implement Auth security primitives (lockout, SHA-256 tokens, cookies, email mailer)

**Description:** Build core security utilities inside `backend/api/src/modules/auth/`: dual-key brute-force tracker & progressive lockout (`auth_attempts`), cryptographically random SHA-256 token generator/verifier (`auth_tokens`), cookie helper issuing separate `__Host-ruvlora_web_*` / `__Host-ruvlora_admin_*` HttpOnly cookies with Remember Me TTL rules, Origin/CSRF check helper, and transactional email adapter (for verification & password reset emails) with safe dev/test logger fallback.

**Acceptance criteria:**

- [x] Dual-key rate limiter locks out after `5` failed login attempts per `15m` per IP or normalized identifier and records an audit event.
- [x] Token service never stores plaintext tokens in PostgreSQL (SHA-256 only) and enforces single-use `used_at IS NULL` atomic consumption.
- [x] Unit tests verify lockout escalation, single-use token consumption, cookie attributes (`HttpOnly`, `Secure`, `SameSite=Lax`, Remember Me `Max-Age`), and CSRF origin validation.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/api lint; if ($?) { pnpm --filter @ruvlora/api typecheck }; if ($?) { pnpm --filter @ruvlora/api test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/api build`
- [x] Manual check: Review cookie flags and token hashing logic against `tasks/plan-auth.md` §2.

**Dependencies:** Task A4a

**Files likely touched:**

- `backend/api/src/modules/auth/auth-security.service.ts`
- `backend/api/src/modules/auth/auth-cookies.util.ts`
- `backend/api/src/modules/auth/auth-mailer.service.ts`
- `backend/api/test/auth-security.service.spec.ts`

**Estimated scope:** Medium (4 files)

---

## Task A4c: Implement Customer Auth API (`register`, `verify-email`, `login`, `refresh`, `logout`, `me`)

**Description:** Implement customer authentication endpoints on `backend/api`: `POST /auth/register` (Turnstile + required email + optional BD phone + mandatory email verification token), `POST /auth/verify-email`, `POST /auth/resend-verification` (enumeration-safe + throttled), `POST /auth/login` (unified email-or-phone lookup + verified-email gate + Remember Me + HttpOnly cookies), `POST /auth/refresh` (rotation + replay reuse detection revoking family), `POST /auth/logout`, `POST /auth/logout-all`, and `GET /auth/me`. Update `AuthGuard` to read either `Authorization: Bearer` or the scoped HttpOnly access cookie.

**Acceptance criteria:**

- [x] Unverified customers are blocked from completing login (`403 EMAIL_NOT_VERIFIED` with prompt to resend, only after password verifies so unverified existence isn't leaked on wrong password).
- [x] Reusing a rotated refresh token revokes the entire `family_id`, clears cookies, and logs `refresh_reuse_detected` in `auth_audit_logs`.
- [x] `AuthGuard` accepts both scoped HttpOnly cookies and Bearer headers without accepting `web` cookies on `admin` routes.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/api lint; if ($?) { pnpm --filter @ruvlora/api typecheck }; if ($?) { pnpm --filter @ruvlora/api test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/api build`
- [x] Manual check: Test `register -> verify-email -> login -> refresh -> reuse-detection -> logout` via Jest Supertest suite.

**Dependencies:** Task A4b

**Files likely touched:**

- `backend/api/src/modules/auth/customer-auth.controller.ts`
- `backend/api/src/modules/auth/customer-auth.service.ts`
- `backend/api/src/modules/auth/auth.guard.ts`
- `backend/api/src/modules/auth/auth.module.ts`
- `backend/api/test/customer-auth.spec.ts`

**Estimated scope:** Medium (5 files)

---

## Task A4d: Implement Password Recovery API (`forgot-password` and `reset-password`)

**Description:** Implement `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /admin/auth/forgot-password`, and `POST /admin/auth/reset-password` with Turnstile verification, enumeration-safe timing-equalized responses, `30m` SHA-256 single-use tokens, strict password policy validation, and mandatory revocation of **all** active `auth_sessions` upon password reset.

**Acceptance criteria:**

- [x] `forgot-password` returns identical `200` message regardless of whether the email exists.
- [x] `reset-password` rejects expired/reused tokens, updates password hash, marks token used atomically, revokes all `auth_sessions` for that user, and logs `password_reset_completed`.
- [x] Unit/integration tests cover unknown emails, expired tokens, token replay, and full session revocation.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/api lint; if ($?) { pnpm --filter @ruvlora/api typecheck }; if ($?) { pnpm --filter @ruvlora/api test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/api build`
- [x] Manual check: Verify `Cache-Control: no-store` on all recovery responses.

**Dependencies:** Task A4b

**Files likely touched:**

- `backend/api/src/modules/auth/password-recovery.controller.ts`
- `backend/api/src/modules/auth/password-recovery.service.ts`
- `backend/api/src/modules/auth/auth.module.ts`
- `backend/api/test/password-recovery.spec.ts`

**Estimated scope:** Medium (4 files)

---

## Task A4e: Implement Admin Auth + TOTP MFA API and Next.js Route Guards

**Description:** Implement `/admin/auth/login` (Turnstile + email/password + `Remember me (7d max)` + role check `owner|manager|staff`), `/admin/auth/mfa/enroll`, `/admin/auth/mfa/verify` (mandatory 6-digit TOTP issuing final MFA-verified `aal2` HttpOnly cookies), `/admin/auth/refresh`, `/admin/auth/logout`, `/admin/auth/me`, and add Next.js Edge middleware (`frontend/web/src/proxy.ts` and `frontend/admin/src/proxy.ts`) protecting private routes (`/account` on web; all non-`/login`/`/forgot-password`/`/reset-password` routes on admin when API URL is configured).

**Acceptance criteria:**

- [x] Admin session without verified MFA (`aal2`) cannot access `/admin/*` API endpoints or protected admin routes.
- [x] Failed MFA attempts (`5` in `15m`) invalidate the pending `mfa_challenge` token and force fresh password login.
- [x] Next.js middleware validates `sanitizeRedirectPath` on `?next=` and leaves Vercel client-demo mode working cleanly if `NEXT_PUBLIC_API_URL` is unset until backend cutover.

**Verification:**

- [x] Tests pass: `pnpm ci:check`
- [x] Build succeeds: `pnpm turbo run build`
- [x] Manual check: Verify `admin` routes reject `web` customer tokens with `401/403`.

**Dependencies:** Task A4c, Task A4d

**Files likely touched:**

- `backend/api/src/modules/auth/admin-auth.controller.ts`
- `backend/api/src/modules/auth/admin-auth.service.ts`
- `backend/api/src/modules/auth/totp.util.ts`
- `frontend/web/src/proxy.ts`
- `frontend/admin/src/proxy.ts`
- `backend/api/test/admin-auth.spec.ts`

**Estimated scope:** Medium (6 files)

---

## Checkpoint A3: After Tasks A4a–A4e (Backend Auth & Security Complete)

- [x] `pnpm ci:check` passes across `@ruvlora/shared`, `@ruvlora/api`, `@ruvlora/web`, and `@ruvlora/admin`
- [x] All backend auth unit & integration tests (lockout, Turnstile, email verification, refresh reuse detection, MFA `aal2`, cookie isolation) pass

---

## Phase 5: Full-Stack Integration & Security E2E Verification

## Task A5a: Wire Storefront Auth UI, `AuthProvider`, and Logout flows to `backend/api`

**Description:** Connect `frontend/web` auth forms (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`), `AuthProvider` (`/auth/me` + silent refresh), Header Account dropdown, and `/account` Sign Out / Sign Out All Devices buttons to `backend/api` with `credentials: 'include'`.

**Acceptance criteria:**

- [x] Registration -> Email verification -> Login (email or phone) -> Remember Me -> Logout works end-to-end against `backend/api`.
- [x] Client-demo fallback remains intact when `NEXT_PUBLIC_API_URL` is unset in Vercel Preview builds.
- [x] Unit tests verify API client calls with `credentials: 'include'` and error mapping.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web build`
- [x] Manual check: Walk through full customer auth flow locally with `backend/api` running.

**Dependencies:** Checkpoint A1, Checkpoint A3

**Files likely touched:**

- `frontend/web/src/lib/auth-client.ts`
- `frontend/web/src/components/providers/auth-provider.tsx`
- `frontend/web/src/components/auth/login-form.tsx`
- `frontend/web/src/components/auth/register-form.tsx`
- `frontend/web/test/auth-client.spec.ts`

**Estimated scope:** Medium (5 files)

---

## Task A5b: Wire Admin Auth/MFA UI and silent 401 refresh to `backend/api`

**Description:** Connect `frontend/admin` `/login`, `/login/mfa`, `/forgot-password`, `/reset-password`, `/account`, and `AdminQueryProvider` (`frontend/admin/src/lib/query-client.tsx`) to `backend/api` with `credentials: 'include'` and automatic single-retry silent `/admin/auth/refresh` on `401`, redirecting to `/login?next=...` on expired sessions.

**Acceptance criteria:**

- [x] Admin login -> TOTP MFA enrollment/verify -> Dashboard -> silent refresh -> Logout works end-to-end.
- [x] Unverified MFA sessions are always routed to `/login/mfa`, never the dashboard.
- [x] `query-client.spec.ts` verifies 401 silent refresh retry and redirect fallback.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin lint; if ($?) { pnpm --filter @ruvlora/admin typecheck }; if ($?) { pnpm --filter @ruvlora/admin test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build`
- [x] Manual check: Verify full admin MFA login & logout locally with `backend/api`.

**Dependencies:** Checkpoint A2, Checkpoint A3

**Files likely touched:**

- `frontend/admin/src/lib/query-client.ts`
- `frontend/admin/src/lib/auth-client.ts`
- `frontend/admin/src/app/login/page.tsx`
- `frontend/admin/src/app/login/mfa/page.tsx`
- `frontend/admin/test/query-client.spec.ts`

**Estimated scope:** Medium (5 files)

---

## Task A5c: Add Security & End-to-End Verification Suite

**Description:** Add comprehensive security tests covering brute-force lockout, Turnstile rejection, refresh token replay family revocation, CSRF origin rejection, open-redirect blocking (`?next=//evil.com`), Remember Me cookie expiration behavior, cross-app cookie isolation, and full-stack Playwright flows (where configured).

**Acceptance criteria:**

- [x] Automated tests prove every OWASP control in `tasks/plan-auth.md` §2 works and fails closed.
- [x] Zero tokens appear in `localStorage`, `sessionStorage`, or non-HttpOnly cookies.
- [x] Full `pnpm ci:check` passes cleanly.

**Verification:**

- [x] Tests pass: `pnpm ci:check`
- [x] Build succeeds: `pnpm turbo run build`
- [x] Manual check: Inspect browser DevTools Application → Cookies & Storage during local full-stack run.

**Dependencies:** Task A5a, Task A5b

**Files likely touched:**

- `backend/api/test/auth-security-e2e.spec.ts`
- `frontend/web/test/auth-e2e-security.spec.tsx`
- `frontend/admin/test/auth-e2e-security.spec.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint A4: After Tasks A5a–A5c (Production Auth Release-Ready)

- [x] `pnpm ci:check` green across all workspaces
- [x] Storefront & Admin login, Remember Me, email verification, TOTP MFA, password reset, and logout verified end-to-end
- [x] Security controls (Turnstile, lockout, token rotation/reuse detection, HttpOnly cookies, open-redirect & CSRF guards) verified

---

## Phase 5b: Post-Login Storefront Experience & Customer Profile Management

## Task A5d: Redirect customers to Storefront (`/`) after login & add Customer Profile Update API (`PATCH /auth/profile`)

**Description:** Change the default post-login destination on `frontend/web` from `/account` to `/` (Storefront homepage, while still honoring safe explicit `?next=` redirects), ensure the Storefront Header clearly reflects the signed-in customer account with quick navigation to `/profile` and Sign Out, add `CustomerProfileUpdateSchema` to `@ruvlora/shared`, and implement authenticated `PATCH /auth/profile` in `backend/api` so customers can safely update their profile information (`fullName`, optional Bangladesh `phone` with duplicate-phone protection, and CSRF origin check + audit log).

**Acceptance criteria:**

- [ ] Signing in on `/login` without a `?next=` param redirects to `/` (Storefront) with the customer's signed-in account active in the header.
- [ ] `packages/shared` exports `CustomerProfileUpdateSchema` validating `fullName` (2–100 chars) and optional Bangladesh phone (`normalizeBdPhone`).
- [ ] `PATCH /auth/profile` requires an authenticated `web` session cookie, enforces CSRF origin validation, updates `customer_profiles` (and linked `customers` record when applicable), rejects phone numbers already owned by another customer (`409`), records an audit log, and returns the updated `CustomerPublicProfile`.
- [ ] Unit tests cover `@ruvlora/shared` schema validation, `PATCH /auth/profile` success/conflict/unauthorized/CSRF cases, and the `/` default login redirect.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/shared test; if ($?) { pnpm --filter @ruvlora/api test }; if ($?) { pnpm --filter @ruvlora/web test }`
- [ ] Build succeeds: `pnpm ci:check`

**Dependencies:** Checkpoint A4

**Files likely touched:**

- `packages/shared/src/schemas/auth.ts`
- `packages/shared/tests/auth.test.ts`
- `backend/api/src/modules/auth/customer-auth.controller.ts`
- `backend/api/src/modules/auth/customer-auth.service.ts`
- `backend/api/test/customer-auth.spec.ts`
- `frontend/web/src/components/auth/login-form.tsx`
- `frontend/web/src/lib/auth-client.ts`

**Estimated scope:** Medium (7 files)

---

## Task A5e: Build Storefront Customer Profile page (`/profile`) & Header Account Menu (Desktop)

**Description:** Build a clean, standard e-commerce `/profile` page in `frontend/web` (protected by `src/proxy.ts` so unauthenticated visitors redirect to `/login?next=/profile`) where signed-in customers can view their verified email, edit and save their Full Name and Bangladesh Phone Number via `PATCH /auth/profile` with inline validation and success/error feedback, navigate to password reset, and sign out (current device or all devices). Update `StorefrontHeader` / `AccountMenu` so signed-in users see their name/account trigger linking directly to `/profile`, and keep `/account` aligned or redirecting cleanly to `/profile`.

**Acceptance criteria:**

- [ ] `/profile` renders a standard e-commerce profile management layout using `DESIGN.md` tokens (`#FDFDFD`, `#F7F6F2`, `#26150E`, `#EEEDE9`) with `noindex` metadata.
- [ ] Form pre-populates from `useStorefrontAuth()`, validates via `CustomerProfileUpdateSchema`, persists changes via `PATCH /auth/profile`, and immediately refreshes header/account state on save.
- [ ] `frontend/web/src/proxy.ts` protects `/profile` identically to `/account` (`307` → `/login?next=/profile` when unauthenticated).
- [ ] Unit tests cover `/profile` rendering, proxy guard protection, and header account link behavior.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [ ] Build succeeds: `pnpm --filter @ruvlora/web build`
- [ ] Manual check: Log in on `/login`, verify redirect to `/` with account visible in header, navigate to `/profile`, update Full Name & Phone, reload page, and confirm persistence.

**Dependencies:** Task A5d

**Files likely touched:**

- `frontend/web/src/app/profile/page.tsx`
- `frontend/web/src/components/auth/profile-form.tsx`
- `frontend/web/src/components/layout/header.tsx`
- `frontend/web/src/proxy.ts`
- `frontend/web/test/auth-profile.spec.tsx`

**Estimated scope:** Medium (5 files)

---

## Task A5e-r: Make Storefront Customer Profile page (`/profile`) responsive (`320px–1440px`)

**Description:** Execute the mandatory responsive conversion pair for `/profile` and header account menu across `320px`, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), and `xl` (`1440px`), ensuring zero horizontal overflow, `≥ 44px` touch targets, and clean single-column stacking on mobile.

**Acceptance criteria:**

- [ ] `/profile` renders cleanly with zero horizontal overflow from `320px` through `1440px`.
- [ ] All form inputs, save CTA, and sign-out controls meet `≥ 44px` mobile touch target requirements.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [ ] Build succeeds: `pnpm --filter @ruvlora/web build`

**Dependencies:** Task A5e

**Files likely touched:**

- `frontend/web/src/app/profile/page.tsx`
- `frontend/web/src/components/auth/profile-form.tsx`
- `frontend/web/test/auth-profile.spec.tsx`

**Estimated scope:** Small (3 files)

---

## Phase 6: Deferred Backlog (Future SMS OTP Upgrade)

## Task A6: Add Bangladesh SMS OTP verification & phone-first login _(Deferred)_

**Description:** Integrate a Bangladesh SMS OTP provider (e.g., Greenweb/SSLWireless per `SPEC-architecture.md` §9) to verify `customer_profiles.phone_verified_at`, enable OTP-verified phone-only registration/login alongside email, and support OTP password recovery via SMS.

**Acceptance criteria:**

- [ ] SMS OTP codes are 6-digit CSPRNG, stored hashed with 5-minute TTL, max 3 attempts, and strict per-phone + per-IP cooldowns.
- [ ] Existing email-verified accounts can link and verify a Bangladesh phone number without duplicate profiles.

**Verification:**

- [ ] Tests pass: `pnpm --filter @ruvlora/api test` (mocked SMS gateway + OTP brute-force tests)
- [ ] Manual check: Verify real SMS delivery on staging before enabling in production.

**Dependencies:** Checkpoint A4

**Files likely touched:**

- `backend/api/src/modules/auth/sms-otp.service.ts`
- `frontend/web/src/components/auth/otp-verify-step.tsx`

**Estimated scope:** Medium (deferred backlog)
