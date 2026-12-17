# syntax=docker/dockerfile:1
# NestJS API image. Build from the repo root:
#   docker build -f backend/api/Dockerfile -t ruvlora-api .
# Runtime env (DATABASE_URL, AUTH_JWT_SECRET, ...) is passed at `docker run`, never baked in.
# Migrations are not run here: apply them with `pnpm db:migrate` before rolling out a new image.

FROM node:26.13.1-slim AS base
RUN npm install -g pnpm@12.21.0
WORKDIR /repo

FROM base AS build
# Lockfile first, so dependency downloads stay cached until it changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Cache mounts keep the pnpm store (and Next's build cache) between builds: rebuilds skip
# re-downloading packages and recompiling unchanged code.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm fetch --store-dir /pnpm/store
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --offline --frozen-lockfile --store-dir /pnpm/store --filter "@ruvlora/api..."
RUN pnpm --filter "@ruvlora/api..." run build
# Self-contained folder: dist + production node_modules, workspace packages copied in.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @ruvlora/api deploy --prod --store-dir /pnpm/store /out

FROM node:26.13.1-slim AS runner
ENV NODE_ENV=production \
    PORT=4000
WORKDIR /app
COPY --from=build --chown=node:node /out/package.json ./package.json
COPY --from=build --chown=node:node /out/node_modules ./node_modules
COPY --from=build --chown=node:node /out/dist ./dist
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "dist/main.js"]
