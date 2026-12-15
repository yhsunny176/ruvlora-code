# Implementation Plan: Production Readiness (VPS + Domain Launch)

Source: owner request 2026-12-15 ("make the project final production ready"). Task details: `tasks/todo-production-readiness.md`.
Related open work it does **not** replace: `tasks/todo.md` R6/R7, Meta Phase 6 (`docs/meta-pixel-capi-plan.md`).

## Verdict (2026-12-15): NOT ready for VPS production yet

The storefront is live on Vercel and the test suites are green (API 952, web 339, shared 198), but a VPS launch is blocked by:

1. **No Dockerfiles.** `docker-compose.prod.yml` builds `backend/api/Dockerfile`, `frontend/web/Dockerfile`, `frontend/admin/Dockerfile`, and none of them exist. Its env list is also stale (no `AUTH_JWT_SECRET`, `REVALIDATE_SECRET`, `META_*`, `BREVO_API_KEY`, `RESEND_API_KEY`, `FRAUD_CHECK_*`), and it publishes host ports 3000/3001/4000 directly.
2. **Client-IP spoofing on a VPS.** `backend/api/src/common/client-ip.ts` trusts the _first_ `X-Forwarded-For` hop. That is only safe on Vercel. Behind Traefik/Dokploy a shopper can set any IP and bypass rate limits, checkout throttles, lockouts and the blocklist.
3. **Vercel-only runtime assumptions** to re-check off Vercel: `waitUntil` (Meta purchase, fraud check), `VERCEL` pool sizing, the cache revalidation path, and the CORS preview origins.
4. **Open authorization gaps** (HANDOFF leftovers): admin pages without page gates, edit buttons shown for view-only keys, staff publishing without a cost price.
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

**Ask the owner first** (CLAUDE.md): DB schema/index migrations, new dependencies (e.g. Sentry, load-test tools), order state machine changes, the Vercel→VPS cutover itself.
**Audit tasks are read-only.** They write findings to `docs/production-readiness/findings.md` (one row per finding: id, severity, file:line, fix task). Fix tasks consume that ledger, so nothing found is lost between sessions.

## Architecture decisions

- **Target:** Dokploy on one VPS, three containers (api, web, admin), Traefik for TLS. Supabase Postgres and Cloudflare R2 stay managed. Recorded as an ADR in PR-26.
- **Client IP:** Fastify `trustProxy` set to the exact proxy hop count/CIDR. If Cloudflare proxies the domain, use `cf-connecting-ip` only when the request comes from a Cloudflare IP. Decided in PR-04 together with PR-27.
- **Next.js:** `output: 'standalone'` images, non-root, healthchecked, with memory limits.
- **DB pool:** use the transaction pooler (:6543) for the long-lived API, with an explicit `DB_POOL_MAX`. This resolves the pending HANDOFF decision.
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
- [ ] PR-06 Admin page gates
- [ ] PR-07 View-only keys: hide edit actions
- [ ] PR-08 Cost price before publish (owner decision)
- [ ] PR-09 Headers, CSP, CORS and cookies for the real domain
- [ ] PR-10 Secrets and env parity

### Checkpoint 1: zero open Critical/High security findings

### Phase 2: Bugs and errors

- [ ] PR-11 Critical-path test gaps
- [ ] PR-12 Oversell / concurrency proof
- [ ] PR-13 E2E on a production build
- [ ] PR-14 Error handling + observability
- [ ] PR-15 Accessibility pass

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

### Checkpoint 6: staging stack on the VPS green

### Phase 7: Launch

- [ ] PR-30 Domain, DNS, TLS, email and third-party allow-lists
- [ ] PR-31 Meta Phase 6 pre-flight
- [ ] PR-32 Staging rehearsal: load test + rollback drill
- [ ] PR-33 Production cutover + 72 h watch

### Checkpoint 7: owner sign-off, live

## Parallelization

Safe in parallel: PR-03 / PR-16 / PR-19 (read-only audits, separate agents: `agent-skills:security-auditor`, `agent-skills:code-reviewer`, `agent-skills:web-performance-auditor`), PR-15, PR-25.
Must be sequential: PR-04 → PR-27 → PR-30 (IP trust depends on the proxy topology); any DB migration; PR-32 → PR-33.

## Risks and mitigations

| Risk                                                                         | Impact | Mitigation                                                                          |
| ---------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------- |
| XFF spoofing after moving off Vercel                                         | High   | PR-04 before any VPS traffic; test with forged headers                              |
| Supabase session pooler exhausts at 15 clients                               | High   | Transaction pooler + `DB_POOL_MAX` (PR-21/27)                                       |
| `waitUntil` is a no-op off Vercel, so the Meta purchase is lost or unhandled | Med    | PR-27 test: the promise still runs and never throws                                 |
| Single VPS is a single point of failure                                      | Med    | Healthchecks + restart policy, uptime alerts, documented rollback to Vercel (PR-32) |
| Cutover breaks the live store                                                | High   | Keep Vercel live until the VPS staging passes; DNS TTL 300 before the switch        |
| Cloudflare proxy changes the IP header semantics                             | Med    | Decide proxy on/off in PR-30 before finishing PR-04 config                          |

## Open questions (owner)

1. **Move off Vercel completely, or keep Vercel for web/admin and put only the API on the VPS?** (Changes PR-25..28.)
2. VPS provider/size (RAM decides container memory limits) and Cloudflare proxy on or off for the domain?
3. Allow new dependencies: Sentry (error tracking) and autocannon (load test, dev-only)?
4. PR-08: should staff be blocked from publishing without a cost price?
5. Approve the transaction pooler (:6543) for production?
