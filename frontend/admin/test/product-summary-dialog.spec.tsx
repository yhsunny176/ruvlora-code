import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ProductSummary,
  tiptapToParagraphs,
} from '@/components/products/list/product-summary-dialog';
import type { AdminProductRecord } from '@/lib/admin-products-client';

let seesCost = true;
vi.mock('@/lib/use-admin-session', () => ({
  useCan: (key: string) => key !== 'products.costPrice' || seesCost,
}));

const product: AdminProductRecord = {
  id: 'p1',
  brandId: 'b1',
  brandName: 'Lattafa',
  brandSlug: 'lattafa',
  name: 'Khamrah Qahwa',
  slug: 'khamrah-qahwa',
  shortDescription: 'Coffee and praline.',
  descriptionJson: {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: '<b>Warm</b> opening.' }] },
      { type: 'paragraph' },
    ],
  },
  features: ['Long lasting'],
  concentration: 'EDP',
  gender: 'unisex',
  scentFamily: 'Gourmand',
  skuPrefix: 'LAT-KQ',
  tags: ['coffee'],
  seasons: ['Winter'],
  occasions: [],
  longevity: 'long_lasting',
  sillage: null,
  perfumer: null,
  releaseYear: null,
  isActive: false,
  isFeatured: true,
  isNewArrival: false,
  stockStatus: 'in_stock',
  basePurchasePrice: '3200.00',
  basePrice: '4500.00',
  discountType: null,
  discountValue: null,
  sortOrder: 0,
  metaTitle: 'Khamrah Qahwa',
  metaDescription: null,
  ogImageUrl: null,
  canonicalUrl: null,
  noindex: false,
  createdAt: '2026-11-30T10:00:00.000Z',
  updatedAt: '2026-11-30T10:00:00.000Z',
  notes: [
    { noteId: 'n1', name: 'Cinnamon', slug: 'cinnamon', category: 'Spicy', noteType: 'top' },
    { noteId: 'n2', name: 'Vanilla', slug: 'vanilla', category: 'Gourmand', noteType: 'base' },
  ],
  variants: [
    {
      id: 'v1',
      productId: 'p1',
      variantType: 'full_presentation',
      variantName: null,
      sku: 'LAT-KQ-100',
      volumeMl: 100,
      purchasePrice: '3200.00',
      price: '4500.00',
      compareAtPrice: null,
      discountType: 'percentage',
      discountValue: '10.00',
      stockQuantity: 12,
      lowStockThreshold: 5,
      isActive: true,
      isMain: true,
    },
  ],
  images: [],
  faqs: [],
  relatedProducts: [],
};

describe('tiptapToParagraphs', () => {
  it('returns plain text per block and skips empty ones', () => {
    expect(tiptapToParagraphs(product.descriptionJson)).toEqual(['<b>Warm</b> opening.']);
    expect(tiptapToParagraphs(null)).toEqual([]);
  });
});

describe('ProductSummary', () => {
  const html = renderToStaticMarkup(<ProductSummary product={product} />);

  it('shows the main details, pricing and notes', () => {
    expect(html).toContain('Khamrah Qahwa');
    expect(html).toContain('Lattafa');
    expect(html).toContain('Draft');
    expect(html).toContain('Gourmand');
    expect(html).toContain('Long lasting');
    expect(html).toContain('৳4,500');
    expect(html).toContain('Cinnamon');
    expect(html).toContain('Vanilla');
  });

  it('hides purchase prices without products.costPrice', () => {
    expect(html).toContain('৳3,200');
    seesCost = false;
    const hidden = renderToStaticMarkup(<ProductSummary product={product} />);
    seesCost = true;
    expect(hidden).not.toContain('purchase price');
    expect(hidden).not.toContain('P. Price');
    expect(hidden).not.toContain('৳3,200');
  });

  it('lists variants with the price after discount', () => {
    expect(html).toContain('LAT-KQ-100');
    expect(html).toContain('100 ml');
    expect(html).toContain('10%');
    expect(html).toContain('৳4,050');
  });

  it('escapes description text instead of rendering HTML', () => {
    expect(html).toContain('&lt;b&gt;Warm&lt;/b&gt; opening.');
    expect(html).not.toContain('<b>Warm</b>');
  });

  it('points to the Media tab when there are no images', () => {
    expect(html).toContain('No images yet');
  });
});
