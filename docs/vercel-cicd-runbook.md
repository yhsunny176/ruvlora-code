# Ruvlora Vercel CI/CD & Rollback Runbook

Operational reference for deploying `@ruvlora/web`, `@ruvlora/admin` and (staging) `@ruvlora/api` to Vercel via GitHub Actions, enforcing branch/environment protection, executing instant rollbacks, and completing post-demo production wiring.

---

## 1. Deployment Architecture

| Component   | Package / Path                      | Target Host                                            | Domain (Current)                           | Runtime                  |
| ----------- | ----------------------------------- | ------------------------------------------------------ | ------------------------------------------ | ------------------------ |
| Storefront  | `@ruvlora/web` (`frontend/web`)     | Vercel (`ruvlora-web`)                                 | `https://ruvlora-web.vercel.app`           | Next.js 16 · Node `26.x` |
| Admin Desk  | `@ruvlora/admin` (`frontend/admin`) | Vercel (`ruvlora-admin`)                               | `https://ruvlora-admin.vercel.app`         | Next.js 16 · Node `26.x` |
| Backend API | `@ruvlora/api` (`backend/api`)      | Vercel (`ruvlora-api`) staging; VPS / Dokploy for live | `https://ruvlora-api.vercel.app` (staging) | NestJS 12 + Fastify      |

- **Single Deployment Authority:** Native Vercel Git auto-deploys are disabled (`"git": { "deploymentEnabled": false }` in `frontend/web/vercel.json` and `frontend/admin/vercel.json`). All Preview and Production deployments run strictly through `.github/workflows/deploy.yml` using `vercel pull` → `vercel build` → `vercel deploy --prebuilt`.
- **Package Manager:** `pnpm@12.21.0` with `pnpm install --frozen-lockfile`.

---

## 2. Secret Isolation Matrix

| Scope                         | Allowed Variables                                                                                                                                                                                                                        | Never Allowed Here                     |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **VPS `backend/api` only**    | `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET_NAME`, `CLOUDFLARE_R2_PUBLIC_DOMAIN` | N/A                                    |
| **Vercel `ruvlora-web`**      | Optional in demo mode: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_MEDIA_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; server-only: `REVALIDATE_SECRET`                                                                        | All backend-only secrets above         |
| **Vercel `ruvlora-admin`**    | Optional in demo mode: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_MEDIA_URL`                                                                                                       | All backend-only secrets above         |
| **GitHub Repository Secrets** | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_WEB_PROJECT_ID`, `VERCEL_ADMIN_PROJECT_ID`, `VERCEL_API_PROJECT_ID`                                                                                                                             | Database, R2, or Turnstile secret keys |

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

---

## 7. Staging: Backend API on Vercel (`ruvlora-api`)

Full-stack staging on Vercel before the VPS move. The API runs as one serverless function: `backend/api/api/index.js` loads `dist-vercel/vercel-entry.js`, a single CommonJS bundle of `dist/vercel-entry.js`. `src/main.ts` stays the entry for Docker / Dokploy. The deploy workflow builds and verifies `api` with `web` and `admin`; verification calls `GET /health`, which must report the database `up`.

**A. Create the project (Vercel dashboard)**

1. Add New → Project → import the GitHub repo → name `ruvlora-api`.
2. Root Directory `backend/api`; Framework Preset **Other**; Node `26.x`. Install and build commands come from `backend/api/vercel.json`, so leave them empty.
3. Settings → Git: leave auto-deploy off. `vercel.json` already sets `deploymentEnabled: false`, and GitHub Actions deploys.
4. Settings → Deployment Protection. Previews are protected by default, which sends the deploy check to the Vercel login page. Either:
   - **Keep protection (current setup):** enable **Protection Bypass for Automation**, then add its secret to GitHub as `VERCEL_AUTOMATION_BYPASS_SECRET`. The verify step sends it in the `x-vercel-protection-bypass` header. Standard Protection leaves the production domain public, so the frontends can still reach `https://ruvlora-api.vercel.app`.
   - **Or turn Vercel Authentication off.** The API enforces its own auth and CORS.
5. Copy the Project ID (Settings → General) for step D.

**B. Environment variables on `ruvlora-api`** (Production and Preview)

The full list with dummy values and Vercel notes is in `backend/api/.env.example`.

Keep **separate entries per environment**; never tick Production and Preview on one entry. Production holds the real values. Preview uses the **dev** values from `backend/api/.env` (dev Supabase on the 6543 pooler, `ruvlora-media-dev` bucket, its own secrets), so a preview build never touches production data. Mark secrets **Sensitive**. Variables are attached when a deployment is created, so redeploy after changing them; re-running an old GitHub job also redeploys old code.

| Variable                                                                                                                                                                                                              | Value                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                                                                                                                                                                            | `production`                                                                                 |
| `DATABASE_URL`                                                                                                                                                                                                        | Supabase **Transaction Pooler** URI, port **6543** (Supabase → Connect → Transaction pooler) |
| `DB_POOL_MAX`                                                                                                                                                                                                         | `3` (optional; 3 is already the default on Vercel)                                           |
| `STOREFRONT_URL`                                                                                                                                                                                                      | `https://ruvlora-web.vercel.app`                                                             |
| `ADMIN_URL`                                                                                                                                                                                                           | `https://ruvlora-admin.vercel.app`                                                           |
| `CORS_PREVIEW_ORIGINS`                                                                                                                                                                                                | `https://ruvlora-web-*.vercel.app,https://ruvlora-admin-*.vercel.app` (preview deployments)  |
| `REVALIDATE_SECRET`                                                                                                                                                                                                   | same value as on `ruvlora-web`                                                               |
| `AUTH_JWT_SECRET`, `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, `BREVO_API_KEY` or `RESEND_API_KEY`, `AUTH_EMAIL_FROM`, `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, all `CLOUDFLARE_R2_*` | same as `backend/api/.env` (`CLOUDFLARE_R2_PUBLIC_DOMAIN` is hostname-only)                  |

**C. Point the frontends at the API** (then redeploy both; `NEXT_PUBLIC_*` values are baked in at build time)

| Project         | Variable              | Value                            |
| --------------- | --------------------- | -------------------------------- |
| `ruvlora-web`   | `NEXT_PUBLIC_API_URL` | `https://ruvlora-api.vercel.app` |
| `ruvlora-web`   | `REVALIDATE_SECRET`   | same as the API                  |
| `ruvlora-admin` | `NEXT_PUBLIC_API_URL` | `https://ruvlora-api.vercel.app` |

Browsers never call the API address directly. Both apps send browser requests to their own `/api/v1/*`, and Next.js forwards them to `NEXT_PUBLIC_API_URL` (or `API_PROXY_TARGET`). That keeps auth cookies first-party: every `*.vercel.app` subdomain is a separate site to browsers. Server-side fetches (for example `/shop`) go straight to the API.

**D. GitHub repository secret:** add `VERCEL_API_PROJECT_ID` = the Project ID from A.5. `VERCEL_TOKEN` and `VERCEL_ORG_ID` are reused. Add `VERCEL_AUTOMATION_BYPASS_SECRET` if previews stay protected (A.4).

**D2. Production database migrations (automatic):** a push to `main` runs the `migrate-production` job (`pnpm --filter @ruvlora/api db:migrate`) before any production app deploys; if it fails, nothing deploys. It needs the GitHub **environment** secret `MIGRATION_DATABASE_URL` on the `production` environment (Settings → Environments → production): the production Supabase **Session pooler** URI, port 5432 (GitHub runners can't reach the IPv6-only direct host). Keep migrations additive so the old code still running during deploy works on the new schema.

**E. Verify**

```bash
node scripts/verify-deployment.mjs --app=api --url="https://ruvlora-api.vercel.app"
```

Then open `https://ruvlora-web.vercel.app/shop`, publish a product in admin, and confirm it appears.

**Why `vercel.json` looks like this:** `framework: null` (Other) stops Vercel from auto-detecting NestJS and re-type-checking `src/` with its own settings. With no framework, Vercel expects a non-empty static output folder, so `backend/api/public/` holds only a `robots.txt` that blocks indexing (`outputDirectory: "public"`); every other path goes to `api/index.js`. Never point `outputDirectory` at `dist`: that would publish the compiled server code as downloadable files.

**Why the API is bundled:** NestJS 12 ships only as ES modules, and `nest build` emits CommonJS that loads them with `require()`. Node 26 supports that locally, but Vercel's function launcher does not, so the unbundled output crashed at startup with `ERR_REQUIRE_ESM` (HTTP 500 `FUNCTION_INVOCATION_FAILED`) even on the `nodejs26.x` runtime. `pnpm --filter @ruvlora/api build:vercel` (run by the `vercel.json` build command) bundles everything with tsup (`tsup.vercel.config.ts`) except native and optional packages such as `sharp`, then loads the bundle with `--no-experimental-require-module` and fails the build if anything still needs require(esm). If you add a dependency NestJS only loads optionally, add it to `RUNTIME_PACKAGES` in that config. `engines.node` stays pinned to `26.x`.

**Known staging limits (not a problem on the VPS):** cold starts make the first request after idle slow. Function time limit is 10 s on Hobby. Request bodies are capped at about 4.5 MB, so image uploads larger than that fail on staging (the API allows 20 MB; see ADR-003). `sharp` (image processing) loads only on upload. Vercel's bundler can miss its platform binary, in which case uploads return 503 _Image processing is not available on this server_ while the rest of the API works. The VPS is unaffected.

**Image conversion on the VPS:** uploads are converted to WebP by sharp in the API process. `MEDIA_ENCODE_CONCURRENCY` (default CPU cores - 1, at most 3) caps simultaneous encodes; each holds one decoded image in memory (about 48 MB at 12 MP, up to about 160 MB at the 40 MP limit), so on a 2 GB VPS keep it at 2. A 12 MP photo takes roughly 2 s per core. Unsaved bulk-converter drafts are deleted automatically after 24 hours.
