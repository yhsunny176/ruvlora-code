import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  RelatedProductsMultiSelect,
  filterProductOptions,
  toggleSelectedId,
  type ProductOption,
} from '@/components/products/related-products-multi-select';
import { createInitialWorkspaceState } from '@/components/products/product-workspace-provider';
import type { AdminProductRecord } from '@/lib/admin-products-client';

const options: ProductOption[] = [
  { id: 'a', name: 'Rayhaan Lion', brandName: 'Rayhaan' },
  { id: 'b', name: 'Liquid Brun', brandName: 'French Avenue' },
  { id: 'c', name: 'Khamrah', brandName: null },
];

describe('Related products multi-select', () => {
  it('toggles ids on and off, keeping selection order', () => {
    expect(toggleSelectedId([], 'a')).toEqual(['a']);
    expect(toggleSelectedId(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleSelectedId(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('filters by product or brand name, case-insensitive', () => {
    expect(filterProductOptions(options, '').map((o) => o.id)).toEqual(['a', 'b', 'c']);
    expect(filterProductOptions(options, 'french').map((o) => o.id)).toEqual(['b']);
    expect(filterProductOptions(options, '  KHAM ').map((o) => o.id)).toEqual(['c']);
  });

  it('is a type-to-search box with the selection count', () => {
    const html = renderToStaticMarkup(
      <RelatedProductsMultiSelect
        id="related-product-select"
        options={options}
        selectedIds={['a', 'b']}
        onChange={() => undefined}
      />,
    );
    expect(html).toMatch(/<input[^>]*id="related-product-select"[^>]*role="combobox"/);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('Type to search products');
    expect(html).toContain('2 selected');
  });

  it('keeps the related product image when a saved product loads', () => {
    const state = createInitialWorkspaceState({
      id: 'p1',
      name: 'Test',
      slug: 'test',
      relatedProducts: [
        {
          relatedProductId: 'a',
          sortOrder: 0,
          name: 'Rayhaan Lion',
          slug: 'rayhaan-lion',
          basePrice: '2850.00',
          primaryImage: 'https://cdn.example/lion.webp',
        },
      ],
    } as unknown as AdminProductRecord);
    expect(state.relatedProducts[0]?.primaryImage).toBe('https://cdn.example/lion.webp');
  });
});
