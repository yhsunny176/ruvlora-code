# Todo: Header search-as-you-type

Plan: `tasks/plan-search.md`. Do in order; each task ends with typecheck, tests, lint for touched packages.

## S1 (api): relevance order for search — Small (done)

Skills: `/agent-skills:test-driven-development`, `/agent-skills:api-and-interface-design`, `/agent-skills:security-and-hardening`

- [x] With a search term the default `popular` sort ranks by relevance first (no new sort value); explicit sorts unchanged
- [x] Every typed word must match (name, typo of a name word, or brand), so "hawas ice" lists only Hawas Ice; order: name starts with term > a word starts with it > contains it > rest, then `word_similarity` desc > popular
- [x] `%` / `_` / `\` escaped for `ILIKE`; per-word typo match (`word_similarity >= 0.5`, terms of 4+ chars)

Verify: tests in `public-catalog` spec (red first); `pnpm test` in `backend/api`; `pnpm --filter @ruvlora/shared build`; curl `/catalog/products?search=dior&limit=6` on the dev API.
Files: `packages/shared/src/schemas/catalog.ts`, `backend/api/src/modules/catalog/public-catalog.ts`, its spec, `products.service.ts` (if sort default lives there).

## S2 (web): suggestion fetcher — Small (done: `src/lib/search-suggestions.ts`; debounce + abort effect in S3)

Skills: `/agent-skills:test-driven-development`

- [x] Under 2 trimmed chars: no request, status `idle`
- [x] 250 ms debounce; a new term aborts the in-flight request; a late response for an old term is ignored
- [x] Repeat terms come from an in-memory cache (cap ~30 terms); response parsed with
      `PublicProductListResponseSchema`, mapped with `toCatalogListItem`; status `loading | ready | error`

Verify: Vitest with fake timers + stubbed `fetch` (abort, cache, parse failure -> `error`).
Files: `frontend/web/src/lib/use-product-suggestions.ts`, its test.

## Checkpoint A

- [x] API + web tests green, shared built, typecheck clean

## S3 (web): desktop suggestions dropdown — Medium

Skills: `/agent-skills:frontend-ui-engineering`, `/agent-skills:browser-testing-with-devtools`. Owner: Claude designs it with `DESIGN.md` tokens; products only.

- [x] Combobox ARIA; Up/Down/Enter/Esc; click outside closes; Enter with no active row submits to `/shop?q=`
- [x] Rows: image, brand, highlighted name (`<mark>` spans, no raw HTML), from-price in BDT; footer "See all N results"
- [x] Loading, no-match and error states all visible; `prefers-reduced-motion` honored

Verify: component tests (Vitest); DevTools: type "dior", "diro" (typo), "zzzz", API stopped.
Files: `frontend/web/src/components/layout/search-suggestions.tsx`, its test, `header.tsx`.

## S4 (web -r): mobile dropdown + responsive — Small

- [x] Mobile search bar uses the same component; panel full width under the bar, not clipped, above nav/drawer
- [x] Checked at 320/640/768/1024/1280/1440; touch targets >= 44 px

Files: `header.tsx`, `search-suggestions.tsx`.

## S5 (web): e2e — Small

- [x] Playwright: type, see suggestions, arrow + Enter opens PDP; Enter on term opens `/shop?q=`; one request per typing pause

Files: `frontend/web/e2e/header-search.spec.ts`.

## Checkpoint B

- [x] Owner reviews the dropdown in the browser (owner approved 2026-12-16)
- [ ] `pnpm ci:check` green (runs with production-readiness Checkpoint 1)
