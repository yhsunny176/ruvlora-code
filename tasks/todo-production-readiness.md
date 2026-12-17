# Todo: Production Readiness (VPS + Domain)

Plan, verdict, universal skill rules and open questions: `tasks/plan-production-readiness.md`. **Read its "Universal rules" table first. Those skills apply to every task below on top of the task's own list.**
Findings ledger written by the audit tasks: `docs/production-readiness/findings.md`.
Standard gate per touched package: `pnpm --filter <pkg> typecheck && pnpm --filter <pkg> lint && pnpm --filter <pkg> test` (api: Jest; web/admin/shared: `pnpm exec vitest run`). Full gate: `pnpm ci:check`.

---

## Phase 0: Baseline

### PR-01: Baseline gate run + repo audit ledger

**Skills:** `/agent-skills:using-agent-skills`, `/ponytail:ponytail-audit`, `/agent-skills:debugging-and-error-recovery` (for any red gate)
**Description:** Run every gate and record the numbers. Then run a whole-repo audit and seed the findings ledger. Change no code.

- [x] `pnpm ci:check`, `pnpm --filter web exec playwright test`, `pnpm audit --prod` results recorded in `docs/production-readiness/baseline.md` (counts, durations, failures verbatim)
- [x] `docs/production-readiness/findings.md` created with the ponytail-audit findings (id, severity, file:line, proposed task)
- [x] Lighthouse (mobile) of `/`, a PDP, `/checkout` on a prod build recorded as the perf baseline (DevTools traces; Perf score still to get from the Lighthouse CLI)
      **Verify:** files exist; numbers reproducible by rerunning the commands. **Deps:** none. **Scope:** S (docs only)

### PR-02: Quality contract

**Skills:** `/agent-skills:constraint-driven-development`, `/agent-skills:interview-me`
**Description:** Agree on measurable launch thresholds with the owner and write them to `CONSTRAINTS.md`.

- [x] Thresholds for: Lighthouse Perf/A11y, LCP/CLS/INP, first-load JS, API p95 latency, error rate, container memory ceilings, 0 Critical/High vulns, test pass rate 100%
- [x] Owner chose Core Web Vitals "good" over the R6 defaults (LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms, Perf ≥ 90); first-load JS held by a ratchet (2026-12-15)
      **Verify:** owner approves `CONSTRAINTS.md` (approved 2026-12-15). **Deps:** PR-01. **Scope:** XS

### Checkpoint 0

- [ ] Baseline + contract committed (done); owner answered the plan's open questions 1–3 (VPS provider/size still open)

---

## Phase 1: Security

### PR-03: Security audit + threat model (read-only)

**Skills:** `/agent-skills:security-and-hardening`, agent `agent-skills:security-auditor`, `/security-review`, `/agent-skills:doubt-driven-development`
**Description:** OWASP Top 10 sweep of api/web/admin: auth (JWT, TOTP, lockout, password reset), RBAC on every admin route (`RolesGuard`, `CAN_KEY`), Zod on every boundary, IDOR on `/account/orders` (guest-order matching), checkout abuse (Turnstile, throttles, blocklist), file upload (R2 type/size), raw HTML rendering, SSRF in fraud-check/Meta calls, PII in logs.

- [x] Every finding in the ledger with severity and a fix task (F-13..F-20, 2026-12-15)
- [x] Threat model section in `docs/production-readiness/security.md` (assets, actors, trust boundaries incl. Traefik/Cloudflare)
      **Verify:** ledger reviewed by the owner. **Deps:** PR-01. **Scope:** S (docs only)

### PR-04: Trusted client IP behind a reverse proxy

**Skills:** `/agent-skills:security-and-hardening`, `/agent-skills:test-driven-development`, `/agent-skills:source-driven-development` (Fastify `trustProxy`, Traefik forwarded headers, Cloudflare IP ranges)
**Description:** `clientIp()` trusts the first XFF hop. Off Vercel, a client can forge it. Configure the trusted hops explicitly and keep Vercel working.

- [x] A forged `X-Forwarded-For` / `cf-connecting-ip` from an untrusted peer does not change the IP used by throttler, lockouts, blocklist, Meta CAPI
- [x] Behaviour selected by env (done as `TRUST_CF_CONNECTING_IP`: Cloudflare is the only proxy that sets the client IP), documented in `.env.example`; Vercel behaviour unchanged
- [x] Unit tests for: direct, 1 proxy, Cloudflare + proxy, forged header (`client-ip.spec.ts`; commits 128e8c2, 21c5e34)
      **Files:** `backend/api/src/common/client-ip.ts`, `src/app.setup.ts`, `src/modules/throttler/throttler-behind-proxy.guard.ts`, tests, `.env.example`. **Deps:** PR-03 (Cloudflare proxy on: trust `cf-connecting-ip` only from Cloudflare ranges). **Scope:** M

### PR-05: Dependency vulnerabilities

**Skills:** `/agent-skills:security-and-hardening`, `/agent-skills:deprecation-and-migration` (if a major bump is required)

- [x] `pnpm audit` shows 0 Critical/High/Moderate in prod deps (dev-only items justified in the ledger)
- [x] Fix via version bump or `pnpm.overrides`; no new packages without asking (uuid ^11.1.1, `archiver-utils>glob` ^14.0.6; exceljs 4.4.0 is latest)
      **Verify:** full `pnpm ci:check` green after the bump. **Deps:** PR-01. **Scope:** XS–S

### PR-06: Admin page gates

**Skills:** `/agent-skills:security-and-hardening`, `/agent-skills:test-driven-development`, `/agent-skills:frontend-ui-engineering`, `/agent-skills:browser-testing-with-devtools`
**Description:** HANDOFF leftovers: `/products/:id/*`, `/sales/reports` and the dashboard (`dashboard.view`) have no page gate; the "/orders/new" link shows without `orders.create`.

- [x] Forbidden route renders the existing 403 page for a key without the permission (`/products/:id/*` -> `products.view`; `/` and `/sales/reports` were already gated by their nav items, now under test)
- [x] Link hidden without `orders.create` (dashboard "No orders yet" strip)
- [x] Vitest for each gate (mock `useCan` per HANDOFF notes)
- [x] Live check with a staff key (owner checked 2026-12-16)
      **Deps:** PR-03. **Scope:** M

### PR-07: View-only keys: hide edit actions

**Skills:** same as PR-06, and `/agent-skills:code-simplification` (reuse one gating pattern)

- [x] Media, customers, coupons edit/delete buttons hidden for view-only permission keys (API already 403s). Media + converter now use `media.edit` (were role-based); the role-based `isReadOnly` is gone from `useAdminSession`
- [x] Tests
- [x] Live check with a view-only role (owner checked 2026-12-16)
      **Deps:** PR-06. **Scope:** S–M

### PR-08: `products.publish` permission (owner + manager only)

**Skills:** `/agent-skills:test-driven-development`, `/agent-skills:security-and-hardening`, `/agent-skills:api-and-interface-design`, `/agent-skills:doubt-driven-development`, `/agent-skills:browser-testing-with-devtools`
**Description:** Owner rule (2026-12-15): staff can never publish a product. Today publishing is part of `products.edit` (`packages/shared/src/schemas/permissions.ts`), which the owner can grant to staff. Add a `products.publish` key (`defaultRoles: M`) that can never be granted to staff. Staff can still create and edit drafts.

- [x] Every path that sets a product live checks `products.publish`: single publish/toggle, bulk publish from the list, CSV import with an active status, and editing an already-live product's status
- [x] The staff permission editor cannot grant `products.publish`; the API rejects it even if it's sent
- [x] Admin UI hides the publish controls without the key; API 403 tests per path; live check with a staff key that has `products.edit` (done 2026-12-16 with the E2E manager + a temp person deny; no real staff account used)
      **Files:** `packages/shared/src/schemas/permissions.ts`, `backend/api/src/modules/catalog/products-admin.controller.ts` + service, admin publish controls, tests (split if > 5). **Deps:** PR-03. **Scope:** M

### PR-09: Headers, CSP, CORS, cookies for the real domain

**Skills:** `/agent-skills:security-and-hardening`, `/agent-skills:source-driven-development`, `/agent-skills:browser-testing-with-devtools`, `meta-pixel-capi` (CSP must still allow Pixel)

- [x] CSP in both apps (web: `next.config`, admin: per-request in `proxy.ts`): no `unsafe-eval` in prod, Pixel/Turnstile/R2 allowed. Admin `/login` prod build: only Zod's and Turnstile's caught `eval` feature probes report (harmless, nothing breaks)
- [x] HSTS, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, `Permissions-Policy` present (securityheaders.com grade check: after PR-30 domain is live)
- [x] CORS: production allows only the live origins; `CORS_PREVIEW_ORIGINS` empty in prod (`docker-compose.prod.yml` never passes it)
- [x] Auth cookies `Secure`, `HttpOnly`, correct `SameSite` and domain for `admin.` / `api.` subdomains (already `__Host-`, `SameSite=Lax`, no Domain, set via each app's same-origin `/api/v1` proxy)
- [x] F-17: owner chose nonces on **admin only** (storefront keeps `'unsafe-inline'` so pages stay cached); `upgrade-insecure-requests` when `NEXT_PUBLIC_SITE_URL` is https (VPS) or on Vercel
      **Deps:** PR-03, domain from PR-30. **Scope:** M

### PR-10: Secrets and env parity

**Skills:** `/agent-skills:security-and-hardening`, `/agent-skills:shipping-and-launch`. Follow memory rule: exact var names only, never print values.

- [x] Gitleaks over the full git history: clean
- [x] `.env.example` (root + api) lists every var the code reads (grep `process.env` / config) with dummy values
- [x] Built web/admin bundles contain no `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_JWT_SECRET`, `META_CAPI_ACCESS_TOKEN` (grep `.next/`)
- [x] Rotation list for production secrets (new JWT secret, revalidate secret, R2 keys) in `docs/production-readiness/security.md`
      **Deps:** PR-03. **Scope:** S

### Checkpoint 1

- [x] Ledger: 0 open Critical/High; `pnpm ci:check` green; owner review (owner signed off 2026-12-16)

---

## Phase 2: Bugs and errors

### PR-11: Critical-path test gaps

**Skills:** agent `agent-skills:test-engineer`, `/agent-skills:test-driven-development`
**Description:** Coverage report on checkout, stock reservation, order state machine + `order_status_history`, coupons, delivery fees, auth lockout/reset, guest-order ownership. Write the missing tests (bugs found → TDD fix).

- [x] Coverage report saved; every branch of the listed modules has a test, silent branches included (memory: cover user-facing edge cases) — done 2026-12-16, see `docs/production-readiness/coverage-pr11.md`
      **Scope:** M per module (split by module if > 5 files)

### PR-12: Oversell / concurrency proof

**Skills:** `/agent-skills:test-driven-development`, `/agent-skills:doubt-driven-development`, `/agent-skills:debugging-and-error-recovery`

- [x] Integration test on the dev DB (`pnpm test:db` in backend/api): N parallel orders for stock = 1 → exactly 1 succeeds; stock never negative; cancel/restock symmetric
- [x] Coupon usage limit under parallel redemption holds
- [x] F-16: checkout `items` `.max(20)`; duplicate variant lines get a clear message
      **Deps:** PR-11. **Scope:** S

### PR-13: E2E on a production build

**Skills:** `/agent-skills:browser-testing-with-devtools`, `/agent-skills:test-driven-development` (for bugs found), `/agent-skills:frontend-ui-engineering`

- [x] `next build && next start` for web + admin; Playwright journeys: browse → cart → COD checkout → order success → admin processes order → customer sees status (`e2e/prod-journey.spec.ts`, all 11 E2E green on prod builds 2026-12-16)
- [x] Zero console errors/warnings and zero failed network requests on every visited page (fixed: guest `/auth/me`+`/auth/refresh` 401s via new `GET /auth/session`; obsolete `interest-cohort` Permissions-Policy warning); 404 renders with status 404. **Open:** 500 page not exercised in E2E; no offline page exists (owner: want one?)
- [x] Responsive pass at 320/640/768/1024/1280/1440 (no horizontal overflow on home/shop/PDP/cart/login/register; visual review still the owner's)
      **Deps:** Checkpoint 1. **Scope:** M

### PR-14: Error handling + observability

**Skills:** `/agent-skills:observability-and-instrumentation`, `/agent-skills:debugging-and-error-recovery`, `/agent-skills:source-driven-development`

- [x] `GlobalHttpExceptionFilter`: no stack traces or SQL in prod responses; every 5xx logged once with request id
- [x] Structured JSON logs (Fastify/pino already in Nest-Fastify) with no PII or tokens
- [x] `/health` checks DB reachability (liveness vs readiness) for Docker healthchecks
- [x] Error tracking in api, web and admin: **self-hosted GlitchTip** (owner 2026-12-16, replaced Sentry cloud), PII scrubbing on, source maps uploaded in the image build and not served publicly, DSN in `.env.example`
  - [x] api: `@sentry/node` 11 (GlitchTip's client), off without `GLITCHTIP_DSN`; 5xx with `requestId` tag; no headers/cookies/bodies/query/SQL params/local vars
  - [x] web + admin: `@sentry/nextjs` 11, off without `NEXT_PUBLIC_GLITCHTIP_DSN`; browser + server + error boundaries; shared `scrubErrorEvent`; no BrowserSession (GlitchTip has no sessions); DSN origin in both CSPs
  - [x] source maps to GlitchTip (BuildKit secret `glitchtip_auth_token`), client maps deleted; `glitchtip` + `glitchtip-postgres` in compose; checked end to end on local GlitchTip 7.0.1
  - [ ] owner (with the VPS): first-time GlitchTip setup, deploy guide §3
- [x] F-13: production 500 bodies say "Internal server error" for non-HTTP errors; detail only in logs; test both branches
      **Scope:** M

### PR-15: Accessibility pass

**Skills:** `/agent-skills:accessibility-engineering`, agent `agent-skills:accessibility-auditor`, `/agent-skills:browser-testing-with-devtools`

- [x] axe: no serious/critical violations on storefront key pages + admin login/orders/products (2026-12-16; only E1 gold left)
- [x] Lighthouse A11y ≥ 95 (closes `tasks/todo.md` line 163 item); keyboard-only checkout works (`e2e/keyboard-checkout.spec.ts`)
      **Scope:** M

### Checkpoint 2

- [x] All suites + E2E green on prod build (2026-12-16: `pnpm ci:check` 16/16 tasks; API 1246, admin 580, web 398, shared 229; `test:db` 3/3; Playwright 11 passed, 2 skipped `pdp-variants`); re-run after B1-B8 on 2026-12-17: `ci:check` 16/16, API 1256, admin 598, web 414, shared 241, `test:db` 3/3, Playwright 13 passed, 2 skipped `pdp-variants`
- [ ] Owner spot-check

---

## Phase 3: Code review and code smells

### PR-16: Whole-repo review (read-only)

**Skills:** `/agent-skills:code-review-and-quality`, agent `agent-skills:code-reviewer`, `/ponytail:ponytail-debt` (shortcut ledger), `/code-review high`

- [x] Per package (api modules, web, admin, shared): correctness, readability, architecture, duplication, dead code (`tsc --noUnusedLocals --noUnusedParameters` dry run), oversized files/functions (2026-12-16)
- [x] Findings appended to the ledger, grouped into fix slices of ≤ 5 files (F-21..F-41 bugs → slices B1-B8; Q-01..Q-14 smells → S1-S11 for PR-17)
      **Scope:** S (docs only)

### PR-17: Smell fixes (one slice per commit)

**Skills:** `/agent-skills:code-simplification`, `/simplify`, `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development` (tests must stay green and unchanged in meaning)

- [ ] Every Important ledger item fixed or justified; no behaviour change (same tests pass, no test weakened)
- [ ] F-19: Zod for the remaining raw query params (media list, redirects, customer lookup)
      **Scope:** repeated S/M slices

### PR-18: Lint/type zero-warning

**Skills:** `/agent-skills:code-review-and-quality`

- [ ] Fix the known `frontend/admin/test/env.spec.ts` type-only import error; `pnpm lint` 0 errors, 0 warnings across packages
      **Scope:** XS–S

### Checkpoint 3

- [ ] Ledger has no open Important code-quality items

---

## Phase 4: Performance

### PR-19: Storefront Core Web Vitals audit (read-only)

**Skills:** agent `agent-skills:web-performance-auditor`, `/agent-skills:performance-optimization`, `vercel:react-best-practices`, `/agent-skills:browser-testing-with-devtools` (Lighthouse + performance trace)

- [ ] Mobile Lighthouse + trace on `/`, `/shop`, PDP, cart, checkout: LCP element, render-blocking, bundle breakdown (`next build` output), image sizes, GSAP/Lenis cost, waterfalls, caching headers
      **Scope:** S (ledger)

### PR-20: Storefront performance fixes

**Skills:** `/agent-skills:performance-optimization`, `vercel:react-best-practices`, `/agent-skills:frontend-ui-engineering`, GSAP skills in `.agents/skills/gsap-performance`; image policy memory (smallest visually lossless WebP)

- [ ] CONSTRAINTS.md perf thresholds met on each audited page; `prefers-reduced-motion` still honoured
      **Deps:** PR-19. **Scope:** S/M slices

### PR-21: API + DB query performance

**Skills:** `/agent-skills:performance-optimization`, `/agent-skills:test-driven-development`, `/agent-skills:doubt-driven-development` (indexes/migrations; **ask the owner** before a migration)

- [ ] `EXPLAIN ANALYZE` the hot queries (catalog list/detail, best-sellers `soldQuantitySql`, admin orders/products lists, dashboard summary, sales reports); no seq scans on large tables, no N+1
- [ ] API p95 within CONSTRAINTS.md on the dev DB; pool sizing for the VPS documented (owner Q5)
      **Scope:** M

### PR-22: Admin performance

**Skills:** `/agent-skills:performance-optimization`, `/agent-skills:browser-testing-with-devtools`

- [ ] Server-side pagination everywhere; admin first-load JS and Tiptap/charts lazy-loaded; no slow table renders over 100 rows
      **Scope:** S/M

### Checkpoint 4

- [ ] Perf thresholds met; numbers added to `baseline.md` as "after"

---

## Phase 5: Memory

### PR-23: Memory profiling under load (read-only)

**Skills:** `/agent-skills:performance-optimization`, `/agent-skills:debugging-and-error-recovery`, `/agent-skills:browser-testing-with-devtools` (`take_heapsnapshot` for client leaks)

- [ ] 30-minute soak of the API + web prod builds (autocannon, approved dev-only dependency) with heap snapshots at start/mid/end; RSS and heap trend recorded
- [ ] Check: in-memory throttler storage growth, module-level Maps/caches without bounds, event listeners, GSAP/Lenis/ScrollTrigger cleanup on route change, Next image cache disk usage
      **Scope:** S (ledger)

### PR-24: Leak / unbounded-growth fixes + limits

**Skills:** `/agent-skills:performance-optimization`, `/agent-skills:test-driven-development`

- [ ] Each leak fixed with a regression test; heap flat (±10%) over a repeated soak
- [ ] `NODE_OPTIONS=--max-old-space-size` and container `mem_limit` sized from the measurements and VPS RAM
      **Deps:** PR-23. **Scope:** S/M

### Checkpoint 5

- [ ] Flat-heap soak result recorded

---

## Phase 6: VPS infrastructure

### PR-25: Dockerfiles (api, web, admin)

**Skills:** `/agent-skills:ci-cd-and-automation`, `/agent-skills:source-driven-development` (Next 16 `output: 'standalone'`, pnpm + Turbo `turbo prune --docker`), `/agent-skills:security-and-hardening`

- [x] Multi-stage, pinned Node 26 slim base, non-root user, `HEALTHCHECK`, no secrets baked in (only `NEXT_PUBLIC_*` build args), `.dockerignore`
- [x] `docker build` succeeds for all three; images run locally against the dev DB; image sizes recorded
      **Files:** 3 Dockerfiles, `.dockerignore`, 2 `next.config` (`output`). **Scope:** M

### PR-26: docker-compose.prod.yml + ADR

**Skills:** `/agent-skills:ci-cd-and-automation`, `/agent-skills:shipping-and-launch`, `/agent-skills:documentation-and-adrs`

- [x] Env list equals `.env.example` (PR-10); remove direct host `ports:` (Traefik routes only); healthchecks, `mem_limit`, log rotation; drop obsolete `version:` (env list matched to the code; full `.env.example` parity stays with PR-10)
- [x] Update `docs/docker-dokploy-deployment-guide.md`
- [ ] ADR `docs/decisions/` for fresh VPS production with Vercel kept as test-only, and images built in CI and pulled from GHCR
      **Deps:** PR-25. **Scope:** S

### PR-27: Off-Vercel runtime parity

**Skills:** `/agent-skills:test-driven-development`, `/agent-skills:source-driven-development`, `meta-pixel-capi`

- [ ] `waitUntil` users (`orders/meta-purchase.service.ts`, `fraud-check.service.ts`) still run and never produce unhandled rejections without Vercel
- [ ] Direct DB connection (IPv6) with `DB_POOL_MAX=10` works from the container (Docker IPv6 enabled, or session-pooler fallback documented); graceful shutdown drains the pool (`enableShutdownHooks`)
- [ ] Revalidation (`/api/revalidate`) and `NEXT_PUBLIC_*` URLs work across containers; cron-like jobs (cart purge, if built) have a VPS scheduler
      **Deps:** PR-04, PR-25. **Scope:** M

### PR-28: CI/CD to VPS + protected main

**Skills:** `/agent-skills:ci-cd-and-automation`, `/agent-skills:git-workflow-and-versioning`, `/agent-skills:shipping-and-launch`

- [ ] GitHub Actions builds the 3 images, pushes them to GHCR (tagged with the commit SHA), then calls the Dokploy deploy webhook, only after `ci.yml` is green on `main`; manual approval environment
- [ ] Vercel production deploys from `main` disabled (Vercel stays test-only)
- [ ] Branch protection on `main` (closes `tasks/todo.md` line 471)
      **Deps:** PR-26. **Scope:** S

### PR-29: Server hardening, backups, monitoring runbook

**Skills:** `/agent-skills:shipping-and-launch`, `/agent-skills:security-and-hardening`, `/agent-skills:observability-and-instrumentation`, `/agent-skills:documentation-and-adrs`

- [ ] Runbook `docs/production-readiness/vps-runbook.md`: SSH keys only + root login off, ufw: 22 (own IP if possible) and 80/443 **only from Cloudflare IP ranges**, fail2ban, unattended upgrades, Dokploy dashboard protected, Docker log rotation, disk alerts
- [ ] Backups: Supabase PITR/daily dump verified by a restore test; R2 versioning
- [ ] Uptime monitor on `/`, `admin.`, `api./health` with alerts to the owner
- [ ] Go-live env (plan "VPS go-live reminders"): ufw locked to Cloudflare **first**, then `TRUST_CF_CONNECTING_IP=true` in api + web; `INTERNAL_API_KEY` (32+ random chars) identical in api + web; verify with a forged `cf-connecting-ip` sent straight to the server IP (must be refused by the firewall)
      **Scope:** S (docs + server steps the owner runs if credentials are needed)

### PR-34: Fresh production Supabase project + R2 bucket

**Skills:** `/agent-skills:shipping-and-launch`, `/agent-skills:security-and-hardening`, `/agent-skills:doubt-driven-development`. Follow the env-file memory rule (names only, never print values).
**Description:** Owner decision: production gets its own database and media bucket. No dev or test data.

- [ ] New Supabase project in Singapore: all migrations applied via `pnpm db:migrate`, RLS/grants checked, PITR/backups on, bootstrap owner admin created, real catalog imported (CSV import + media to the prod bucket)
- [ ] New R2 bucket + custom media domain, CORS limited to the prod origins; prod-only keys
- [ ] Prod secrets generated fresh (JWT, revalidate, Meta token stays in Meta), stored only in Dokploy
- [x] F-14 migration `0021_enable_rls_public_tables` (RLS on + anon/authenticated grants revoked, default privileges too; applied to dev 2026-12-15)
- [ ] F-14 go-live check on the new prod project `select tablename from pg_tables where schemaname='public' and not rowsecurity` returns 0 rows
      **Deps:** PR-10. **Scope:** S (owner supplies account credentials)

### Checkpoint 6

- [ ] Full stack running on the VPS under a staging subdomain, healthchecks green, Lighthouse/E2E pass against it

---

## Phase 7: Launch

### PR-30: Domain, DNS, TLS, email, third-party allow-lists

**Skills:** `/agent-skills:shipping-and-launch`, `/agent-skills:security-and-hardening`, `meta-pixel-capi`

- [ ] Cloudflare DNS for apex/www/admin/api, proxied, SSL Full (strict), TTL 300 before go-live; TLS at the origin via Traefik; www↔apex redirect; HSTS
- [ ] Updated: `STOREFRONT_URL`, `ADMIN_URL`, `NEXT_PUBLIC_*`, CORS, Supabase auth redirect URLs, Turnstile hostnames, R2 CORS, Meta domain verification, email SPF/DKIM/DMARC (Brevo/Resend)
      **Scope:** S (config + docs)

### PR-31: Meta Phase 6 pre-flight

**Skills:** `meta-pixel-capi`, `/agent-skills:shipping-and-launch`, `/agent-skills:security-and-hardening`

- [ ] Per `docs/meta-pixel-capi-plan.md` Phase 6: `event_source_url` = live HTTPS domain, correct `client_ip_address` (from PR-04), `META_TEST_EVENT_CODE` absent in prod, EMQ ≥ 8.0 on Purchase
- [ ] F-20: rate-limit `/api/meta/capi`
      **Deps:** PR-04, PR-30. **Scope:** S

### PR-32: Staging rehearsal: load test + rollback drill

**Skills:** `/agent-skills:shipping-and-launch`, `/agent-skills:performance-optimization`, `/agent-skills:browser-testing-with-devtools`, `/agent-skills:doubt-driven-development`

- [ ] Load test on staging at 3× expected peak: error rate and p95 within CONSTRAINTS.md, no OOM
- [ ] Rollback executed once (redeploy the previous GHCR image tag; DB restore path rehearsed) and timed; documented (closes `tasks/todo.md` line 484)
- [ ] Pre-launch checklist from `shipping-and-launch` fully ticked
      **Deps:** Checkpoint 6, PR-30. **Scope:** S

### PR-33: Production cutover + 72 h watch

**Skills:** `/agent-skills:shipping-and-launch`, `/agent-skills:observability-and-instrumentation`, `/agent-skills:debugging-and-error-recovery`

- [ ] Before cutover: `pnpm db:migrate` run against the production DB; images built with the final domains (`NEXT_PUBLIC_*`, Pixel ID are baked in); PR-29 go-live env checkbox done
- [ ] Owner approves the cutover time; DNS switched; smoke script green (home, PDP, COD order, admin login, order status change, Meta Purchase in Events Manager)
- [ ] 72 h: error logs, memory, p95, uptime reviewed daily; test orders purged and stock restored
      **Scope:** S

### Checkpoint 7

- [ ] Every PR task checked; ledger has no open Critical/High/Important items; owner sign-off; HANDOFF updated
