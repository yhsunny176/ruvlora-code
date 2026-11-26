# Tasks: Secure Vercel Deployment & GitHub Actions CI/CD

> Implementation plan: [tasks/plan-vercel-cicd.md](./plan-vercel-cicd.md)  
> Note: Active product feature work continues in [tasks/todo.md](./todo.md).

---

## Phase 1: Security Audit, Env Contracts & Backend Hardening

## Task V1: Harden backend Turnstile verification and production CORS allowlist

**Description:** Close the production security bypass in `backend/api/src/modules/orders/anti-fraud.service.ts` where any Turnstile token starting with `test-` currently bypasses verification even when `NODE_ENV === 'production'`. Simultaneously update `backend/api/src/main.ts` so production CORS supports explicit storefront, admin, and optional preview origins (`CORS_PREVIEW_ORIGINS`, ready for `*.vercel.app` deployments once `backend/api` goes live) without ever falling back to wildcard `*` with credentials enabled.

**Acceptance criteria:**

- [x] `AntiFraudService.verifyTurnstileToken` allows `test-` bypass ONLY when `process.env.NODE_ENV === 'test'`, never in `production`.
- [x] `backend/api/src/main.ts` rejects unallowed origins in production and parses comma-separated `CORS_PREVIEW_ORIGINS` strictly by exact origin or validated HTTPS `*.vercel.app` pattern.
- [x] Unit tests cover both `NODE_ENV=production` rejection of `test-` tokens and `NODE_ENV=test` acceptance.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/api lint; if ($?) { pnpm --filter @ruvlora/api typecheck }; if ($?) { pnpm --filter @ruvlora/api test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/api build`
- [x] Manual check: Inspect `anti-fraud.service.ts` and `main.ts` diff to verify zero bypasses remain in production paths.

**Dependencies:** None

**Files likely touched:**

- `backend/api/src/modules/orders/anti-fraud.service.ts`
- `backend/api/src/main.ts`
- `backend/api/src/config/app.config.ts`
- `backend/api/src/modules/orders/anti-fraud.service.spec.ts`

**Estimated scope:** Small (3–4 files)

---

## Task V2: Add fail-fast Zod environment validation and update `.env.example`

**Description:** Create Zod-validated environment configuration modules for both `frontend/web` and `frontend/admin` where `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_MEDIA_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` are **optional** (so client-demo builds run cleanly on Vercel while `backend/api` is not live yet), while still validating URL format when provided and failing fast if `localhost` / `127.0.0.1` is explicitly set in `VERCEL_ENV === 'production'`. Update `frontend/admin/src/lib/query-client.tsx` to avoid raw fallback to `http://localhost:4000` in production, and document all Vercel-scoped and VPS-only variables clearly in `.env.example`.

**Acceptance criteria:**

- [x] `frontend/web/src/lib/env.ts` and `frontend/admin/src/lib/env.ts` allow unset `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_MEDIA_URL`, `NEXT_PUBLIC_SUPABASE_*`, and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in demo mode, while rejecting malformed URLs or `localhost`/`127.0.0.1` URLs when `VERCEL_ENV === 'production'`.
- [x] `frontend/admin/src/lib/query-client.tsx` consumes the validated env module instead of falling back to `http://localhost:4000` in production.
- [x] `.env.example` clearly separates VPS API-only secrets, `ruvlora-web` vars, and `ruvlora-admin` vars with dummy values only.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web test; if ($?) { pnpm --filter @ruvlora/admin test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web typecheck; if ($?) { pnpm --filter @ruvlora/admin typecheck }`
- [x] Manual check: Verify unit tests cover both unset demo vars (pass) and invalid/`localhost` production env values (throw descriptive validation errors).

**Dependencies:** None

**Files likely touched:**

- `frontend/web/src/lib/env.ts`
- `frontend/admin/src/lib/env.ts`
- `frontend/admin/src/lib/query-client.tsx`
- `frontend/web/test/env.spec.ts`
- `.env.example`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 1: After Tasks V1–V2

- [x] `pnpm ci:check` passes across all workspaces
- [x] No `test-` Turnstile bypass is reachable when `NODE_ENV=production`
- [x] `.env.example` accurately documents all variables with zero real credentials

---

## Phase 2: Next.js Security Headers, Error Boundaries & Health Probes

## Task V3: Configure HTTP security headers, CSP, and image `remotePatterns` in `next.config.ts`

**Description:** Harden both `frontend/web/next.config.ts` and `frontend/admin/next.config.ts` with defense-in-depth HTTP security headers (`Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and `Content-Security-Policy` scoped to Google Fonts, Cloudflare Turnstile on `web`, and optional API/R2 origins when set). Add `X-Robots-Tag: noindex, nofollow, noarchive` on all `frontend/admin` routes and safely configure `images.remotePatterns` when `NEXT_PUBLIC_MEDIA_URL` is provided (never throwing `Invalid URL` when unset).

**Acceptance criteria:**

- [x] Both `next.config.ts` files export `async headers()` applying HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `CSP` without crashing when `NEXT_PUBLIC_API_URL` or `NEXT_PUBLIC_MEDIA_URL` is unset.
- [x] `frontend/admin/next.config.ts` additionally emits `X-Robots-Tag: noindex, nofollow, noarchive` on `/(.*)`.
- [x] `images.remotePatterns` dynamically adds only the configured valid R2 hostname when `NEXT_PUBLIC_MEDIA_URL` is set (no wildcard `**` hostname).

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/admin lint }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web build; if ($?) { pnpm --filter @ruvlora/admin build }`
- [x] Manual check: Run `next start` locally and inspect response headers with `curl -I http://localhost:3000` and `curl -I http://localhost:3001`.

**Dependencies:** Task V2

**Files likely touched:**

- `frontend/web/next.config.ts`
- `frontend/admin/next.config.ts`

**Estimated scope:** Small (2 files)

---

## Task V4a: Add `/api/health` endpoint and error boundaries to `frontend/web`

**Description:** Implement a lightweight non-cached `GET /api/health` route handler and graceful `error.tsx`, `global-error.tsx`, and `not-found.tsx` boundaries in `frontend/web` so runtime errors never expose stack traces or raw internals to shoppers and post-deploy smoke checks have a deterministic probe endpoint.

**Acceptance criteria:**

- [x] `GET /api/health` returns HTTP `200` with `{ status: "ok", app: "web" }` and `Cache-Control: no-store`.
- [x] `error.tsx`, `global-error.tsx`, and `not-found.tsx` render safe branded fallback UI without leaking error stacks or env values.
- [x] Unit tests verify `/api/health` response payload and `Cache-Control: no-store` header.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/web lint; if ($?) { pnpm --filter @ruvlora/web typecheck }; if ($?) { pnpm --filter @ruvlora/web test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/web build`
- [x] Manual check: Visit `/api/health` and an unknown route `/non-existent-check` on local `next start`.

**Dependencies:** Task V3

**Files likely touched:**

- `frontend/web/src/app/api/health/route.ts`
- `frontend/web/src/app/error.tsx`
- `frontend/web/src/app/global-error.tsx`
- `frontend/web/src/app/not-found.tsx`
- `frontend/web/test/health-route.spec.ts`

**Estimated scope:** Medium (5 files)

---

## Task V4b: Add `/api/health` endpoint and error boundaries to `frontend/admin`

**Description:** Implement a lightweight non-cached `GET /api/health` route handler and safe `error.tsx`, `global-error.tsx`, and `not-found.tsx` boundaries in `frontend/admin` (running in parallel with Task V4a) so the admin desk degrades cleanly and supports automated post-deploy health checks.

**Acceptance criteria:**

- [x] `GET /api/health` returns HTTP `200` with `{ status: "ok", app: "admin" }` and `Cache-Control: no-store`.
- [x] `error.tsx`, `global-error.tsx`, and `not-found.tsx` render safe fallback UI without exposing stack traces or internal API payloads.
- [x] Unit tests verify `/api/health` response payload and `Cache-Control: no-store` header.

**Verification:**

- [x] Tests pass: `pnpm --filter @ruvlora/admin lint; if ($?) { pnpm --filter @ruvlora/admin typecheck }; if ($?) { pnpm --filter @ruvlora/admin test }`
- [x] Build succeeds: `pnpm --filter @ruvlora/admin build`
- [x] Manual check: Visit `/api/health` and an unknown route on local `next start` (`port 3001`).

**Dependencies:** Task V3

**Files likely touched:**

- `frontend/admin/src/app/api/health/route.ts`
- `frontend/admin/src/app/error.tsx`
- `frontend/admin/src/app/global-error.tsx`
- `frontend/admin/src/app/not-found.tsx`
- `frontend/admin/test/health-route.spec.ts`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 2: After Tasks V3–V4b

- [x] Both `@ruvlora/web` and `@ruvlora/admin` pass lint, typecheck, unit tests, and production `next build`
- [x] Security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`) and `/api/health` verified locally on both apps
- [x] `X-Robots-Tag: noindex, nofollow, noarchive` verified on `@ruvlora/admin`

---

## Phase 3: Vercel Project Configuration & Provisioning

## Task V5: Configure `vercel.json` for monorepo Turborepo builds and disable Git auto-deploy

**Description:** Create `frontend/web/vercel.json` and `frontend/admin/vercel.json` to configure Next.js framework builds from the monorepo root (ensuring `@ruvlora/shared` is built prior to each Next.js app), pin `"git": { "deploymentEnabled": false }` so Vercel never bypasses GitHub Actions CI, and verify `package.json` `engines.node` aligns cleanly with Vercel's Node.js 26 runtime.

**Acceptance criteria:**

- [x] `frontend/web/vercel.json` and `frontend/admin/vercel.json` explicitly set `"git": { "deploymentEnabled": false }`.
- [x] Build and install commands cleanly resolve `@ruvlora/shared` via `pnpm turbo run build --filter=@ruvlora/web...` and `--filter=@ruvlora/admin...`.
- [x] Both `vercel.json` files pass JSON schema/syntax validation.

**Verification:**

- [x] Tests pass: `pnpm ci:check`
- [x] Build succeeds: `pnpm turbo run build --filter=@ruvlora/web...; if ($?) { pnpm turbo run build --filter=@ruvlora/admin... }`
- [x] Manual check: Confirm `git.deploymentEnabled` is `false` in both `vercel.json` files.

**Dependencies:** Checkpoint 2

**Files likely touched:**

- `frontend/web/vercel.json`
- `frontend/admin/vercel.json`
- `package.json` (only if pinning `"node": "26.x"` is needed)

**Estimated scope:** Small (2–3 files)

---

## Task V6: Provision `ruvlora-web` and `ruvlora-admin` Vercel projects and scoped secrets

**Description:** Create/link the two Vercel projects (`ruvlora-web` with Root Directory `frontend/web`, and `ruvlora-admin` with Root Directory `frontend/admin`) under the owner's Vercel team/org, configure environment-scoped variables (Preview vs Production) per the Secret Isolation Matrix, keep Vercel Deployment Protection **disabled** on both projects so the client can open the live demo without login barriers (keeping `X-Robots-Tag: noindex` active on `ruvlora-admin`), and store `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_WEB_PROJECT_ID`, and `VERCEL_ADMIN_PROJECT_ID` in GitHub Actions Secrets.

**Acceptance criteria:**

- [x] Two distinct Vercel projects (`ruvlora-web` and `ruvlora-admin`) exist with Node.js `26.x`, Git auto-deployments disabled in Project Settings, and Deployment Protection kept OFF for client demo access.
- [x] Zero backend-only secrets (`DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `CLOUDFLARE_R2_*_KEY`) are present in either Vercel project.
- [x] GitHub Actions Secrets contain `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_WEB_PROJECT_ID`, and `VERCEL_ADMIN_PROJECT_ID`, and `.vercel/` remains untracked (verify `.gitignore`).

**Verification:**

- [ ] Build succeeds: `npx vercel pull --yes --environment=preview` and `npx vercel build` succeed for both apps using the linked project IDs. _(Note: `vercel pull` verified for both apps; Windows local `vercel build` hit `EPERM` symlink restriction so Linux `ubuntu-latest` `vercel build` is verified in Checkpoint 4 via `deploy.yml`.)_
- [x] Manual check: Audit Vercel Environment Variables UI for both projects against the Secret Isolation Matrix.

**Dependencies:** Task V5

**Files likely touched:**

- `.gitignore` (verify `.vercel` is ignored; add if missing)

**Estimated scope:** XS (0–1 files + external dashboard configuration)

---

## Checkpoint 3: After Tasks V5–V6

- [ ] Both `ruvlora-web` and `ruvlora-admin` produce valid `.vercel/output` bundles via `vercel build` _(deferred to `ubuntu-latest` in `deploy.yml` due to Windows symlink `EPERM`)_
- [x] Native Vercel Git auto-deploy is confirmed disabled on both projects
- [x] Zero backend-only secrets exist in Vercel or GitHub `NEXT_PUBLIC_*` scope

---

## Phase 4: GitHub Actions CI Hardening & Automated Vercel CD

## Task V7: Harden `.github/workflows/ci.yml` with security gates and SHA-pinned actions

**Description:** Upgrade the existing `.github/workflows/ci.yml` to follow least-privilege security (`permissions: contents: read`), pin all third-party actions (`actions/checkout`, `actions/setup-node`, `pnpm/action-setup`, `actions/cache`, `gitleaks/gitleaks-action`) to immutable commit SHAs, and add three security gates alongside `lint`, `typecheck`, `test`, and `build`: Gitleaks secret scanning, `pnpm audit --audit-level=high`, and a script/check asserting no private secret patterns appear in `NEXT_PUBLIC_*` references or tracked `.env` files.

**Acceptance criteria:**

- [x] Workflow sets top-level `permissions: contents: read` and pins every `uses:` action to a 40-char commit SHA with version comment.
- [x] `security-scan` job runs Gitleaks secret detection, `pnpm audit --audit-level=high`, and verifies no `.env*` (except `.env.example`) is tracked and no sensitive secret name is prefixed with `NEXT_PUBLIC_`.
- [x] Existing `lint`, `typecheck`, `test`, and `build` gates remain intact and required.

**Verification:**

- [x] Tests pass: `pnpm ci:check`
- [x] Build succeeds: `npx actionlint` or YAML syntax validation passes on `.github/workflows/ci.yml`.
- [ ] Manual check: Inspect GitHub Actions run log on `dev` PR/push to confirm all jobs (`lint`, `typecheck`, `test`, `security-scan`, `build`) pass.

**Dependencies:** Checkpoint 3

**Files likely touched:**

- `.github/workflows/ci.yml`
- `scripts/check-public-env.mjs`

**Estimated scope:** Small (2 files)

---

## Task V8: Create `.github/workflows/deploy.yml` for gated Vercel Preview and Production CD

**Description:** Create `.github/workflows/deploy.yml` so deployments run exclusively after CI & security checks succeed: `pull_request` / `push` to `dev` deploys both `frontend/web` and `frontend/admin` to Vercel **Preview**, while `push` to `main` (guarded by the GitHub `production` Environment and `cancel-in-progress: false`) deploys both apps to Vercel **Production** using `vercel pull` → `vercel build` → `vercel deploy --prebuilt`, exporting deployment URLs for post-deploy verification.

**Acceptance criteria:**

- [x] `deploy.yml` enforces `permissions: contents: read` (plus `deployments: write` / `pull-requests: write` only on the job that comments preview URLs) and SHA-pinned actions.
- [x] Prebuilt Vercel deployments run for both `frontend/web` and `frontend/admin` only after CI & security gates succeed.
- [x] Production jobs target `environment: production` with `concurrency.cancel-in-progress: false` so active production rollouts are never aborted mid-flight.

**Verification:**

- [x] Build succeeds: YAML validation (`actionlint` / parser) passes on `.github/workflows/deploy.yml`.
- [ ] Manual check: Trigger a Preview deployment from `dev`/PR and verify distinct Preview URLs are generated for both `ruvlora-web` and `ruvlora-admin`.

**Dependencies:** Task V7, Task V9

**Files likely touched:**

- `.github/workflows/deploy.yml`

**Estimated scope:** Small (1 file)

---

## Task V9: Create `scripts/verify-deployment.mjs` post-deploy smoke & header verifier

**Description:** Write a zero-dependency Node.js 26 verification script (`scripts/verify-deployment.mjs`) executed by `deploy.yml` right after each Vercel deployment. It verifies HTTP `200` on `/` and `/api/health` for both apps, validates expected JSON health payloads, checks that required security headers (`strict-transport-security`, `content-security-policy`, `x-frame-options`, `x-content-type-options`) are present, confirms `x-robots-tag` contains `noindex` on `ruvlora-admin`, and fails the workflow if any check fails.

**Acceptance criteria:**

- [x] `scripts/verify-deployment.mjs` validates `/`, `/api/health`, security headers, and `x-robots-tag` (`admin` only) with configurable retries for DNS/edge propagation.
- [x] Script exits non-zero with clear diagnostics on any failed assertion or non-200 status.
- [x] Unit tests mock `fetch` to cover pass and failure scenarios (missing header, non-200 health, missing `noindex` on admin).

**Verification:**

- [x] Tests pass: `node --test scripts/verify-deployment.test.mjs` (or Vitest unit test)
- [ ] Manual check: Run `node scripts/verify-deployment.mjs` against local `next start` or a Vercel Preview URL.

**Dependencies:** Task V4a, Task V4b

**Files likely touched:**

- `scripts/verify-deployment.mjs`
- `scripts/verify-deployment.test.mjs`

**Estimated scope:** Small (2 files)

---

## Checkpoint 4: After Tasks V7–V9

- [ ] Full GitHub Actions CI + Security Scan + Vercel Preview CD workflow passes end-to-end on a PR / `dev` push
- [ ] `scripts/verify-deployment.mjs` passes against both Preview URLs
- [ ] Browser inspection confirms zero CSP violations or console/hydration errors on both Preview URLs

---

## Phase 5: Branch Protection, Production Cutover & Rollback Verification

## Task V10: Configure GitHub Branch Protection (`main`, `dev`) and `production` Environment gates

**Description:** Harden the GitHub repository settings so no code can enter `main` or deploy to production unreviewed or unverified: enable branch protection on `main` (require PR, at least 1 approval, dismiss stale reviews, require status checks `lint`, `typecheck`, `test`, `security-scan`, `build` to pass, restrict force-pushes/deletions) and configure a `production` GitHub Environment requiring manual reviewer approval and restricting deployments to `main`.

**Acceptance criteria:**

- [ ] `main` branch requires PR + passing CI status checks + linear/reviewed history with force-push and deletion blocked.
- [ ] `dev` branch blocks force-push and requires CI status checks before merge/deploy.
- [ ] GitHub `production` Environment restricts deployment branch to `main` and requires manual approval.

**Verification:**

- [ ] Manual check: Attempt a direct push to `main` (must be rejected) and verify `production` environment protection rules in GitHub Settings UI.

**Dependencies:** Checkpoint 4

**Files likely touched:**

- `docs/vercel-cicd-runbook.md` (document exact branch & environment protection settings)

**Estimated scope:** XS (1 doc file + GitHub repository settings)

---

## Task V11: Execute Production cutover to `*.vercel.app` and verify rollback drill

**Description:** Merge verified `dev` changes into `main` via PR, approve the `production` GitHub Environment gate so `deploy.yml` promotes both `ruvlora-web` and `ruvlora-admin` to their live HTTPS `*.vercel.app` Production URLs, verify live post-deploy headers and zero console/runtime errors for client demo handoff, execute/document an instant rollback procedure (`vercel rollback` / workflow re-run), and record deferred post-demo steps (custom domain DNS binding, live VPS `backend/api` CORS wiring, and enabling Deployment Protection + auth) in `docs/vercel-cicd-runbook.md`.

**Acceptance criteria:**

- [ ] `deploy.yml` promotes both `ruvlora-web` and `ruvlora-admin` to Production (`*.vercel.app`) and `scripts/verify-deployment.mjs` passes against both live URLs.
- [ ] Rollback procedure and deferred post-demo steps (custom domains, live VPS `backend/api` CORS wiring, enabling Deployment Protection + Supabase MFA) are documented in `docs/vercel-cicd-runbook.md`, and rollback is verified on a non-disruptive Preview/alias test.

**Verification:**

- [ ] Smoke check passes: `node scripts/verify-deployment.mjs --web-url https://<ruvlora-web>.vercel.app --admin-url https://<ruvlora-admin>.vercel.app`
- [ ] Manual check: Verify `curl -I` security headers, `X-Robots-Tag: noindex` on admin, and zero browser console/CSP/hydration errors on both `*.vercel.app` URLs.

**Dependencies:** Task V10

**Files likely touched:**

- `docs/vercel-cicd-runbook.md`

**Estimated scope:** Small (1 doc file + live production verification)

---

## Checkpoint 5: After Tasks V10–V11

- [ ] Production client-demo Storefront (`ruvlora-web.vercel.app`) and Admin (`ruvlora-admin.vercel.app`) live on Vercel HTTPS with zero runtime, hydration, or console errors
- [ ] Security headers, `X-Robots-Tag: noindex` on admin, Turnstile hardening in repo, and secret isolation verified
- [ ] Automated CI/CD and documented instant rollback ready for ongoing releases and client demos
