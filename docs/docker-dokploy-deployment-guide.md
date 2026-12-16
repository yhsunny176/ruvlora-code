# Docker & Dokploy VPS Deployment Guide for Beginners

This guide gives you an end-to-end, copy-paste-ready deployment strategy for deploying your multi-brand perfume e-commerce monorepo to a VPS (Hetzner, DigitalOcean, Contabo, etc.) using **Dokploy** and **Docker Compose**.

---

## 1. High-Level Concept (What Dokploy and Docker Do)

- **Docker:** Packages your code, Node.js runtime, and dependencies into lightweight, standalone "containers" so it behaves identically on your computer and the production server.
- **Dokploy:** An open-source, lightweight alternative to Vercel/Coolify that runs on your VPS. It provides a visual dashboard to manage Docker containers, SSL certificates (Let's Encrypt), domain routing, environment variables, and automatic GitHub deployments.

---

## 2. Monorepo Docker Architecture

In this monorepo, we have 3 deployable applications:

1. `frontend/web` (Storefront on Next.js 16 - e.g., `yourperfume.com` or `www.yourperfume.com`)
2. `frontend/admin` (Admin Panel on Next.js 16 - e.g., `admin.yourperfume.com`)
3. `backend/api` (Backend on NestJS 12 Fastify - e.g., `api.yourperfume.com`)

External managed services:

- **Database:** Supabase Postgres (managed, hosted in Singapore region).
- **Media / Images:** Cloudflare R2 + custom CDN domain.

---

## 3. Files (the source of truth: read these, not old copies in docs)

| File                                                                   | What it does                                                                                                        |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `backend/api/Dockerfile`                                               | Builds the API, then `pnpm deploy --prod` gives a self-contained `dist` + `node_modules`. Runs `node dist/main.js`. |
| `frontend/web/Dockerfile`, `frontend/admin/Dockerfile`                 | Next.js `output: 'standalone'` build; runs `node frontend/<app>/server.js`.                                         |
| `.dockerignore`                                                        | Keeps every `.env` file (all folders: `**/.env`), build output and docs out of the build.                           |
| `docker-compose.prod.yml`                                              | The 3 services on `dokploy-network`, no host ports, memory limits, log rotation, health checks.                     |
| `.env.example` (root, `backend/api`, `frontend/web`, `frontend/admin`) | Every variable name with a dummy value.                                                                             |

All images: `node:26.13.1-slim`, run as the non-root `node` user, `HEALTHCHECK` on `/health` (api) and `/api/health` (web, admin). Measured sizes: api 513 MB, web 420 MB, admin 429 MB.

**Build-time vs runtime values.** `NEXT_PUBLIC_*` and `API_PROXY_TARGET` are baked into the web/admin images (compose passes them as build args). Changing a domain or the Pixel ID means rebuilding, not restarting. Secrets (`DATABASE_URL`, `AUTH_JWT_SECRET`, `REVALIDATE_SECRET`, `INTERNAL_API_KEY`, `META_CAPI_ACCESS_TOKEN`, ...) are runtime env only and never enter an image.

**Sentry (optional, all off when unset).** Compose vars: `SENTRY_DSN_API`, `SENTRY_DSN_WEB`, `SENTRY_DSN_ADMIN` (one Sentry project each), `SENTRY_ENVIRONMENT` (default `production`), `SENTRY_RELEASE` (git sha). Source maps: set `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT_WEB`, `SENTRY_PROJECT_ADMIN`; the web/admin builds upload their maps and delete the client maps, so they are never served. The token reaches the build as a BuildKit secret, never an image layer. Without it the build skips the upload.

**Migrations are not in the image.** Run `pnpm db:migrate` in `backend/api` against the production `DATABASE_URL` before deploying an image that needs a new migration.

## 4. Building and testing the images locally

Build **one image at a time**. Two Next.js builds in parallel need more than Docker Desktop's default 4 GB and stall the engine. To give Docker more room, set `memory=8GB` in `%UserProfile%\.wslconfig` (`[wsl2]` section) and restart Docker Desktop.

```bash
scripts/docker-local.sh        # builds api, web, admin one by one, then starts them
scripts/docker-local.sh logs   # follow the logs
scripts/docker-local.sh down   # stop everything
```

Open web on http://localhost:3300, admin on http://localhost:3301, API health on http://localhost:4300/health.
`compose.local.yml` (committed, local only) publishes those ports; the VPS uses `docker-compose.prod.yml` alone.

`compose.env` (gitignored, never commit) holds the values: every `${VAR}` in `docker-compose.prod.yml`. Fill it from your local `.env` files with these local-only values: `STOREFRONT_URL`/`NEXT_PUBLIC_SITE_URL=http://localhost:3300`, `ADMIN_URL=http://localhost:3301`, `NEXT_PUBLIC_API_URL=http://localhost:4300`, `META_TRACKING_ENABLED=false`, `TRUST_CF_CONNECTING_IP=false`, Cloudflare's test Turnstile keys (site `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`) and any random 64-hex `INTERNAL_API_KEY`. The API refuses to start if `AUTH_JWT_SECRET` is under 32 characters.

**Why rebuilds are fast.** The Dockerfiles use BuildKit cache mounts: the pnpm package store (`id=pnpm-store`) and each app's Next.js build cache (`id=web-next-cache`, `id=admin-next-cache`) survive between builds. Measured: web's Next build 174 s cold (in parallel) → 25 s rebuilt alone; API image 50 s. The lockfile is copied before the source, so packages are downloaded again only when `pnpm-lock.yaml` changes. Reset the caches with `docker builder prune`.

**Check an image has no secrets:** `docker run --rm --entrypoint sh <image> -c 'find / -xdev -name ".env*" ! -name ".env.example"'` must print nothing.

---

## 5. Step-by-Step Guide to Deploying on VPS with Dokploy

### Step 1: Get a VPS

1. Rent a VPS with Ubuntu 24.04 LTS. Plan recommendation: Singapore region, 4 vCPU / 8 GB RAM (4 GB is the floor), IPv6 on.
2. Point your domain names in Cloudflare DNS (A records to VPS IP):
   - `yourperfume.com` (Storefront)
   - `admin.yourperfume.com` (Admin panel)
   - `api.yourperfume.com` (NestJS Fastify API)

### Step 2: Install Dokploy on your VPS

SSH into your VPS as root:

```bash
ssh root@YOUR_SERVER_IP
```

Run the official Dokploy installation script:

```bash
curl -sSL https://dokploy.com/install.sh | sh
```

Once installed, open `http://YOUR_SERVER_IP:3000` in your browser and create your admin account.

### Step 2b: Firewall (before any real traffic)

Only Cloudflare may reach ports 80/443; the Dokploy dashboard (3000) and SSH only from your own IP. Allow each range from https://www.cloudflare.com/ips/ :

```bash
ufw default deny incoming
ufw allow from YOUR_IP to any port 22,3000 proto tcp
for ip in $(curl -s https://www.cloudflare.com/ips-v4) $(curl -s https://www.cloudflare.com/ips-v6); do
  ufw allow from $ip to any port 80,443 proto tcp
done
ufw enable
```

Docker can bypass ufw for **published** ports; the compose file publishes none, so Traefik's 80/443 are the only way in. Only after this, set `TRUST_CF_CONNECTING_IP=true` (see `tasks/plan-production-readiness.md`, "VPS go-live reminders").

### Step 3: Add the Project in Dokploy

1. In Dokploy, click **Projects** → **Create Project** (`perfume-ecommerce`).
2. You can either deploy using:
   - **Compose (use this):** **Create Service** → **Compose**, connect the GitHub repo, compose path `docker-compose.prod.yml`.
3. Fill in the variables in the **Environment** tab; names and dummy values are in the `.env.example` files. Generate `INTERNAL_API_KEY` with `openssl rand -hex 32` (one value, used by api and web).

### Step 4: Configure Domains & SSL (Traefik does this automatically)

In Dokploy:

1. For `web`: Set Domain to `yourperfume.com`, container port `3000`, enable HTTPS.
2. For `admin`: Set Domain to `admin.yourperfume.com`, container port `3001`, enable HTTPS.
3. For `api`: Set Domain to `api.yourperfume.com`, container port `4000`, enable HTTPS.

### Step 5: Deploy

Run `pnpm db:migrate` against the production DB if the release has a migration, then click **Deploy**. Dokploy clones the repo, builds the images, starts the containers and issues the certificates. In Cloudflare use SSL mode **Full (strict)**.
