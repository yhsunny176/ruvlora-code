import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_VARIANT_TYPE_COPY } from '@ruvlora/shared';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
import { VariantInfoPanel } from '@/components/product/variant-info-panel';
import { ProductPurchaseArea } from '@/components/product/product-purchase-area';
import type { ProductDetail } from '@/lib/product-details';
import { LIQUID_BRUN_DETAIL } from './fixtures/product-details';

const COPY = { full_presentation: 'Sealed box.', tester_unit: 'Plain box.', decant: 'Glass vial.' };

const render = (product: ProductDetail, copy = COPY) =>
  renderToStaticMarkup(<ProductPurchaseArea product={product} typeCopy={copy} />);

describe('PDP type tabs (T9)', () => {
  it('multi-type product: tabs in fixed order, default type selected, only its sizes', () => {
    const html = render(LIQUID_BRUN_DETAIL);
    expect(html).toContain('data-variant-type-tabs="true"');
    expect(html.indexOf('data-variant-type="full_presentation"')).toBeLessThan(
      html.indexOf('data-variant-type="decant"'),
    );
    expect(html).toMatch(/aria-checked="true" aria-label="Full Presentation" tabindex="0"/);
    expect(html).toMatch(/aria-checked="false" aria-label="Decant" tabindex="-1"/);
    expect(html).toContain('data-variant-option="100"');
    expect(html).not.toContain('data-variant-option="10"');
    expect(html).toContain('Bottle size');
    expect(html).not.toContain('data-variant-badge');
    expect(html).toContain('Sealed box.');
  });

  it('single-type product: no tabs, all sizes, no badge', () => {
    const fullOnly = {
      ...LIQUID_BRUN_DETAIL,
      variants: LIQUID_BRUN_DETAIL.variants.filter((v) => v.variantType === 'full_presentation'),
    };
    const html = render(fullOnly);
    expect(html).not.toContain('data-variant-type-tabs');
    expect(html).toContain('data-variant-option="50"');
    expect(html).toContain('data-variant-option="100"');
    expect(html).not.toContain('data-variant-badge');
  });

  it('decant selected by default: badge, decant heading, decant copy and note', () => {
    const decantFirst = {
      ...LIQUID_BRUN_DETAIL,
      defaultSizeMl: 10,
      variants: LIQUID_BRUN_DETAIL.variants.map((v) =>
        v.variantType === 'decant' ? { ...v, note: 'From the 2025 batch' } : v,
      ),
    };
    const html = render(decantFirst);
    expect(html).toMatch(/data-variant-badge="true"[^>]*>.*Decant<\/span>/);
    expect(html).toContain('Decant size');
    expect(html).toContain('aria-label="Select decant size"');
    expect(html).toContain('Glass vial.');
    expect(html).toContain('From the 2025 batch');
    expect(html).not.toContain('data-variant-option="100"');
  });

  it('empty type copy and no note hides the panel', () => {
    const html = render(LIQUID_BRUN_DETAIL, {
      ...DEFAULT_VARIANT_TYPE_COPY,
      full_presentation: ' ',
    });
    expect(html).not.toContain('data-variant-info');
  });
});

describe('PDP gallery follows the variant (T10)', () => {
  const mainSrc = (html: string) =>
    /data-product-gallery="true".*?<img src="([^"]+)"/s.exec(html)?.[1];
  const decantId = LIQUID_BRUN_DETAIL.variants.find((v) => v.variantType === 'decant')!.id;
  const withDecantImage = (defaultSizeMl: number): ProductDetail => ({
    ...LIQUID_BRUN_DETAIL,
    defaultSizeMl,
    images: [
      ...LIQUID_BRUN_DETAIL.images.map((img) => ({ ...img, variantId: null })),
      { id: 'vial', src: '/vial.webp', alt: 'vial', caption: 'Vial', variantId: decantId },
    ],
  });

  it('a decant with its own image shows only that image', () => {
    const html = render(withDecantImage(10));
    expect(mainSrc(html)).toBe('/vial.webp');
    expect(html.match(/aria-label="View /g)).toHaveLength(1);
  });

  it('the full bottle shows the main images, not the decant image', () => {
    const html = render(withDecantImage(100));
    expect(mainSrc(html)).toBe(LIQUID_BRUN_DETAIL.images[0]!.src);
    expect(html).not.toContain('/vial.webp');
  });
});

describe('VariantInfoPanel', () => {
  it('renders nothing without text', () => {
    expect(renderToStaticMarkup(<VariantInfoPanel standardText={null} note={null} />)).toBe('');
  });

  it('renders the note and standard text as plain text, not HTML', () => {
    const html = renderToStaticMarkup(
      <VariantInfoPanel standardText={'<script>alert(1)</script>'} note={'<b>bold</b>'} />,
    );
    expect(html).toContain('What you get');
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt;');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script');
  });
});
