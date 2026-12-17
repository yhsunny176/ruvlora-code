#!/usr/bin/env bash
# Build and run the production Docker stack on this machine.
# Needs compose.env (gitignored; your values) in the repo root. Ports: web 3300, admin 3301, api 4300.
# Usage: scripts/docker-local.sh [up|down|logs]   (default: up)
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f compose.env ] || { echo "compose.env missing: see docs/docker-dokploy-deployment-guide.md section 4"; exit 1; }
C=(docker compose -p ruvlora-local --env-file compose.env -f docker-compose.prod.yml -f compose.local.yml)
case "${1:-up}" in
  up)
    docker network inspect dokploy-network >/dev/null 2>&1 || docker network create dokploy-network
    # One image at a time: two Next.js builds in parallel stall Docker Desktop's default memory.
    for s in api web admin; do "${C[@]}" build "$s"; done
    "${C[@]}" up -d --no-build
    echo "web http://localhost:3300  admin http://localhost:3301  api http://localhost:4300/health"
    ;;
  down) "${C[@]}" down ;;
  logs) "${C[@]}" logs -f --tail=100 ;;
  *) echo "usage: $0 [up|down|logs]"; exit 1 ;;
esac
