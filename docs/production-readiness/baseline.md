# Production Readiness — Baseline (PR-01, 2026-12-15)

Commit `45f1d6c` on `dev`, Windows dev machine, Node 26.13.1, pnpm 12.21.0.

## Gates

| Gate                                        | Result                                                                                | Duration |
| ------------------------------------------- | ------------------------------------------------------------------------------------- | -------- |
| `pnpm ci:check` (lint typecheck test build) | 16/16 Turbo tasks green, 0 cached                                                     | 4m50s    |
| API tests (Jest)                            | 958/958, 77 suites                                                                    |          |
| Web tests (Vitest)                          | 353/353, 61 files                                                                     |          |
| Admin tests (Vitest)                        | 525/525, 68 files                                                                     |          |
| Shared tests (Vitest)                       | 199/199, 25 files                                                                     |          |
| E2E (Playwright, prod builds)               | 4/4 (header search 2, order journey 2)                                                | 21.5s    |
| `pnpm audit --prod`                         | 3 vulns: 2 moderate (`uuid`, `glob` via admin `exceljs`), 1 low (`minimatch`, eslint) |          |

E2E setup: `next start` web :3100 / admin :3101, API `dist/main.js` on :4100 with
`NODE_ENV=production DB_POOL_MAX=4 ADMIN_URL=http://localhost:3101 STOREFRONT_URL=http://localhost:3100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA`,
then `E2E_WEB_URL=http://localhost:3100 E2E_ADMIN_URL=http://localhost:3101 E2E_API_URL=http://localhost:4100 pnpm --filter @ruvlora/web exec playwright test`.
Gotcha: the API **must** run with `NODE_ENV=production` against prod builds. The prod admin only reads `__Host-` cookies, and a dev-mode API sets plain cookie names, so the admin step loops back to `/login`. A first run that hit this left one orphan dev-DB order, `RL-20261215-Y1YJ`.

## Performance (prod build on localhost, mobile 412x823, Slow 4G, 4x CPU, cold cache)

Chrome DevTools traces. The MCP Lighthouse run leaves out the Performance score, so PR-02/PR-13 should get it from the Lighthouse CLI.

| Page                                                   | LCP     | CLS  | Main LCP cost                                                     |
| ------------------------------------------------------ | ------- | ---- | ----------------------------------------------------------------- |
| `/`                                                    | 7295 ms | 0.00 | Hero image load 6.6 s (~250 kB could be saved)                    |
| `/product/lattafa-khamrah-qahwa-edp-for-men-and-women` | 2453 ms | 0.00 | Image load 1.45 s, render delay 395 ms                            |
| `/checkout?buyNow=…`                                   | 4937 ms | 0.00 | Render delay 4.4 s (client-rendered), render-blocking CSS ~1.05 s |

Common: render-blocking CSS (~1.05 s FCP), ~25-30 kB legacy JS polyfills. TTFB ~570 ms is the throttled RTT, not the server.

Lighthouse mobile `/` (no Performance): Accessibility 97, Best Practices 73, SEO 100.
Failures: 32 contrast nodes (editorial scroll-reveal words `#9e9d99` on `#fdfdfd`, 2.66:1), console errors, one third-party cookie, Issues panel entries.

## Console errors (every storefront page, guest)

One `401` and one `403` failed resource load on every page. Expected guest probes or real bugs: triage in PR-13 (zero console errors target).
