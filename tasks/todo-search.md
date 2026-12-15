# Todo: Header search-as-you-type

Plan: `tasks/plan-search.md`. Do in order; each task ends with typecheck, tests, lint for touched packages.

## S1 (api, shared): relevance sort for search — Small

Skills: `/agent-skills:test-driven-development`, `/agent-skills:api-and-interface-design`, `/agent-skills:security-and-hardening`

- [ ] `PublicProductSortEnum` gains `relevance`; when `search` is set and no sort is sent, the
      API uses `relevance` (explicit sorts still win, `/shop` keeps working)
- [ ] Order: name starts with term > a word in name starts with term > brand name match >
      `similarity(name, term)` desc > popular; deterministic tie-break on `id`
- [ ] `%` and `_` in the term are escaped for `ILIKE` (searching "50%" does not match everything)

Verify: tests in `public-catalog` spec (red first); `pnpm test` in `backend/api`; `pnpm --filter @ruvlora/shared build`; curl `/catalog/products?search=dior&limit=6` on the dev API.
Files: `packages/shared/src/schemas/catalog.ts`, `backend/api/src/modules/catalog/public-catalog.ts`, its spec, `products.service.ts` (if sort default lives there).

## S2 (web): `useProductSuggestions` hook — Small

Skills: `/agent-skills:test-driven-development`

- [ ] Under 2 trimmed chars: no request, status `idle`
- [ ] 250 ms debounce; a new term aborts the in-flight request; a late response for an old term is ignored
- [ ] Repeat terms come from an in-memory cache (cap ~30 terms); response parsed with
      `PublicProductListResponseSchema`, mapped with `toCatalogListItem`; status `loading | ready | error`

Verify: Vitest with fake timers + stubbed `fetch` (abort, cache, parse failure -> `error`).
Files: `frontend/web/src/lib/use-product-suggestions.ts`, its test.

## Checkpoint A

- [ ] API + web tests green, shared built, typecheck clean

## S3 (web): desktop suggestions dropdown — Medium

Skills: `/agent-skills:frontend-ui-engineering`, `/agent-skills:browser-testing-with-devtools`. **Needs owner design answer first.**

- [ ] Combobox ARIA; Up/Down/Enter/Esc; click outside closes; Enter with no active row submits to `/shop?q=`
- [ ] Rows: image, brand, highlighted name (`<mark>` spans, no raw HTML), from-price in BDT; footer "See all N results"
- [ ] Loading, no-match and error states all visible; `prefers-reduced-motion` honored

Verify: component tests (Vitest); DevTools: type "dior", "diro" (typo), "zzzz", API stopped.
Files: `frontend/web/src/components/layout/search-suggestions.tsx`, its test, `header.tsx`.

## S4 (web -r): mobile dropdown + responsive — Small

- [ ] Mobile search bar uses the same component; panel full width under the bar, not clipped, above nav/drawer
- [ ] Checked at 320/640/768/1024/1280/1440; touch targets >= 44 px

Files: `header.tsx`, `search-suggestions.tsx`.

## S5 (web): e2e — Small

- [ ] Playwright: type, see suggestions, arrow + Enter opens PDP; Enter on term opens `/shop?q=`; one request per typing pause

Files: `frontend/web/e2e/header-search.spec.ts`.

## Checkpoint B

- [ ] Owner reviews the dropdown in the browser; `pnpm ci:check` green
