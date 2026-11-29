import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  RelatedProductsMultiSelect,
  filterProductOptions,
  getMultiSelectTriggerLabel,
  toggleSelectedId,
  type ProductOption,
} from '@/components/products/related-products-multi-select';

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

  it('summarises the selection on the closed trigger', () => {
    expect(getMultiSelectTriggerLabel(options, [])).toBe('Select Products');
    expect(getMultiSelectTriggerLabel(options, ['b'])).toBe('Liquid Brun');
    expect(getMultiSelectTriggerLabel(options, ['a', 'c'])).toBe('2 products selected');
  });

  it('renders a collapsed, labelled dropdown trigger', () => {
    const html = renderToStaticMarkup(
      <RelatedProductsMultiSelect
        id="related-product-select"
        options={options}
        selectedIds={['a', 'b']}
        onChange={() => undefined}
      />,
    );
    expect(html).toContain('id="related-product-select"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('2 products selected');
  });
});
