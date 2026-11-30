import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { CollectionComingSoon } from '@/components/home/collection-coming-soon';
import { isHomeCatalogEmpty } from '@/lib/home-catalog';

describe('CollectionComingSoon', () => {
  it('renders a labelled coming-soon panel with no product cards', () => {
    const html = renderToStaticMarkup(<CollectionComingSoon />);
    expect(html).toContain('data-home-coming-soon="true"');
    expect(html).toContain('Our collection is coming soon');
    expect(html).toContain('aria-labelledby="home-coming-soon-heading"');
    expect(html).not.toContain('href="/product/');
  });
});

describe('isHomeCatalogEmpty', () => {
  const none = { bestSelling: [], winter: [], men: [], women: [] };

  it('is empty only when every product section is empty', () => {
    expect(isHomeCatalogEmpty(none)).toBe(true);
    expect(
      isHomeCatalogEmpty({ ...none, women: [{ id: 'x' }] as unknown as typeof none.women }),
    ).toBe(false);
  });
});
