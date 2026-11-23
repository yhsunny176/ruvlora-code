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

## 3. Production Docker Compose Configuration

The following `docker-compose.prod.yml` defines the services for Dokploy or direct Docker deployment:

```yaml
version: '3.8'

networks:
  dokploy-network:
    external: true

services:
  api:
    build:
      context: .
      dockerfile: backend/api/Dockerfile
    container_name: perfume-api
    restart: unless-stopped
    environment:
      - NODE_ENV=production
      - PORT=4000
      - DATABASE_URL=${DATABASE_URL}
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
      - SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
      - CLOUDFLARE_R2_ACCOUNT_ID=${CLOUDFLARE_R2_ACCOUNT_ID}
      - CLOUDFLARE_R2_ACCESS_KEY_ID=${CLOUDFLARE_R2_ACCESS_KEY_ID}
      - CLOUDFLARE_R2_SECRET_ACCESS_KEY=${CLOUDFLARE_R2_SECRET_ACCESS_KEY}
      - CLOUDFLARE_R2_BUCKET_NAME=${CLOUDFLARE_R2_BUCKET_NAME}
      - CLOUDFLARE_R2_PUBLIC_DOMAIN=${CLOUDFLARE_R2_PUBLIC_DOMAIN}
      - CLOUDFLARE_TURNSTILE_SECRET_KEY=${CLOUDFLARE_TURNSTILE_SECRET_KEY}
      - ADMIN_FRONTEND_URL=https://admin.yourperfume.com
      - STOREFRONT_URL=https://yourperfume.com
    networks:
      - dokploy-network
    ports:
      - '4000:4000'

  web:
    build:
      context: .
      dockerfile: frontend/web/Dockerfile
      args:
        - NEXT_PUBLIC_API_URL=https://api.yourperfume.com
        - NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL}
        - NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY}
        - NEXT_PUBLIC_TURNSTILE_SITE_KEY=${NEXT_PUBLIC_TURNSTILE_SITE_KEY}
        - NEXT_PUBLIC_IMAGE_DOMAIN=${CLOUDFLARE_R2_PUBLIC_DOMAIN}
    container_name: perfume-web
    restart: unless-stopped
    environment:
      - NODE_ENV=production
      - PORT=3000
    depends_on:
      - api
    networks:
      - dokploy-network
    ports:
      - '3000:3000'

  admin:
    build:
      context: .
      dockerfile: frontend/admin/Dockerfile
      args:
        - NEXT_PUBLIC_API_URL=https://api.yourperfume.com
        - NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL}
        - NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY}
        - NEXT_PUBLIC_IMAGE_DOMAIN=${CLOUDFLARE_R2_PUBLIC_DOMAIN}
    container_name: perfume-admin
    restart: unless-stopped
    environment:
      - NODE_ENV=production
      - PORT=3001
    depends_on:
      - api
    networks:
      - dokploy-network
    ports:
      - '3001:3001'
```

---

## 4. Multi-Stage Dockerfile Templates

### A. Next.js 16 Standalone Dockerfile (`frontend/web/Dockerfile` & `frontend/admin/Dockerfile`)

Using Next.js `output: 'standalone'` creates a minimal production image (~120MB instead of 1.5GB):

```dockerfile
# Stage 1: Pruning monorepo with turbo
FROM node:26-alpine AS pruner
RUN apk add --no-cache libc6-compat
WORKDIR /app
RUN npm install -g turbo
COPY . .
# Prune for specific app (e.g., frontend/web or frontend/admin)
RUN turbo prune web --docker

# Stage 2: Install dependencies
FROM node:26-alpine AS installer
RUN apk add --no-cache libc6-compat
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Stage 3: Build application
COPY --from=pruner /app/out/full/ .
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ARG NEXT_PUBLIC_IMAGE_DOMAIN
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_IMAGE_DOMAIN=$NEXT_PUBLIC_IMAGE_DOMAIN
RUN pnpm turbo run build --filter=web...

# Stage 4: Production runner
FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=installer /app/frontend/web/public ./frontend/web/public
COPY --from=installer --chown=nextjs:nodejs /app/frontend/web/.next/standalone ./
COPY --from=installer --chown=nextjs:nodejs /app/frontend/web/.next/static ./frontend/web/.next/static
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
CMD ["node", "frontend/web/server.js"]
```

### B. NestJS Fastify API Dockerfile (`backend/api/Dockerfile`)

```dockerfile
FROM node:26-alpine AS pruner
RUN apk add --no-cache libc6-compat
WORKDIR /app
RUN npm install -g turbo
COPY . .
RUN turbo prune api --docker

FROM node:26-alpine AS installer
RUN apk add --no-cache libc6-compat
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm turbo run build --filter=api...

FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nestjs
COPY --from=installer --chown=nestjs:nodejs /app/backend/api/dist ./backend/api/dist
COPY --from=installer --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=installer --chown=nestjs:nodejs /app/backend/api/package.json ./backend/api/package.json
USER nestjs
EXPOSE 4000
ENV PORT=4000
CMD ["node", "backend/api/dist/main.js"]
```

---

## 5. Step-by-Step Guide to Deploying on VPS with Dokploy

### Step 1: Get a VPS

1. Rent a VPS with Ubuntu 24.04 LTS (recommended: 4GB RAM, 2 vCPUs, e.g., Hetzner CPX21 or DigitalOcean 4GB).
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

### Step 3: Add the Project in Dokploy

1. In Dokploy, click **Projects** → **Create Project** (`perfume-ecommerce`).
2. You can either deploy using:
   - **Method A (Compose):** Click **Create Service** → **Compose**. Paste the `docker-compose.prod.yml` content and connect your GitHub repo.
   - **Method B (Separate Services):** Add 3 Application services: `web`, `admin`, and `api`, each pointing to their respective Dockerfile (`frontend/web/Dockerfile`, `frontend/admin/Dockerfile`, `backend/api/Dockerfile`).
3. Fill in Environment Variables in Dokploy UI under the **Environment** tab.

### Step 4: Configure Domains & SSL (Traefik does this automatically)

In Dokploy:

1. For `web`: Set Domain to `yourperfume.com`, container port `3000`, enable HTTPS (Let's Encrypt).
2. For `admin`: Set Domain to `admin.yourperfume.com`, container port `3001`, enable HTTPS.
3. For `api`: Set Domain to `api.yourperfume.com`, container port `4000`, enable HTTPS.

### Step 5: Deploy

Click **Deploy**! Dokploy will clone the GitHub repository, build the Docker images using the multi-stage caching, start the containers, and issue free SSL certificates automatically.
