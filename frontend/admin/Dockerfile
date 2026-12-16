# syntax=docker/dockerfile:1
# Admin panel image. Build from the repo root:
#   docker build -f frontend/admin/Dockerfile --build-arg NEXT_PUBLIC_API_URL=... -t ruvlora-admin .
# NEXT_PUBLIC_* and API_PROXY_TARGET are fixed at build time (Next inlines them and bakes the
# /api/v1 rewrite), so they are build args. It has no server secrets.

FROM node:26.13.1-slim AS base
RUN npm install -g pnpm@12.21.0
WORKDIR /repo

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Cache mounts keep the pnpm store (and Next's build cache) between builds: rebuilds skip
# re-downloading packages and recompiling unchanged code.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm fetch --store-dir /pnpm/store
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --offline --frozen-lockfile --store-dir /pnpm/store --filter "@ruvlora/admin..."
ARG API_PROXY_TARGET \
    NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_STOREFRONT_URL \
    NEXT_PUBLIC_MEDIA_URL \
    NEXT_PUBLIC_STORE_EMAIL \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY \
    NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_GLITCHTIP_DSN \
    NEXT_PUBLIC_GLITCHTIP_ENVIRONMENT \
    GLITCHTIP_URL \
    GLITCHTIP_ORG \
    GLITCHTIP_PROJECT \
    GLITCHTIP_RELEASE
ENV NEXT_TELEMETRY_DISABLED=1
# Optional secret: uploads source maps to GlitchTip (then deletes the client maps). Absent = no upload.
RUN --mount=type=secret,id=glitchtip_auth_token,env=GLITCHTIP_AUTH_TOKEN \
    --mount=type=cache,id=admin-next-cache,target=/repo/frontend/admin/.next/cache \
    pnpm --filter "@ruvlora/admin..." run build

FROM node:26.13.1-slim AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3001
WORKDIR /app
COPY --from=build --chown=node:node /repo/frontend/admin/.next/standalone ./
COPY --from=build --chown=node:node /repo/frontend/admin/.next/static ./frontend/admin/.next/static
COPY --from=build --chown=node:node /repo/frontend/admin/public ./frontend/admin/public
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "frontend/admin/server.js"]
