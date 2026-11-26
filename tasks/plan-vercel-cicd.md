# Implementation Plan: Secure Vercel Deployment & GitHub Actions CI/CD

> **Workstream Note:** Active storefront and admin feature development continues in [tasks/plan.md](./plan.md) and [tasks/todo.md](./todo.md). This deployment, security hardening, and CI/CD workstream is tracked independently in [tasks/todo-vercel-cicd.md](./todo-vercel-cicd.md).

---

## Overview

Deploy both Next.js 16 applications in the Ruvlora monorepo—`frontend/web` (`@ruvlora/web`, customer storefront) and `frontend/admin` (`@ruvlora/admin`, internal operations desk)—to **Vercel as 2 separate Vercel projects** (`ruvlora-web` and `ruvlora-admin`) on Vercel's default HTTPS `*.vercel.app` domains so the client can review a live production-grade demo without buying a custom domain yet. `backend/api` (`@ruvlora/api`, NestJS 12 + Fastify + Sharp + Drizzle ORM) is not live yet and remains targeted for VPS/Docker (Dokploy) later, so both frontends must build and run cleanly with zero errors without a live backend. Implement a **security-first GitHub Actions CI/CD pipeline** where Vercel's native Git auto-deployment is disabled and every Preview (`pull_request` / `dev`) and Production (`main`) deployment must pass linting, TypeScript 6 strict typechecking, unit tests, production builds, Gitleaks secret scanning, dependency auditing, and `NEXT_PUBLIC_` client-secret leak checks, followed by automated post-deploy health and security-header verification.

---

## Architecture Decisions

1. **Two Separate Vercel Projects (`ruvlora-web`, `ruvlora-admin`) on `*.vercel.app` + Future VPS API (`backend/api`):**
   - Isolates blast radius, default HTTPS `*.vercel.app` URLs (`ruvlora-web.vercel.app` and `ruvlora-admin.vercel.app` for now; custom domains like `ruvlora.com` / `admin.ruvlora.com` deferred until purchased), Content Security Policy (CSP) directives, `X-Robots-Tag: noindex, nofollow, noarchive` indexing rules, and environment variables between the public customer storefront and the internal admin operations panel.
   - `backend/api` stays targeted for Docker/Dokploy because it runs persistent Fastify processes, Sharp native image processing, and PostgreSQL row-locked (`SELECT ... FOR UPDATE`) COD transactions.

2. **Node.js 26.x & `pnpm@12.21.0` Runtime Alignment:**
   - Root `package.json` already specifies `"engines": { "node": ">=26.0.0", "pnpm": ">=12.21.0" }` and `"packageManager": "pnpm@12.21.0"`.
   - Pinning `"node": "26.x"` (or maintaining consistent `>=26.0.0` across root `package.json`, `.github/workflows/ci.yml`, and Vercel Project Settings) ensures exact runtime parity across local dev, GitHub Actions runners, and Vercel Serverless/Build containers.

3. **GitHub Actions as Single Deployment Authority (`vercel build` + `vercel deploy --prebuilt`):**
   - Native Vercel Git auto-deploys are explicitly disabled via `vercel.json` (`"git": { "deploymentEnabled": false }`) in both `frontend/web` and `frontend/admin` and in the Vercel Project Settings dashboard.
   - Building inside GitHub Actions with `vercel pull` → `vercel build` → `vercel deploy --prebuilt` guarantees that the exact artifact verified by CI gates is promoted to Preview/Production, preventing untested commits or failed builds from ever reaching Vercel.

4. **Strict Secret Isolation Matrix:**
   - **VPS `backend/api` ONLY (NEVER stored in Vercel or GitHub frontend builds):**
     - `DATABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `CLOUDFLARE_TURNSTILE_SECRET_KEY`
     - `CLOUDFLARE_R2_ACCOUNT_ID`
     - `CLOUDFLARE_R2_ACCESS_KEY_ID`
     - `CLOUDFLARE_R2_SECRET_ACCESS_KEY`
     - `CLOUDFLARE_R2_BUCKET_NAME`, `CLOUDFLARE_R2_PUBLIC_DOMAIN`
   - **Vercel `ruvlora-web` ONLY:**
     - Public (`NEXT_PUBLIC_*`, optional in client-demo mode while `backend/api` is not live): `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_MEDIA_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
     - Server-only (optional in demo mode; NEVER prefixed with `NEXT_PUBLIC_`): `REVALIDATE_SECRET`
   - **Vercel `ruvlora-admin` ONLY:**
     - Public (`NEXT_PUBLIC_*`, optional in client-demo mode while `backend/api` and login are not live): `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_MEDIA_URL`
     - Access protection: Vercel Deployment Protection stays **disabled** for now so the client can open the live demo directly (login/logout auth is not implemented yet). `X-Robots-Tag: noindex, nofollow, noarchive` remains enforced so search engines never index it; enabling Deployment Protection + Supabase TOTP MFA is deferred as a pre-real-data launch gate.
   - **GitHub Actions Repository/Environment Secrets ONLY:**
     - `VERCEL_TOKEN` (least-privilege scoped token), `VERCEL_ORG_ID`, `VERCEL_WEB_PROJECT_ID`, `VERCEL_ADMIN_PROJECT_ID`.

5. **Defense-in-Depth Security Controls:**
   - **Close Production Turnstile Bypass:** Fix `backend/api/src/modules/orders/anti-fraud.service.ts` (line 21), where `token.startsWith('test-')` currently bypasses Cloudflare Turnstile even when `NODE_ENV === 'production'`. Restrict test bypass strictly to `process.env.NODE_ENV === 'test'` so the backend repo is already secure when deployed later.
   - **Strict API CORS Allowlist:** Update `backend/api/src/main.ts` to support explicit `STOREFRONT_URL`, `ADMIN_URL`, and optional comma-separated `CORS_PREVIEW_ORIGINS` (including `*.vercel.app` preview/demo origin readiness) in production—never wildcard `*` when `credentials: true`.
   - **HTTP Security Headers:** Configure `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy` in both `frontend/web/next.config.ts` and `frontend/admin/next.config.ts` (safely omitting optional API/R2 origins when unset), plus `X-Robots-Tag: noindex, nofollow, noarchive` on `frontend/admin`.
   - **Fail-Fast Env Validation (Demo-Safe):** Add Zod env validation modules (`frontend/web/src/lib/env.ts` and `frontend/admin/src/lib/env.ts`) where backend/media/Supabase/Turnstile vars are optional so client-demo builds run with zero errors when `backend/api` is not live, while rejecting malformed URLs or `localhost`/`127.0.0.1` URLs if explicitly configured in `VERCEL_ENV === 'production'`.
   - **Supply-Chain & CI Hardening:** Pin all GitHub Actions `uses:` references to immutable commit SHAs, enforce `permissions: contents: read` at workflow level, add Gitleaks secret scanning, run `pnpm audit --audit-level=high`, and enforce a custom `NEXT_PUBLIC_` client-secret leak guard.
   - **Resilience & Post-Deploy Verification:** Add `/api/health` route handlers plus `error.tsx`, `global-error.tsx`, and `not-found.tsx` boundaries to both apps, verified after every deployment by `scripts/verify-deployment.mjs`.

---

## Dependency Graph

```
[V1: API Turnstile & CORS Hardening] ──┐
                                       ├──▶ [Checkpoint 1: Security & Env Foundation]
[V2: Zod Env Contracts & .env.example] ┘         │
                                                 ├──▶ [V3: Security Headers & Image Allowlist]
                                                 │         │
                                                 │         ├──▶ [V4a: Web Health & Error Boundaries]  (parallel)
                                                 │         └──▶ [V4b: Admin Health & Error Boundaries] (parallel)
                                                 │                   │
                                                 ▼                   ▼
                                       [Checkpoint 2: Next.js Apps Production-Ready]
                                                 │
                                                 ▼
                                       [V5: Vercel Monorepo Config (vercel.json + Turbo)]
                                                 │
                                                 ▼
                                       [V6: Provision 2 Vercel Projects & Secrets]
                                                 │
                                                 ▼
                                       [Checkpoint 3: Prebuilt Local/Sandbox Parity]
                                                 │
                    ┌────────────────────────────┼────────────────────────────┐
                    ▼                            ▼                            ▼
        [V7: Harden ci.yml]          [V9: Post-Deploy Smoke Script]           │
         (parallel w/ V9)                        │                            │
                    └──────────────┬─────────────┘                            │
                                   ▼                                          │
                       [V8: Add deploy.yml CD Workflow] ◀─────────────────────┘
                                   │
                                   ▼
                       [Checkpoint 4: Preview CI/CD End-to-End]
                                   │
                                   ▼
                       [V10: GitHub Branch Protection & Environments]
                                   │
                                   ▼
                       [V11: Production Cutover, DNS & Rollback Drill]
                                   │
                                   ▼
                       [Checkpoint 5: Production Verified & Live]
```

---

## Task List Summary

Detailed tasks with acceptance criteria, exact verification commands, dependencies, and touched files are maintained in [tasks/todo-vercel-cicd.md](./todo-vercel-cicd.md).

### Phase 1: Security Audit, Env Contracts & Backend Hardening

- [ ] **Task V1:** Fix production Turnstile test-token bypass and harden production CORS allowlist in `backend/api`
- [ ] **Task V2:** Add fail-fast Zod environment validation modules for `@ruvlora/web` & `@ruvlora/admin` and update `.env.example`
- [ ] **Checkpoint 1:** Backend security fixes and env contracts pass lint, typecheck, and unit tests

### Phase 2: Next.js Security Headers, Error Boundaries & Health Probes

- [x] **Task V3:** Configure strict HTTP security headers, CSP, and R2 `images.remotePatterns` in `next.config.ts` for both apps
- [x] **Task V4a:** Add `/api/health` route and `error.tsx` / `global-error.tsx` / `not-found.tsx` boundaries to `frontend/web` _(parallelizable with V4b)_
- [x] **Task V4b:** Add `/api/health` route and `error.tsx` / `global-error.tsx` / `not-found.tsx` boundaries to `frontend/admin` _(parallelizable with V4a)_
- [x] **Checkpoint 2:** Both Next.js apps build cleanly in production mode with verified headers, health probes, and error boundaries

### Phase 3: Vercel Project Configuration & Provisioning

- [x] **Task V5:** Create `frontend/web/vercel.json` and `frontend/admin/vercel.json` disabling native Git auto-deploy and configuring Turborepo builds
- [ ] **Task V6:** Provision `ruvlora-web` and `ruvlora-admin` Vercel projects (Deployment Protection off for client demo), configure scoped env vars, and store GitHub Actions secrets _(requires owner credentials)_
- [ ] **Checkpoint 3:** Local/CI `vercel pull` and `vercel build` succeed cleanly for both monorepo apps

### Phase 4: GitHub Actions CI Hardening & Automated Vercel CD

- [ ] **Task V7:** Harden `.github/workflows/ci.yml` (SHA-pinned actions, least-privilege permissions, Gitleaks, `pnpm audit`, `NEXT_PUBLIC_` leak guard) _(parallelizable with V9)_
- [ ] **Task V8:** Create `.github/workflows/deploy.yml` for gated Preview (`dev`/PR) and Production (`main`) prebuilt Vercel deployments
- [ ] **Task V9:** Create `scripts/verify-deployment.mjs` for automated post-deploy HTTP, health, SSR, and security-header checks _(parallelizable with V7)_
- [ ] **Checkpoint 4:** End-to-end PR/Preview CI/CD run deploys both apps to Vercel Preview and passes smoke verification

### Phase 5: Branch Protection, Production Cutover & Rollback Verification

- [ ] **Task V10:** Configure GitHub branch protection rules (`main` & `dev`) and `production` Environment approval gates
- [ ] **Task V11:** Execute Production deployment on `main` to `*.vercel.app`, verify headers/health, and document/test rollback runbook
- [ ] **Checkpoint 5:** Production client-demo storefront and admin panel verified live on `*.vercel.app` with zero leaked secrets or runtime errors

---

## Parallelization Opportunities

- **Tasks V4a (`frontend/web`) and V4b (`frontend/admin`):** Independent directories and packages; can be implemented and verified in parallel.
- **Tasks V7 (CI hardening) and V9 (`scripts/verify-deployment.mjs`):** Independent once `/api/health` routes are defined in `V4a`/`V4b`.
- **Sequential & Owner-Gated:** `V1` → `V2` → `V3` establish security contracts first; `V6` (Vercel dashboard/secrets) and `V10` (GitHub repository settings) require owner credentials and permissions.

---

## Risks and Mitigations

| Risk                                                                                                                                | Impact | Mitigation                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production Cloudflare Turnstile bypass via `token.startsWith('test-')` in `backend/api/src/modules/orders/anti-fraud.service.ts:21` | High   | Fix in **Task V1** to restrict bypass strictly to `NODE_ENV === 'test'` before any public deployment.                                                                           |
| Missing optional env vars crashing `next.config.ts` or Zod validation when `backend/api` is not live                                | Medium | Make backend/media/Supabase/Turnstile env vars optional in **Task V2** and guard URL parsing in **Task V3** so `*.vercel.app` client-demo builds run error-free.                |
| Accidental exposure of `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, or R2/Turnstile secrets in client bundles via `NEXT_PUBLIC_*`   | High   | Enforce strict Secret Isolation Matrix, Zod env guards (**Task V2**), and automated CI `NEXT_PUBLIC_` leak scan (**Task V7**).                                                  |
| Vercel building/deploying untested code via native Git integration                                                                  | High   | Set `"git": { "deploymentEnabled": false }` in `vercel.json` (**Task V5**) and disable Git auto-deploy in Vercel settings (**Task V6**).                                        |
| CORS failures once `backend/api` is deployed and called from `*.vercel.app` origins                                                 | Medium | Configure explicit origin allowlist (`STOREFRONT_URL`, `ADMIN_URL`, `CORS_PREVIEW_ORIGINS`) in `backend/api/src/main.ts` (**Task V1**); never use `*` with `credentials: true`. |
| Strict CSP blocking Next.js hydration scripts, Google Fonts, GSAP inline styles, Cloudflare Turnstile, or R2 media                  | Medium | Validate all CSP directives against Preview deployments in **Checkpoint 4** (`scripts/verify-deployment.mjs` + browser console check) before Production cutover (**Task V11**). |
| Vercel monorepo build failing to resolve `@ruvlora/shared` workspace package                                                        | Medium | Configure Turborepo workspace-aware build (`pnpm turbo run build --filter=@ruvlora/web...`) and verify with `vercel build` in **Checkpoint 3**.                                 |
| Interrupted or partial production rollout on concurrent pushes to `main`                                                            | Medium | Set `cancel-in-progress: false` on the `production` concurrency group in `deploy.yml` (**Task V8**) and verify instant Vercel rollback procedure (**Task V11**).                |

---

## Resolved Decisions

1. **Default `*.vercel.app` Domains (Client Demo → Production):** No custom domain has been purchased yet. Both `frontend/web` (`ruvlora-web`) and `frontend/admin` (`ruvlora-admin`) deploy to Vercel's default HTTPS `*.vercel.app` URLs.
2. **Backend API Not Live Yet:** `backend/api` is not yet deployed. Both frontends must build and run cleanly on Vercel with zero errors when `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_MEDIA_URL`, `NEXT_PUBLIC_SUPABASE_*`, and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` are unset.
3. **Vercel Deployment Protection Disabled for Now:** Auth/login is not implemented yet and the client needs direct access to review the live demo. Vercel Deployment Protection stays **disabled** on both projects for now, while `X-Robots-Tag: noindex, nofollow, noarchive` remains active on `ruvlora-admin`.

## Deferred (Post-Demo / Real Production)

Once custom domains, `backend/api` hosting, and login/auth are ready for real production traffic:

- Bind custom domains (`ruvlora.com`, `admin.ruvlora.com`) and TLS in Vercel + update DNS records.
- Set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_MEDIA_URL`, `NEXT_PUBLIC_SUPABASE_*`, and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in Vercel, and set `STOREFRONT_URL` / `ADMIN_URL` / `CORS_PREVIEW_ORIGINS` on the VPS `backend/api`.
- Enable Vercel Deployment Protection on `ruvlora-admin` previews and enforce Supabase Auth + mandatory TOTP MFA before handling real customer orders.
