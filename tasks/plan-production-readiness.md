# Implementation Plan: Production Readiness (VPS + Domain Launch)

Source: owner request 2026-12-15 ("make the project final production ready"). Task details: `tasks/todo-production-readiness.md`.
Related open work it does **not** replace: `tasks/todo.md` R6/R7, Meta Phase 6 (`docs/meta-pixel-capi-plan.md`).

## Verdict (2026-12-15): NOT ready for VPS production yet

The Vercel deployment is a **test environment only**; production goes fresh onto a VPS. The test suites are green (API 952, web 339, shared 198), but a VPS launch is blocked by:

1. **No Dockerfiles.** `docker-compose.prod.yml` builds `backend/api/Dockerfile`, `frontend/web/Dockerfile`, `frontend/admin/Dockerfile`, and none of them exist. Its env list is also stale (no `AUTH_JWT_SECRET`, `REVALIDATE_SECRET`, `META_*`, `BREVO_API_KEY`, `RESEND_API_KEY`, `FRAUD_CHECK_*`), and it publishes host ports 3000/3001/4000 directly.
2. **Client-IP spoofing on a VPS.** `backend/api/src/common/client-ip.ts` trusts the _first_ `X-Forwarded-For` hop. That is only safe on Vercel. Behind Traefik/Dokploy a shopper can set any IP and bypass rate limits, checkout throttles, lockouts and the blocklist.
3. **Vercel-only runtime assumptions** to re-check off Vercel: `waitUntil` (Meta purchase, fraud check), `VERCEL` pool sizing, the cache revalidation path, and the CORS preview origins.
4. **Open authorization gaps** (HANDOFF leftovers): admin pages without page gates, edit buttons shown for view-only keys, staff can publish if the owner grants `products.edit` (owner rule: staff may never publish).
5. **`pnpm audit`**: 3 vulnerabilities (1 low, 2 moderate).
6. **Unverified launch gates** from `tasks/todo.md`: Perf ≥ 95 / LCP < 2.0 s / CLS < 0.05 / JS < 80 KB gz, a11y ≥ 95, a tested rollback, and no protected `main` branch.

## Universal rules (apply to EVERY task; no exceptions)

| When                                                                                  | Skill(s) to invoke                                                                                                         | Why                                                                    |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Session start                                                                         | `ruvlora-workflow`, `/agent-skills:using-agent-skills`, `/agent-skills:context-engineering`                                | Load project rules, choose skills, read `tasks/HANDOFF.md` + this plan |
| Before any code                                                                       | the task's listed skills (below)                                                                                           | Each task names its own skills                                         |
| Any logic change or bug fix                                                           | `/agent-skills:test-driven-development`                                                                                    | Failing test first, then the fix                                       |
| Something breaks or a test fails                                                      | `/agent-skills:debugging-and-error-recovery`                                                                               | Find the root cause, never guess                                       |
| High-risk decisions (security, stock, money, deploy, migrations)                      | `/agent-skills:doubt-driven-development`                                                                                   | Adversarial second look before it stands                               |
| Third-party/framework behavior (Next 16, NestJS, Fastify, Dokploy, Traefik, Supabase) | `/agent-skills:source-driven-development`                                                                                  | Cite official docs, no outdated patterns                               |
| Any UI change                                                                         | `/agent-skills:browser-testing-with-devtools`                                                                              | Run it in a real browser; zero console errors                          |
| Multi-file change                                                                     | `/agent-skills:incremental-implementation`                                                                                 | At most 5 files per slice, commit per slice                            |
| Before commit                                                                         | `/agent-skills:code-review-and-quality` (or `/ponytail:ponytail-review`), then `/agent-skills:git-workflow-and-versioning` | Review, then a Conventional Commit pushed to `dev`                     |
| Decision made                                                                         | `/agent-skills:documentation-and-adrs`                                                                                     | ADR in `docs/decisions` for VPS, proxy and logging choices             |

**Ask the owner first** (CLAUDE.md): DB schema/index migrations, other new dependencies (GlitchTip self-hosted error tracking, via the MIT `@sentry/*` SDKs, + autocannon are **approved**), order state machine changes, the Vercel→VPS cutover itself.
**Audit tasks are read-only.** They write findings to `docs/production-readiness/findings.md` (one row per finding: id, severity, file:line, fix task). Fix tasks consume that ledger, so nothing found is lost between sessions.

## Architecture decisions

- **Target (owner 2026-12-15):** everything on one VPS via Dokploy: three containers (api, web, admin), Traefik for TLS. Vercel stays a test environment, not a fallback. Images are built in GitHub Actions and pushed to GHCR; the VPS only pulls (a Next build would eat the VPS RAM). Recommended region: **Singapore** (same as Supabase, closest to Bangladesh). Recorded as an ADR in PR-26.
- **Fresh production data (owner):** a **new Supabase project** and a **new R2 bucket** for production; dev/test data never reaches prod (PR-34).
- **Cloudflare proxy ON (owner):** orange cloud on apex/www/admin/api, SSL **Full (strict)** with a Cloudflare Origin Certificate or Let's Encrypt. The VPS firewall accepts 80/443 **only from Cloudflare IP ranges**. Limits to respect: 100 MB request body, 100 s response timeout.
- **Client IP:** use `cf-connecting-ip` only when the TCP peer (after Traefik) is a Cloudflare range; otherwise use the socket IP. Never trust a raw `X-Forwarded-For` first hop (PR-04).
- **Next.js:** `output: 'standalone'` images, non-root, healthchecked, with memory limits.
- **DB connection (owner):** **direct connection** (IPv6) from the long-lived API with `DB_POOL_MAX=10`; session pooler (:5432) only as an IPv4 fallback. No transaction pooler unless we later run several API replicas.
- **No speculative work:** SEO stays out of scope (owner, 2026-12-15).

## Task list (details in `tasks/todo-production-readiness.md`)

### Phase 0: Baseline

- [ ] PR-01 Baseline gate run + repo audit ledger
- [ ] PR-02 Quality contract (`CONSTRAINTS.md`)

### Checkpoint 0: baseline numbers recorded, owner agrees to thresholds

### Phase 1: Security (highest risk first)

- [ ] PR-03 Security audit + threat model (read-only)
- [ ] PR-04 Trusted client IP behind a reverse proxy
- [ ] PR-05 Dependency vulnerabilities
- [x] PR-06 Admin page gates (live check pending)
- [x] PR-07 View-only keys: hide edit actions (live check pending)
- [ ] PR-08 `products.publish` permission: owner + manager only, never staff
- [ ] PR-09 Headers, CSP, CORS and cookies for the real domain
- [ ] PR-10 Secrets and env parity

### Checkpoint 1: zero open Critical/High security findings

### Phase 2: Bugs and errors

- [ ] PR-11 Critical-path test gaps
- [x] PR-12 Oversell / concurrency proof
- [ ] PR-13 E2E on a production build
- [ ] PR-14 Error handling + observability
- [x] PR-15 Accessibility pass

### Checkpoint 2: all suites + E2E green on prod build

### Phase 3: Code review and code smells

- [ ] PR-16 Whole-repo review (read-only)
- [ ] PR-17 Smell fixes, module by module
- [ ] PR-18 Lint/type zero-warning

### Checkpoint 3: findings ledger has no open Important items

### Phase 4: Performance

- [ ] PR-19 Storefront Core Web Vitals audit
- [ ] PR-20 Storefront performance fixes
- [ ] PR-21 API + DB query performance
- [ ] PR-22 Admin performance

### Checkpoint 4: CONSTRAINTS.md perf thresholds met

### Phase 5: Memory

- [ ] PR-23 Memory profiling under load
- [ ] PR-24 Leak / unbounded-growth fixes + limits

### Checkpoint 5: flat heap after a 30-minute soak

### Phase 6: VPS infrastructure

- [ ] PR-25 Dockerfiles (api, web, admin)
- [ ] PR-26 docker-compose.prod.yml + ADR
- [ ] PR-27 Off-Vercel runtime parity
- [ ] PR-28 CI/CD to VPS + protected main
- [ ] PR-29 Server hardening, backups, monitoring runbook
- [ ] PR-34 Fresh production Supabase project + R2 bucket

### Checkpoint 6: staging stack on the VPS green

### Phase 7: Launch

- [ ] PR-30 Domain, DNS, TLS, email and third-party allow-lists
- [ ] PR-31 Meta Phase 6 pre-flight
- [ ] PR-32 Staging rehearsal: load test + rollback drill
- [ ] PR-33 Production cutover + 72 h watch

### Checkpoint 7: owner sign-off, live

## VPS go-live reminders (read before the first deploy to the VPS)

Each is also a checkbox in PR-29 / PR-33 of `tasks/todo-production-readiness.md`.

1. **Firewall before `TRUST_CF_CONNECTING_IP=true`.** Turn the flag on (api + web) only after ufw admits 80/443 from Cloudflare IP ranges alone. Before that, anyone can reach the server directly and fake `cf-connecting-ip`. With it off on the VPS, the API falls back to the first `X-Forwarded-For` hop, which is also spoofable. So firewall + flag go live together, before real traffic.
2. **Set `INTERNAL_API_KEY`.** One random value of 32+ chars (e.g. `openssl rand -hex 32`), the same in api and web. Unset = storefront server calls share one 100/min rate-limit bucket and pages can fail under load.
3. **Migrations are not in the image.** Run `pnpm db:migrate` (in `backend/api`, against the production `DATABASE_URL`) before rolling out an image that needs a new migration.
4. **`output: 'standalone'` also applies to the Vercel test builds.** Vercel supports it, but confirm the first Vercel deploy after the PR-25 commit still works.
5. **Build-time values.** `NEXT_PUBLIC_*` and `API_PROXY_TARGET` are baked into the web/admin images. Changing a domain or the Pixel ID means rebuilding the images, not just restarting.

## Parallelization

Safe in parallel: PR-03 / PR-16 / PR-19 (read-only audits, separate agents: `agent-skills:security-auditor`, `agent-skills:code-reviewer`, `agent-skills:web-performance-auditor`), PR-15, PR-25.
Must be sequential: PR-04 → PR-27 → PR-30 (IP trust depends on the proxy topology); any DB migration; PR-32 → PR-33.

## Risks and mitigations

| Risk                                                                         | Impact | Mitigation                                                                                          |
| ---------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------- |
| XFF spoofing after moving off Vercel                                         | High   | PR-04 before any VPS traffic; test with forged headers                                              |
| DB connections exhausted                                                     | High   | Direct connection, `DB_POOL_MAX=10`, measured in PR-21/23                                           |
| `waitUntil` is a no-op off Vercel, so the Meta purchase is lost or unhandled | Med    | PR-27 test: the promise still runs and never throws                                                 |
| Single VPS is a single point of failure                                      | Med    | Healthchecks + restart policy, uptime alerts, documented rollback to the previous image tag (PR-32) |
| Launch breaks the store                                                      | High   | Full rehearsal on a staging subdomain first (PR-32); DNS TTL 300 before go-live                     |
| Origin reachable around Cloudflare                                           | Med    | Firewall 80/443 to Cloudflare ranges only; trust `cf-connecting-ip` only from them                  |

## Owner decisions (2026-12-15)

1. Production is a fresh, full VPS deployment; Vercel is test-only.
2. Cloudflare proxy on. **Still open: VPS provider/size.** Recommendation: Singapore region, 4 vCPU / 8 GB RAM (3 Node containers + Dokploy + Traefik; 4 GB is the floor), IPv6 enabled.
3. Sentry and autocannon (dev-only) approved as new dependencies. **2026-12-16: owner replaced Sentry cloud with self-hosted GlitchTip** (free, MIT; same SDKs, no sentry.io).
4. Only owner and manager may publish products; staff never, even with `products.edit`.
5. Direct DB connection; new production Supabase project and R2 bucket.
