# Implementation Plan: Header search-as-you-type (live suggestions)

Tasks: `tasks/todo-search.md` (S1..S5). Status: **draft, waiting for owner review** (design question below).

## Overview

Typing in the header search bar (desktop and mobile) shows a dropdown of matching products
as the user types: image, brand, name, "from" price. Enter or "See all N results" goes to
`/shop?q=...` as today. Keyboard and screen-reader accessible.

## What already exists (reuse, do not rebuild)

- `GET /catalog/products?search=&limit=` (public, Zod-validated, `PublicProductListQuerySchema`):
  matches product name (`ILIKE` + pg_trgm `%` typo match) and brand name. GIN trigram indexes on
  `products.name` and `brands.name` exist (migration 0000). Response has `items` + `total`.
- Browser reaches the API via the `/api/v1/*` rewrite (`frontend/web/next.config.ts`).
- `PublicProductListResponseSchema` + `toCatalogListItem` (`catalog-mappers.ts`) give typed,
  media-resolved items. Header form already submits to `/shop?q=`.
- Global throttle 100 req/min/IP; `/shop` already debounces search at 350 ms.

## Architecture decisions

1. **No new endpoint, no new dependency, no DB change.** The suggestion box calls the existing
   list endpoint with `limit=6`. A dedicated `/search/suggest` would duplicate filtering,
   visibility and pricing rules.
2. **Relevance ordering (the one backend gap).** Today search results sort by `popular`, so
   "dior" can list a weak trigram match above "Dior Sauvage". Add sort `relevance`, used as the
   default when `search` is set: exact/prefix name match > word-start match > brand match >
   trigram `similarity()`, then popular. Also escape `%` / `_` in the `ILIKE` term.
3. **Client fetching in one hook** `useProductSuggestions(term)`: min 2 chars, 250 ms debounce,
   `AbortController` cancels stale requests (no out-of-order results), small in-memory cache per
   term (back-spacing costs no requests), response parsed with the shared Zod schema.
   Plain `fetch` + React state; no SWR/React Query (not in the stack).
4. **WAI-ARIA combobox** (`role="combobox"` input, `role="listbox"` results,
   `aria-activedescendant`): Arrow Up/Down, Enter opens the active product (or submits the
   search), Esc closes, click outside closes. Match highlighting by splitting strings into
   `<mark>` spans (no raw HTML).
5. **Every state visible:** typing (<2 chars: closed), loading (skeleton rows), results,
   no matches ("No perfumes match "x"" + link to `/shop`), error/offline ("Search is
   unavailable, press Enter to search the shop"). Reduced motion: no open/close animation.

## Task list

- [ ] S1 api+shared: `relevance` sort, default when searching; escape LIKE wildcards
- [ ] S2 web: `useProductSuggestions` hook (debounce, abort, cache, Zod parse)
- [ ] Checkpoint A: API + hook tests green, `pnpm --filter @ruvlora/shared build`
- [ ] S3 web: desktop dropdown (combobox, states, highlighting) in `header.tsx`
- [ ] S4 web -r: mobile search bar dropdown, 320/640/768/1024/1280/1440
- [ ] S5 web: Playwright e2e + DevTools browser check
- [ ] Checkpoint B: owner reviews the dropdown in the browser

## Risks and mitigations

| Risk                                                              | Impact | Mitigation                                                               |
| ----------------------------------------------------------------- | ------ | ------------------------------------------------------------------------ |
| Throttle (100/min/IP) hit by fast typers or shared mobile NAT IPs | Med    | 2-char minimum, debounce, cache, abort; e2e checks one request per pause |
| Trigram `%` too loose on short terms (2-3 chars)                  | Low    | Relevance sort pushes prefix matches first; only 6 shown                 |
| Stale response overwrites newer one                               | Med    | Abort the previous request + check term on resolve                       |
| Dropdown hidden behind the menu nav bar / cart drawer             | Low    | z-index check in S3/S4 browser test                                      |

## Open questions (owner)

1. **Design:** there is no screenshot for the dropdown (`ruvlora-design/menu.jpg` shows only the
   bar). Supply one, or approve a proposal built with `DESIGN.md` tokens, reviewed in the browser?
2. **Scope v1:** products only (recommended), or also brand rows ("Brands: Dior") and note
   matches ("oud")? Recent/trending searches are left out unless requested.
