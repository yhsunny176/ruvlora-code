# Security Audit + Threat Model (PR-03)

Read-only OWASP sweep of api/web/admin, 2026-12-15. Findings are rows F-13..F-20 in `findings.md`; this file is the model behind them.

## Assets

| Asset                                                                                                                                 | Where                                               | Why it matters                                   |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------ |
| Customer PII (name, phone, email, address, order history)                                                                             | Postgres `customers`, `customer_profiles`, `orders` | Breach = reputational damage, targeted COD fraud |
| Admin accounts (scrypt hashes, TOTP secrets, sessions)                                                                                | `admin_users`, auth tables                          | Admin takeover = every order, price and customer |
| Stock and prices                                                                                                                      | `product_variants`, orders flow                     | Oversell, price tampering                        |
| Secrets (`AUTH_JWT_SECRET`, `AUTH_TOTP_ENCRYPTION_KEY`, `REVALIDATE_SECRET`, R2, Brevo/Resend, Meta CAPI token, SmartPOS key, DB URL) | Container env                                       | Any one leaks a whole subsystem                  |
| Brand and ad spend                                                                                                                    | Meta Pixel/CAPI events                              | Fake events skew ad optimisation                 |

## Actors

- **Anonymous shopper / bot**: storefront, checkout, coupon preview, review submit, Meta relay.
- **Signed-in customer**: `/account/*`; may try other customers' data (IDOR).
- **Admin staff / manager / owner**: permission keys (`@Can`, ADR-006); a curious or fired staff member is an insider threat.
- **Holder of the public Supabase anon key**: anyone who reads the admin bundle or guesses it; talks to Supabase REST directly, bypassing the API.
- **Third parties we call**: Cloudflare Turnstile, Brevo/Resend, Meta Graph, SmartPOS, R2.

## Trust boundaries

```
Browser ──HTTPS──> Cloudflare (WAF, proxy, cf-connecting-ip) ──> Traefik (Dokploy) ──> web :3000 / admin :3001
                                                                                  └─> api :4000 (also via /api/v1 proxy)
api ──TLS──> Supabase Postgres (direct role, bypasses RLS)     Supabase REST (anon key) ──> same Postgres (RLS applies)
api ──HTTPS──> R2, Brevo/Resend, Turnstile, Meta Graph, SmartPOS (fixed hosts)
web ──HTTPS──> Meta Graph (CAPI relay), api
```

1. **Internet → Cloudflare → Traefik → apps.** Only Traefik reaches the containers (no host ports, F-04). Client IP comes from `cf-connecting-ip` only when `TRUST_CF_CONNECTING_IP` is set (PR-04). Origin must still be firewalled to Cloudflare ranges (PR-29).
2. **Browser → API.** Every body/query parsed by Zod (`ZodValidationPipe`); auth by `__Host-` HttpOnly SameSite=Lax cookies or Bearer; JWT HS256 with pinned issuer + audience per app scope; admin requires aal2 (TOTP) unless the owner turned it off for that admin.
3. **Supabase REST (anon key) → Postgres.** Protected only by RLS (on, zero policies = deny). **Not in migrations** (F-14).
4. **API → third parties.** Fixed hosts only; no user-controlled URLs (no SSRF surface).
5. **API → web `/api/revalidate`.** Shared secret, timing-safe compare, tag allowlist.

## STRIDE summary

| Threat                 | Main exposure                                   | Control today                                                                                                                      | Gap                                                         |
| ---------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Spoofing               | Admin login, customer login, forged client IP   | scrypt, Turnstile on every auth form, progressive lockout, TOTP (5 tries then new login), PR-04 trusted IP                         | F-15 phone not verified (accepted)                          |
| Tampering              | Prices, stock, order status                     | DB prices only, `SELECT … FOR UPDATE`, duplicate lines rejected, status history                                                    | F-16 fixed (20-line cap, duplicate lines rejected)          |
| Repudiation            | Admin actions                                   | `order_status_history`, auth security events                                                                                       | Admin edits outside orders not fully audited (not in scope) |
| Information disclosure | 500 bodies, Supabase REST, guest-order matching | Generic auth errors, admin-only fields stripped                                                                                    | **F-13**, **F-14**, F-15                                    |
| Denial of service      | Checkout, uploads, SSR fetch                    | Throttles (3/15 min orders, 100/min global), 413 on upload, sharp pixel cap + encode limiter                                       | In-memory throttler (fine for 1 container)                  |
| Elevation of privilege | Staff → owner actions, customer → admin         | `RolesGuard` + `PermissionsGuard` on every admin controller (class-level), audience-scoped tokens, permissions re-read per request | F-18 15-min token after deactivation; UI gaps F-10          |

## Checked and fine

- **RBAC:** every `admin/*` controller has class-level `@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)` + `@Roles`; routes without `@Can` are owner-only (`admin-users`, `permissions`, fraud settings) or inherit a class `@Can`. Public routes are read-only catalog/content, auth forms, checkout, coupon preview, review submit (5/h).
- **IDOR:** addresses load the caller's rows under lock and check the id; orders filter by `ownedBy(profileId)`; `/checkout/track` needs a per-order token.
- **XSS:** no `dangerouslySetInnerHTML`/`innerHTML`; Tiptap JSON rendered as React elements; link hrefs allowlisted (`/`, `https://`, `mailto:`, `tel:`); notes render as text (tested).
- **Uploads:** admin-only, size cap (413), MIME allowlist, re-encoded by sharp with a pixel cap; R2 keys from a folder enum + random id.
- **SSRF:** all server fetches go to fixed hosts or env URLs.
- **CSRF:** SameSite=Lax cookies; JSON bodies need a CORS preflight that only allowed origins pass.
- **Secrets:** none in frontends (Supabase anon key is public by design); Gitleaks + `pnpm audit --audit-level=high` in CI; dev mailer logs links only outside production.
- **Logs:** no passwords/tokens logged; IDs and order numbers only (bootstrap owner email once).

## Secrets: checks and production rotation (PR-10)

Checked 2026-12-16: Gitleaks 8.30.1 over all refs (616 commits) finds nothing; the four `.env.example` files list every var the code reads; web/admin client bundles (`.next/static`) hold no secret names or local secret values (the web server bundle reads `META_CAPI_ACCESS_TOKEN` by name, which is expected). `.dockerignore` keeps every `.env` out of images.

Production gets **new values for every secret below**, never the dev ones. Generate random values with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Set them only in Dokploy/compose runtime env.

| Secret                                                           | Where                  | Generate / source                                                       | What rotating breaks                                                                                                                              |
| ---------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUTH_JWT_SECRET`                                                | api                    | random 64 hex                                                           | every customer and admin is logged out                                                                                                            |
| `AUTH_TOTP_ENCRYPTION_KEY`                                       | api                    | random 64 hex, **set it in prod**                                       | admin 2FA secrets can no longer be decrypted: admins re-enroll. Unset, it falls back to `AUTH_JWT_SECRET`, so a JWT rotation would also break 2FA |
| `REVALIDATE_SECRET`                                              | api + web (same value) | random 64 hex                                                           | nothing if both change together; else cache revalidation 401s                                                                                     |
| `INTERNAL_API_KEY`                                               | api + web (same value) | random 64 hex                                                           | nothing if both change together; else web server fetches hit the per-IP rate limit                                                                |
| `DATABASE_URL`, `MIGRATION_DATABASE_URL`                         | api                    | new prod Supabase project (PR-34)                                       | reset the DB password in Supabase, then update both                                                                                               |
| `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY` | api                    | new R2 API token scoped to the prod bucket only (PR-34)                 | uploads fail until updated; revoke the old token after                                                                                            |
| `CLOUDFLARE_TURNSTILE_SECRET_KEY`                                | api                    | Turnstile widget for the prod domain (site key goes to web/admin build) | forms fail Turnstile until both keys match the widget                                                                                             |
| `BREVO_API_KEY` / `RESEND_API_KEY`                               | api                    | new key in the provider dashboard                                       | auth emails stop until updated                                                                                                                    |
| `META_CAPI_ACCESS_TOKEN`                                         | api + web              | Events Manager, Production dataset                                      | CAPI events drop until updated (Pixel unaffected)                                                                                                 |
| `FRAUD_CHECK_SMARTPOS_API_KEY`                                   | api                    | SmartPOS dashboard                                                      | fraud check turns off (orders still work)                                                                                                         |
| `GLITCHTIP_SECRET_KEY`, `GLITCHTIP_DB_PASSWORD`                  | glitchtip              | random 64 hex each                                                      | secret key: GlitchTip sessions log out; DB password: set it in Postgres first                                                                     |
| `GLITCHTIP_AUTH_TOKEN`                                           | web/admin build        | GlitchTip auth token (`project:releases`, `org:read`)                   | source map upload is skipped until updated                                                                                                        |
| `ADMIN_BOOTSTRAP_PASSWORD`                                       | api                    | strong password, used once                                              | only the first owner login; change the password in admin afterwards and remove the var                                                            |

`SUPABASE_SERVICE_ROLE_KEY` is listed in the root `.env.example` but no code reads it: leave it unset in production.
