# Ruvlora Vercel CI/CD & Rollback Runbook

Operational reference for deploying `@ruvlora/web` and `@ruvlora/admin` to Vercel via GitHub Actions, enforcing branch/environment protection, executing instant rollbacks, and completing post-demo production wiring.

---

## 1. Deployment Architecture

| Component   | Package / Path                      | Target Host                      | Domain (Current)                   | Runtime                  |
| ----------- | ----------------------------------- | -------------------------------- | ---------------------------------- | ------------------------ |
| Storefront  | `@ruvlora/web` (`frontend/web`)     | Vercel (`ruvlora-web`)           | `https://ruvlora-web.vercel.app`   | Next.js 16 · Node `26.x` |
| Admin Desk  | `@ruvlora/admin` (`frontend/admin`) | Vercel (`ruvlora-admin`)         | `https://ruvlora-admin.vercel.app` | Next.js 16 · Node `26.x` |
| Backend API | `@ruvlora/api` (`backend/api`)      | VPS / Docker (Dokploy, deferred) | Deferred                           | NestJS 12 + Fastify      |

- **Single Deployment Authority:** Native Vercel Git auto-deploys are disabled (`"git": { "deploymentEnabled": false }` in `frontend/web/vercel.json` and `frontend/admin/vercel.json`). All Preview and Production deployments run strictly through `.github/workflows/deploy.yml` using `vercel pull` → `vercel build` → `vercel deploy --prebuilt`.
- **Package Manager:** `pnpm@12.21.0` with `pnpm install --frozen-lockfile`.

---

## 2. Secret Isolation Matrix

| Scope                         | Allowed Variables                                                                                                                                                                                                                        | Never Allowed Here                     |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **VPS `backend/api` only**    | `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET_NAME`, `CLOUDFLARE_R2_PUBLIC_DOMAIN` | N/A                                    |
| **Vercel `ruvlora-web`**      | Optional in demo mode: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_MEDIA_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; server-only: `REVALIDATE_SECRET`                                                                        | All backend-only secrets above         |
| **Vercel `ruvlora-admin`**    | Optional in demo mode: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_MEDIA_URL`                                                                                                       | All backend-only secrets above         |
| **GitHub Repository Secrets** | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_WEB_PROJECT_ID`, `VERCEL_ADMIN_PROJECT_ID`                                                                                                                                                      | Database, R2, or Turnstile secret keys |

---

## 3. GitHub Branch Protection & Environment Gates (Task V10)

### 3.1 `main` Branch Protection (`Settings → Branches → Add branch protection rule`)

- **Branch name pattern:** `main`
- **Require a pull request before merging:** Enabled
  - Require approvals: `1` _(solo-owner repos may toggle "Do not require approvals" temporarily when merging solo PRs, or approve via a second maintainer; keep PR requirement enabled so direct pushes are blocked)_
  - Dismiss stale pull request approvals when new commits are pushed: Enabled
- **Require status checks to pass before merging:** Enabled
  - Require branches to be up to date before merging: Enabled
  - Required status checks:
    - `Lint & Style Gate`
    - `TypeScript 6.0 Strict Typecheck Gate`
    - `Unit & Integration Test Suite`
    - `Secret, Env Leak & Dependency Security Gate`
    - `Monorepo Build Gate (Web, Admin, API)`
- **Do not allow bypassing the above settings:** Enabled (recommended)
- **Allow force pushes:** Disabled
- **Allow deletions:** Disabled

### 3.2 `dev` Branch Protection (`Settings → Branches → Add branch protection rule`)

- **Branch name pattern:** `dev`
- **Require status checks to pass before merging:** Enabled
  - Required status checks: same 5 CI & Security Gate checks listed above
- **Allow force pushes:** Disabled
- **Allow deletions:** Disabled

### 3.3 `production` GitHub Environment (`Settings → Environments → New environment`)

- **Environment name:** `production` _(must match `environment.name: production` in `.github/workflows/deploy.yml`)_
- **Deployment protection rules:**
  - **Required reviewers:** Add repository owner (`yhsunny176`) so every Production deploy pauses for manual approval.
- **Deployment branches and tags:** **Selected branches and tags** → add rule `main` only.

---

## 4. Release & Post-Deploy Verification Flow

1. **Preview (`dev` / Pull Requests):**
   - Pushing to `dev` or opening a PR targeting `dev`/`main` runs `.github/workflows/ci.yml` (`lint`, `typecheck`, `test`, `security-scan`, `build`).
   - On success, `deploy-preview` builds and deploys prebuilt Preview bundles for `web` and `admin`, then runs `scripts/verify-deployment.mjs`.
2. **Production (`main`):**
   - Merging a PR from `dev` into `main` triggers `.github/workflows/deploy.yml`.
   - After `ci-gate` passes, `deploy-production` pauses at the `production` Environment approval gate.
   - Once approved, both `ruvlora-web` and `ruvlora-admin` deploy with `--prod` and `concurrency.cancel-in-progress: false`.
3. **Manual Smoke Check Command:**
   ```bash
   node scripts/verify-deployment.mjs --app=web --url="https://ruvlora-web.vercel.app"
   node scripts/verify-deployment.mjs --app=admin --url="https://ruvlora-admin.vercel.app"
   ```
   Verifies HTTP `200` on `/` and `/api/health`, `Cache-Control: no-store`, `{"status":"ok","app":"web"|"admin"}`, `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `X-Robots-Tag: noindex` on `ruvlora-admin`.

---

## 5. Instant Rollback Procedure (Task V11)

Use any of the three methods below if a Production deployment exhibits an issue:

- **Option A — Vercel Dashboard Instant Rollback (Fastest, `< 30s`):**
  1. Open Vercel → project (`ruvlora-web` or `ruvlora-admin`) → **Deployments**.
  2. Locate the last known healthy **Production** deployment.
  3. Open `...` → **Instant Rollback** (or **Promote to Production**) to switch production traffic immediately without rebuilding.
- **Option B — Vercel CLI Rollback:**
  ```bash
  # Run from frontend/web or frontend/admin after `vercel pull --environment=production`
  npx vercel rollback --yes --token="$VERCEL_TOKEN"
  ```
- **Option C — Git Revert via PR to `main` (Permanent Fix):**
  1. Create a revert branch from `main` (`git revert <bad-sha>`), open a PR to `main`, and let `CI Quality Gate` pass.
  2. Merge and approve the `production` gate in `.github/workflows/deploy.yml` so Git state and Vercel Production stay synchronized.

After any rollback, run `node scripts/verify-deployment.mjs` against the live URL to confirm health and headers.

---

## 6. Deferred Post-Demo Cutover Checklist

When transitioning from the client demo (`*.vercel.app`) to full live production:

1. **Deploy `backend/api` on VPS / Dokploy** with PostgreSQL, Redis, Cloudflare R2, and Turnstile secrets configured in Dokploy (never in Vercel).
2. **Wire API CORS & Turnstile:** Set `STOREFRONT_URL`, `ADMIN_URL`, and `CORS_PREVIEW_ORIGINS` in `backend/api` so production `NODE_ENV=production` enforces strict allowlisted origins and live Turnstile verification.
3. **Configure Live Frontend Env Vars in Vercel:**
   - `ruvlora-web`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_MEDIA_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `REVALIDATE_SECRET`.
   - `ruvlora-admin`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_MEDIA_URL`.
4. **Harden `ruvlora-admin` Access:** Enable **Vercel Deployment Protection** and complete **Supabase TOTP MFA** authentication before any real customer/order data is stored.
5. **Custom Domain DNS:** Bind `ruvlora.com` → `ruvlora-web` and `admin.ruvlora.com` → `ruvlora-admin` in Vercel Domains and update `NEXT_PUBLIC_SITE_URL` / `STOREFRONT_URL` / `ADMIN_URL` accordingly.
