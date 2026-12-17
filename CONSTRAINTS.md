# Constraints

Last reviewed: 2026-12-15 by the owner (PR-02 interview). Baseline numbers: `docs/production-readiness/baseline.md`.

Read this before writing code. Do not weaken it to make a change pass: loosening a number, adding an exception or removing a check needs the owner's approval in its own commit.

## Floor (always enforced)

- No new suppressions: `@ts-ignore`, `@ts-expect-error` without a reason, `eslint-disable`, `istanbul ignore`, `gitleaks:allow`
- No stubs: `throw new Error('Not implemented')`, empty `catch {}`, `TODO` in place of an implementation
- No skipped (`.skip`, `.only`) or deleted tests without a reason in the commit message
- No secrets in source (test fixtures build fake keys at runtime, e.g. `'x'.repeat(24)`)
- Never `--no-verify`

## Block a merge (owner: block the basics from day one)

| Dimension     | Rule                                                              | Why this number                      | Checked by                                                                | Runs at             |
| ------------- | ----------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------- | ------------------- |
| Tests         | 100% pass, all workspaces                                         | A red suite means nothing is proven  | `pnpm test`                                                               | pre-push habit, CI  |
| Types         | Zero errors                                                       | Strict TS is the cheapest bug filter | `pnpm typecheck`                                                          | task end, CI        |
| Lint / format | Zero errors                                                       | One style, no review noise           | `pnpm lint`; lint-staged on commit                                        | commit, CI          |
| Build         | All 3 apps build                                                  | A broken build cannot deploy         | `pnpm turbo run build`                                                    | CI                  |
| Secrets       | No findings                                                       | A leaked key is a breach             | Gitleaks (`gitleaks/gitleaks-action`)                                     | CI                  |
| Dependencies  | No High or Critical                                               | Below High is mostly noise (owner)   | `pnpm audit --audit-level=high`                                           | CI                  |
| E2E journeys  | Order journey, header search and PDP variants pass on prod builds | The money path must work end to end  | `pnpm --filter @ruvlora/web exec playwright test` (recipe in baseline.md) | before each release |

## Budgets (owner: warn for the first 2 weeks after each check is wired, then block)

Storefront, mobile profile (412x823, Slow 4G, 4x CPU), prod build. Pages: `/`, a product page, `/shop`, `/checkout`.

| Dimension              | Rule                                                                                       | Why this number                                                         | Today                                                                                                     | Checked by                                               | Status           |
| ---------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------- |
| LCP                    | ≤ 2500 ms                                                                                  | Google Core Web Vitals "good" (owner)                                   | `/` 7295, PDP 2453, checkout 4937                                                                         | Lighthouse CLI, JSON `largest-contentful-paint`          | wired in PR-13   |
| CLS                    | ≤ 0.1                                                                                      | Core Web Vitals "good"                                                  | 0.00 on all 3                                                                                             | Lighthouse CLI `cumulative-layout-shift`                 | wired in PR-13   |
| INP                    | ≤ 200 ms                                                                                   | Core Web Vitals "good"                                                  | not measured                                                                                              | DevTools trace with interaction; field data after launch | PR-13            |
| Lighthouse Performance | ≥ 90                                                                                       | Pairs with "good" vitals; 95 was the stricter option the owner declined | not measured                                                                                              | Lighthouse CLI `categories.performance.score`            | PR-13            |
| Accessibility          | Zero critical/serious axe violations, Lighthouse A11y ≥ 95, except the table below         | WCAG 2.2 AA is the target; moderate/minor are debatable                 | PR-15: axe 0 serious outside E1 on 14 pages; LH `/` 100, shop 96, PDP 97, cart 96, checkout 95, policy 96 | Lighthouse a11y (axe) + axe-core on prod builds          | PR-15 done       |
| First-load JS          | Must not grow from the PR-13 measurement (ratchet, 0.5% tolerance)                         | No agreed number; hold the line instead                                 | not measured                                                                                              | `next build` route sizes                                 | PR-13 records it |
| API latency            | p95 ≤ 500 ms reads, p95 ≤ 1000 ms order placement, at ~100 concurrent shoppers (~50 req/s) | Owner's expected peak (ad spikes)                                       | not measured                                                                                              | autocannon (approved) against staging                    | PR-13            |
| API errors             | < 0.5% 5xx at that load; zero 5xx in E2E                                                   | Errors cost orders                                                      | not measured                                                                                              | autocannon report; GlitchTip after launch                | PR-13 / PR-30    |
| Container memory       | api ≤ 1 GB, web ≤ 768 MB, admin ≤ 512 MB; heap flat after a 30-min soak                    | VPS headroom for 3 Node apps + Dokploy                                  | limits set in compose                                                                                     | `docker stats` during the soak                           | Phase 5          |
| Moderate vulns         | Fixed within 90 days or listed below                                                       | Not launch-blocking (owner)                                             | 0 moderate, 1 low (dev-only `minimatch`)                                                                  | `pnpm audit --prod`                                      | CI report        |
| Console errors         | Zero on storefront pages                                                                   | Noise hides real failures                                               | 401 + 403 on every guest page                                                                             | DevTools / Playwright console listener                   | PR-13            |

## Exceptions

| ID  | Rule                         | Where                                                                                                                          | Reason                                                              | Owner | Expires             |
| --- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | ----- | ------------------- |
| E1  | Color contrast (axe serious) | Gold Buy Now button (2.55:1), struck-through compare-at price (4.25:1), gold text labels: eyebrows, policy TOC numbers (2.5:1) | Brand look, accepted by the owner 2026-12-15 (gold text 2026-12-16) | Owner | 2027-03-15 (review) |
