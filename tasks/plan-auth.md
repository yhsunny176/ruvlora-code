# Implementation Plan: Production-Grade Authentication & Account Security

> **Workstream Note:** Storefront/Admin catalog features continue in [tasks/plan.md](./plan.md) & [tasks/todo.md](./todo.md), and Vercel CI/CD lives in [tasks/plan-vercel-cicd.md](./plan-vercel-cicd.md) & [tasks/todo-vercel-cicd.md](./todo-vercel-cicd.md). This authentication workstream is tracked in `tasks/plan-auth.md` and [tasks/todo-auth.md](./todo-auth.md).
> **Source Specs:** [spec/SPEC-architecture.md](../spec/SPEC-architecture.md) §5 & §7, [spec/SPEC-admin-pages.md](../spec/SPEC-admin-pages.md) §3–§4.1 & §4.15, [DESIGN.md](../DESIGN.md).

---

## 1. Overview

Design and build a **production-grade, defense-in-depth authentication system** for both **Ruvlora Customer Storefront** (`frontend/web`) and **Ruvlora Operations Desk** (`frontend/admin`), backed by `@ruvlora/shared` Zod contracts and `backend/api` (NestJS 12 + Fastify + PostgreSQL/Drizzle + Supabase Auth/JWKS). Per owner direction, **UI screens are built first** (Phase 2 Storefront UI → Phase 3 Admin UI) using shared contracts (Phase 1), followed by the database/API security engine (Phase 4) and full-stack security verification (Phase 5).

### Scope Matrix

| Capability                  | Storefront (`frontend/web`)                                                                   | Admin Desk (`frontend/admin`)                                             |
| --------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **Registration**            | **Yes** — Email (required for verification) + optional BD phone (`+8801XXXXXXXXX`) + password | **No** — Invited/created manually by Owner only                           |
| **Email Verification**      | **Mandatory** before first login (24h single-use hashed token)                                | **Mandatory** on invited account                                          |
| **Login Identifier**        | **Single unified input:** Email or Phone Number + Password                                    | **Email + Password only**                                                 |
| **MFA (TOTP)**              | Optional future enhancement                                                                   | **Mandatory 6-digit TOTP** + first-login QR enrollment                    |
| **Remember Me**             | Browser-session cookie (`24h` server TTL) vs Persistent cookie (`30d`)                        | Browser-session cookie (`12h` server TTL) vs Persistent cookie (`7d` max) |
| **Forgot / Reset Password** | **Yes** — Turnstile + enumeration-safe email reset (`30m` TTL)                                | **Yes** — Turnstile + enumeration-safe email reset (`30m` TTL)            |
| **Logout**                  | Single-session logout + "Sign out all devices"                                                | Single-session logout + "Sign out all devices"                            |
| **SMS OTP Verification**    | **Deferred (Phase 6)** — schema & UI slots prepared now, no SMS gateway yet                   | Not applicable                                                            |

---

## 2. Architecture Decisions & Security Design (OWASP ASVS Level 2)

1. **Industry-Standard Identifier UX (Registration vs Login):**
   - **Registration (`frontend/web` `/register`):** Because **email verification is mandatory** and **SMS OTP is deferred**, requiring `Email` + optional `Bangladesh Phone Number` (`+8801XXXXXXXXX`) gives customers one clean account ready for email verification today, faster COD checkout auto-fill, and seamless phone-based login/SMS OTP later without duplicate accounts.
   - **Login (`frontend/web` `/login`):** Uses a **single unified "Email or Phone Number" input field** (`identifier`). Shared Zod validation parses it deterministically as either an RFC email (lowercased/trimmed) or a normalized BD phone (`+8801XXXXXXXXX`), avoiding ambiguous lookup bugs and matching modern e-commerce UX.
   - **Admin Login (`frontend/admin` `/login`):** **Email + Password only** followed by mandatory `/login/mfa` (6-digit TOTP). No public `/register` route exists; visiting `/register` redirects to `/login`.

2. **BFF HttpOnly Cookie Sessions (Zero `localStorage` / `sessionStorage` Tokens):**
   - Access and refresh tokens are **never** stored in `localStorage`, `sessionStorage`, or non-HttpOnly cookies (immune to XSS token exfiltration).
   - Separate cookie namespaces isolate Storefront and Admin sessions completely even on shared parent domains:
     - Storefront: `__Host-ruvlora_web_at` (15m access JWT), `__Host-ruvlora_web_rt` (refresh token) — using `Path=/; HttpOnly; Secure; SameSite=Lax` (falling back to non-`__Host-` prefix only over local HTTP `localhost` dev).
     - Admin: `__Host-ruvlora_admin_at` (15m access JWT), `__Host-ruvlora_admin_rt` (refresh token).
   - **Refresh Token Rotation & Reuse Detection:** Refresh tokens are opaque 256-bit random values stored as **SHA-256 hashes** in `auth_sessions` with `family_id`, `parent_token_hash`, `remember_me`, `expires_at`, and `revoked_at`. Presenting a previously rotated refresh token immediately **revokes the entire `family_id`**, terminates the hijacked session, and writes a high-severity entry to `auth_audit_logs`.

3. **Remember Me Lifecycle:**
   - **Unchecked (default on Admin, optional on Storefront):** Cookies omit `Max-Age`/`Expires` (browser session cookies cleared on browser close) with strict server-side idle/absolute TTL (`12h` Admin, `24h` Storefront).
   - **Checked:** Persistent cookie `Max-Age` set to **`30 days`** for Storefront customers and **`7 days`** (hard security ceiling) for Admin users, paired with sliding refresh rotation and instant server-side revocation via `auth_sessions`.

4. **Anti-Bot, Brute-Force & Credential-Stuffing Defenses:**
   - **Cloudflare Turnstile:** Required on Login, Register, Forgot Password, and Resend Verification. Verified server-side via `AntiFraudService` before password hashing or email dispatch (no production test-token bypass).
   - **Dual-Key Rate Limiting + Progressive Lockout:** Track failed attempts in `auth_attempts` (and Fastify throttler) keyed by **both** `(client_ip, scope)` and `(normalized_identifier, scope)`:
     - Login: `5` failed attempts within `15 minutes` → exponential cooldown (`1m` → `5m` → `15m` lock) + Turnstile challenge enforcement + security audit log.
     - Register / Forgot Password / Resend Verification: max `3` requests / `15 minutes` per IP and per email.
     - Admin TOTP MFA Verify: max `5` wrong 6-digit codes / `15 minutes` → invalidate pending MFA challenge and force fresh password login.
   - **Timing-Equalized, Enumeration-Resistant Responses:**
     - `POST /auth/forgot-password`, `POST /auth/resend-verification`, and failed `login` calls always execute constant-time dummy verification work and return uniform HTTP `200`/`401` messages (`"If an account exists, instructions have been sent"` / `"Invalid credentials"`), never leaking whether an email or phone is registered.

5. **Password Policy, Single-Use Tokens & Session Revocation:**
   - **Password Rules:** Customers `8–128` chars (must include letters + numbers/symbols, checked against common breached passwords list); Admins `12–128` chars (upper + lower + digit + symbol). Passwords never logged or trimmed.
   - **Verification & Reset Tokens:** 256-bit `crypto.randomBytes(32)` tokens transmitted via URL, stored **only as SHA-256 hashes** in `auth_tokens` with `purpose` (`email_verify` `24h` TTL, `password_reset` `30m` TTL), `single_use`, and `used_at`.
   - **Global Revocation on Sensitive Changes:** Completing `reset-password` or `change-password` revokes **all** active `auth_sessions` for that user across every device and writes to `auth_audit_logs`.

6. **CSRF, Open-Redirect & Header Hardening:**
   - Mutating cookie-authenticated endpoints (`/auth/refresh`, `/auth/logout`, `/auth/logout-all`) verify strict `Origin`/`Referer` allowlist + custom header/double-submit CSRF token.
   - `?next=` / `?redirect=` query parameters are validated strictly (must start with single `/` and never `//`, `/\`, or external scheme) to block open-redirect phishing.
   - All auth pages/routes emit `X-Robots-Tag: noindex, nofollow, noarchive` and auth API responses emit `Cache-Control: no-store`.

---

## 3. Architecture & Dependency Diagrams

```mermaid
flowchart TD
    A1["Task A1: Shared Auth Zod Schemas & Phone/Identifier Normalizer"] --> A2a["Task A2a/A2a-r: Web AuthShell & /login UI"]
    A1 --> A2b["Task A2b/A2b-r: Web /register & /verify-email UI"]
    A1 --> A2c["Task A2c/A2c-r: Web /forgot-password, /reset-password & Logout UI"]
    A1 --> A3a["Task A3a: Admin /login & /login/mfa UI"]
    A1 --> A3b["Task A3b: Admin /forgot-password, /reset-password & Logout UI"]

    A2a --> CP1["Checkpoint A1: Storefront Auth UI Complete"]
    A2b --> CP1
    A2c --> CP1

    A3a --> CP2["Checkpoint A2: Admin Auth UI Complete"]
    A3b --> CP2

    A1 --> A4a["Task A4a: Drizzle Auth Schema & Migration"]
    A4a --> A4b["Task A4b: Rate Limiter, SHA-256 Tokens, Safe Redirect & Email Service"]
    A4b --> A4c["Task A4c: Customer Auth API (Register, Verify, Login, Refresh, Logout)"]
    A4b --> A4d["Task A4d: Password Recovery API (Forgot & Reset + Session Revocation)"]
    A4b --> A4e["Task A4e: Admin Auth + TOTP MFA API & Next.js Route Middleware"]

    A4c --> CP3["Checkpoint A3: Backend Auth & Security Controls Complete"]
    A4d --> CP3
    A4e --> CP3

    CP1 --> A5a["Task A5a: Wire Storefront UI & Protected /account"]
    CP3 --> A5a
    CP2 --> A5b["Task A5b: Wire Admin UI & Silent 401 Refresh"]
    CP3 --> A5b

    A5a --> A5c["Task A5c: Full-Stack Security & E2E Tests"]
    A5b --> A5c
    A5c --> CP4["Checkpoint A4: Production Auth Ready"]
    CP4 --> A6["Phase 6 (Deferred): SMS OTP Verification & Phone Login"]
```

### Login, Refresh Rotation & Reuse Detection Flow

```mermaid
sequenceDiagram
    participant U as "Browser (Web / Admin)"
    participant CF as "Cloudflare Turnstile"
    participant API as "NestJS Fastify Auth API"
    participant DB as "PostgreSQL (auth_sessions / auth_attempts)"

    U->>CF: Complete Turnstile widget
    U->>API: POST /auth/login (identifier, password, rememberMe, turnstileToken)
    API->>CF: Verify Turnstile siteverify
    API->>DB: Check IP + identifier lockout (auth_attempts)
    API->>API: Verify credentials (constant-time on miss)
    API->>DB: Insert hashed refresh token + family_id + remember_me
    API-->>U: Set-Cookie HttpOnly Access (15m) + Refresh (Session or 30d/7d)
    U->>API: POST /auth/refresh (HttpOnly cookie + CSRF check)
    API->>DB: Lookup SHA-256(refreshToken)
    alt Token already rotated/used (Replay Attack)
        API->>DB: Revoke entire family_id + log auth_audit_logs
        API-->>U: 401 Unauthorized + Clear Cookies
    else Valid active token
        API->>DB: Mark old token used, issue rotated child token
        API-->>U: Set-Cookie rotated Access + Refresh cookies
    end
```

---

## 4. Database Schema Additions (`backend/api/src/database/schema/auth.ts`)

1. **`customer_profiles`:** `id` (`uuid PK`), `auth_user_id` (`uuid unique not null` linking Supabase `auth.users`), `email` (`varchar(255) unique not null`), `phone` (`varchar(20) unique nullable`, E.164 `+8801XXXXXXXXX`), `full_name` (`varchar(150) not null`), `email_verified_at` (`timestamptz nullable`), `phone_verified_at` (`timestamptz nullable` — reserved for Phase 6 SMS OTP), `is_locked` (`boolean default false`), `locked_until` (`timestamptz nullable`), `created_at`, `updated_at`.
2. **`auth_sessions`:** `id` (`uuid PK`), `user_id` (`uuid not null`), `app_scope` (`'web' | 'admin'`), `family_id` (`uuid not null`), `token_hash` (`varchar(64) unique not null`), `remember_me` (`boolean default false not null`), `ip_address` (`varchar(45)`), `user_agent` (`text`), `expires_at` (`timestamptz not null`), `rotated_at` (`timestamptz nullable`), `revoked_at` (`timestamptz nullable`), `created_at`.
3. **`auth_tokens`:** `id` (`uuid PK`), `user_id` (`uuid not null`), `app_scope` (`'web' | 'admin'`), `purpose` (`'email_verify' | 'password_reset' | 'mfa_challenge'`), `token_hash` (`varchar(64) unique not null`), `expires_at` (`timestamptz not null`), `used_at` (`timestamptz nullable`), `created_at`.
4. **`auth_attempts`:** `id` (`uuid PK`), `scope` (`'web_login' | 'admin_login' | 'admin_mfa' | 'forgot_password' | 'register'`), `identifier_hash` (`varchar(64)`), `ip_address` (`varchar(45) not null`), `failed_count` (`int default 0`), `locked_until` (`timestamptz nullable`), `window_started_at` (`timestamptz not null`), `updated_at`.
5. **`auth_audit_logs`:** `id` (`uuid PK`), `user_id` (`uuid nullable`), `app_scope` (`'web' | 'admin'`), `event_type` (`login_success`, `login_failed`, `lockout_triggered`, `mfa_verified`, `mfa_failed`, `email_verified`, `password_reset_requested`, `password_reset_completed`, `refresh_reuse_detected`, `logout`, `logout_all`), `ip_address` (`varchar(45)`), `user_agent` (`text`), `metadata_json` (`jsonb`), `created_at`.

---

## 5. UI Route & Design Plan (Built First)

### 5.1 Storefront (`frontend/web` — Quiet-Luxury Editorial Aesthetic, `DESIGN.md`)

- Shared **`AuthShell`** component: `bg-[var(--color-surface-background)]` (`#FDFDFD`), elevated `#FFFFFF` card with `1px solid #EEEDE9` architectural hairline border, `4px` input radii (`--color-border-input` `#A1A09C`, focus `#26150E`), `Instrument Serif` display heading, `Plus Jakarta Sans` UI labels, `#26150E` primary CTA (`min-h-11`, `duration-[250ms] ease-[var(--ease-editorial)]`), and subtle GSAP mount entrance (`y: 14 -> 0`, `opacity: 0 -> 1`, `once: true`, `prefers-reduced-motion` safe — never blocking inputs).
- Routes:
  - `/login` — Single **"Email or Phone Number"** input + Password (show/hide toggle) + **Remember me for 30 days** checkbox + **"Forgot password?"** link + Turnstile widget slot + link to `/register`.
  - `/register` — Full Name + **Email** (required; badge noting `"Email verification required"`) + **Phone Number (Optional)** (`+880 1XXX-XXXXXX` helper noting `"Used for COD order updates & upcoming SMS OTP"`) + Password with live strength meter + Confirm Password + Remember me/terms notice + Turnstile slot.
  - `/verify-email` — Handles `?token=` verification confirmation state, expired/invalid token recovery, and `"Check your inbox"` state after signup with rate-limited **Resend verification email** button.
  - `/forgot-password` — Email input + Turnstile slot + generic confirmation state.
  - `/reset-password` — Reads `?token=` + New Password with strength meter + Confirm Password + auto-redirect prompt to `/login`.
  - `/account` & Header Account Menu — Authenticated profile summary, verification status (`Email Verified` / `Phone OTP Coming Soon`), active session logout + `"Sign out of all devices"`, and guest fallback link to `/login`.

### 5.2 Admin Operations Desk (`frontend/admin` — Apothecary Formulation Dossier Tokens)

- Uses `--color-surface-canvas` (`#F8F5F0`), `--color-surface-linen` (`#F1ECE2`), `--color-surface-paper` (`#FCFBF8`), `--color-ink-espresso` (`#26150E`), `--color-accent-amber` (`#9A5B13`), `--color-border-strong` (`#C6B9A3`), and `JetBrains Mono` security badges. **Zero signup links.**
- Routes:
  - `/login` — **Email** + **Password** + **Remember this device (7 days)** checkbox + **"Forgot password?"** link + Turnstile slot + note `"Authorized Ruvlora personnel only. Accounts are provisioned by Owner."`
  - `/login/mfa` — 6-digit auto-advancing TOTP input (paste support) + first-login TOTP **QR enrollment** view (QR + copyable secret + verify code).
  - `/forgot-password` & `/reset-password` — Admin password recovery matching Apothecary ledger styling.
  - Sidebar & `/account` Logout action — Immediate cookie clear + redirect to `/login`.

---

## 6. Task List Summary (See [tasks/todo-auth.md](./todo-auth.md) for Details)

- **Phase 1 (Shared Contracts):** `Task A1` — Shared Auth Zod schemas, BD phone/identifier normalizer, password strength rules, safe redirect helper.
- **Phase 2 (Storefront Auth UI — Desktop + Responsive `-r` pairs):**
  - `Task A2a` & `Task A2a-r` — Storefront `AuthShell` & `/login`
  - `Task A2b` & `Task A2b-r` — Storefront `/register` & `/verify-email`
  - `Task A2c` & `Task A2c-r` — Storefront `/forgot-password`, `/reset-password`, & Header Account/Logout trigger
  - **Checkpoint A1:** Storefront Auth UI lint/typecheck/tests/build + `320px–1440px` verification
- **Phase 3 (Admin Auth UI):**
  - `Task A3a` — Admin `/login` & `/login/mfa` (including first-login TOTP QR enrollment)
  - `Task A3b` — Admin `/forgot-password`, `/reset-password`, & Sidebar/Account Logout trigger
  - **Checkpoint A2:** Admin Auth UI lint/typecheck/tests/build + mobile/desktop verification
- **Phase 4 (Backend Auth & Security Engine):**
  - `Task A4a` — Drizzle auth tables & migration
  - `Task A4b` — Dual-key rate limiter/lockout, SHA-256 token service, safe redirect & transactional email service
  - `Task A4c` — Customer Auth API (`register`, `verify-email`, `resend-verification`, `login`, `refresh`, `logout`, `logout-all`, `me`)
  - `Task A4d` — Password recovery API (`forgot-password`, `reset-password` + session revocation)
  - `Task A4e` — Admin Auth + TOTP MFA API & Next.js route-protection middleware
  - **Checkpoint A3:** Backend auth unit & integration security tests pass
- **Phase 5 (Full-Stack Integration & Security E2E):**
  - `Task A5a` — Wire `frontend/web` auth flows & `/account`
  - `Task A5b` — Wire `frontend/admin` auth/MFA flows & silent 401 refresh
  - `Task A5c` — Full-stack security & E2E tests (lockout, token reuse, CSRF, open-redirect, Remember Me)
  - **Checkpoint A4:** Production Auth verified & release-ready
- **Phase 6 (Deferred):** `Task A6` — SMS OTP verification & phone-first login (Bangladesh SMS gateway)

---

## 7. Risks and Mitigations

| Risk                                                        | Impact | Mitigation                                                                                                                                  |
| ----------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Account enumeration via Login, Forgot Password, or Register | Medium | Constant-time response equalization, identical user-facing copy, and Turnstile + dual-key throttling                                        |
| XSS stealing auth tokens from browser storage               | High   | Strictly HttpOnly, `Secure`, `SameSite=Lax` cookies (`__Host-` prefix in prod); zero tokens in `localStorage`                               |
| Stolen refresh token replay after user logs out or rotates  | High   | SHA-256 hashed rotating refresh tokens with `family_id` reuse detection revoking the entire session family                                  |
| Brute-force & credential stuffing on Storefront or Admin    | High   | Cloudflare Turnstile + IP & identifier dual-key progressive lockout + Admin mandatory TOTP MFA + 12-char Admin password policy              |
| Open-redirect phishing via `?next=https://evil.com`         | Medium | Shared `sanitizeRedirectPath()` rejecting protocol-relative (`//`), backslash, and external URLs                                            |
| Storefront–Admin cookie cross-contamination                 | High   | Distinct cookie names (`__Host-ruvlora_web_*` vs `__Host-ruvlora_admin_*`) and strict `app_scope` verification inside JWT & `auth_sessions` |
| Missing live backend during Vercel client-demo phase        | Medium | UI Phases 2–3 work cleanly in standalone client-demo state (validated forms + safe demo feedback) until Phase 4/5 wires `backend/api`       |

---

## 8. Resolved Owner Decisions

1. **Auth UI Design Permission (`ruvlora-workflow` §3):** Approved autonomous quiet-luxury editorial design (`DESIGN.md` tokens for `frontend/web` and Apothecary tokens for `frontend/admin`). Phases 1–3 complete.
2. **Pre-VPS Live Production Test Hosting (`ruvlora-api` on Vercel + Same-Origin `/api/v1` Proxy):** Deploy `backend/api` as a 3rd Vercel project (`ruvlora-api`) backed by Supabase PostgreSQL during the live Vercel production test (keeping `src/main.ts` + Docker/Dokploy intact for seamless VPS migration later). Both Next.js apps proxy `/api/v1/:path*` to `API_PROXY_TARGET` so `__Host-ruvlora_*` `SameSite=Lax` HttpOnly cookies work as first-party cookies on `*.vercel.app` today and custom domains later with zero code changes.
3. **Transactional Email Provider (`Task A4b`–`A4d`):** Support **both Brevo** (`BREVO_API_KEY` — sends to any recipient before buying a custom domain) **and Resend** (`RESEND_API_KEY` — ready when custom domain DNS is connected).
