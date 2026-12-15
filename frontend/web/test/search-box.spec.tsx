import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';

import { SearchBox, SuggestionPanel, nextActiveIndex } from '@/components/layout/search-box';
import type { CatalogListItem } from '@/lib/catalog-mappers';

describe('nextActiveIndex', () => {
  it('moves down and up through the options and wraps around', () => {
    expect(nextActiveIndex(-1, 'ArrowDown', 3)).toBe(0);
    expect(nextActiveIndex(2, 'ArrowDown', 3)).toBe(0);
    expect(nextActiveIndex(-1, 'ArrowUp', 3)).toBe(2);
    expect(nextActiveIndex(0, 'ArrowUp', 3)).toBe(2);
  });

  it('stays at -1 with no options and ignores other keys', () => {
    expect(nextActiveIndex(-1, 'ArrowDown', 0)).toBe(-1);
    expect(nextActiveIndex(1, 'a', 3)).toBe(1);
  });
});

describe('SearchBox', () => {
  it('renders a closed, labelled combobox with no listbox yet', () => {
    const html = renderToStaticMarkup(
      <SearchBox
        id="desktop-search"
        value=""
        onValueChange={() => undefined}
        onSubmit={() => undefined}
        placeholder="Try it"
        formLabel="Search fragrances"
      />,
    );
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-autocomplete="list"');
    expect(html).toContain('aria-controls="desktop-search-listbox"');
    expect(html).toContain('placeholder="Try it"');
    expect(html).not.toContain('role="listbox"');
  });

  it('renders products, highlighted names and the see-all link when open', () => {
    const item = {
      id: 'p1',
      slug: 'amber-oud',
      name: 'Amber Oud Gold',
      brand: 'Al Haramain',
      priceBdt: 6300,
      compareAtPriceBdt: 7000,
      imageSrc: '/placeholder.webp',
      imageAlt: 'Amber Oud bottle',
      inStock: false,
    } as unknown as CatalogListItem;
    const html = renderToStaticMarkup(
      <SuggestionPanel
        listboxId="s-listbox"
        state={{ status: 'ready', term: 'oud', items: [item], total: 9 }}
        activeIndex={0}
        onPick={() => undefined}
      />,
    );
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('role="listbox"');
    expect(html).toContain('href="/product/amber-oud"');
    expect(html).toMatch(/<mark[^>]*>Oud<\/mark>/);
    expect(html).toContain('৳ 6,300');
    expect(html).toContain('Sold out');
    expect(html).toContain('href="/shop?q=oud"');
    expect(html).toContain('See all 9 results');
  });

  it('shows a no-match message and an error message', () => {
    const render = (state: React.ComponentProps<typeof SuggestionPanel>['state']) =>
      renderToStaticMarkup(
        <SuggestionPanel
          listboxId="s-listbox"
          state={state}
          activeIndex={-1}
          onPick={() => undefined}
        />,
      );
    const empty = render({ status: 'ready', term: 'zzzz', items: [], total: 0 });
    expect(empty).toContain('No perfumes match');
    expect(empty).toContain('href="/shop"');
    expect(render({ status: 'error', term: 'zzzz', items: [], total: 0 })).toContain(
      'Search is unavailable right now',
    );
    const loading = render({ status: 'loading', term: 'zzzz', items: [], total: 0 });
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain('motion-safe:animate-pulse');
  });
});
