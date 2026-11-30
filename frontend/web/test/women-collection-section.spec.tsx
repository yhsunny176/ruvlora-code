import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  WOMEN_SCENT_FAMILY_TABS,
  WomenCollectionSection,
} from '@/components/home/women-collection-section';
import { WOMEN_COLLECTION_PRODUCTS } from './fixtures/home-products';

describe('WomenCollectionSection (Section 13 — Hairline-Ruled 8-Card Boutique Gallery)', () => {
  it('defines 8 curated women fragrances using real studio .webp assets, BDT pricing, scent families, and note summaries', () => {
    expect(WOMEN_COLLECTION_PRODUCTS.length).toBe(8);
    expect(WOMEN_SCENT_FAMILY_TABS.length).toBe(4);
    for (const product of WOMEN_COLLECTION_PRODUCTS) {
      expect(product.imageSrc).toMatch(/^\/products\/.*\.webp$/);
      expect(product.priceBdt).toBeGreaterThan(0);
      expect(product.family).toMatch(/^(floral-musk|sweet-gourmand|warm-amber)$/);
      expect(product.noteSummary?.length).toBeGreaterThan(0);
    }
  });

  it('renders centered title with flanking gold hairlines, centered filter bar, 8-card hairline-ruled grid, and bottom CTA', () => {
    const html = renderToStaticMarkup(
      <WomenCollectionSection products={WOMEN_COLLECTION_PRODUCTS} />,
    );

    expect(html).toContain('<section');
    expect(html).toContain('data-women-collection-section="true"');
    expect(html).toContain('bg-surface');
    expect(html).toContain('aria-label="Her Signature Scent"');

    // Centered editorial header with symmetrical gold hairlines (zero eyebrows or numeric counts)
    expect(html).toContain('data-women-collection-header="true"');
    expect(html).toContain('items-center text-center');
    expect(html).toContain('data-women-header-line="true"');
    const lineCount = (html.match(/data-women-header-line="true"/g) ?? []).length;
    expect(lineCount).toBe(2);
    expect(html).toContain('Her Signature Scent');

    // Centered scent-family filter bar (horizontally scrollable on narrow mobile, centered on sm+)
    expect(html).toContain('data-women-family-tabs="true"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('overflow-x-auto');
    expect(html).toContain('scrollbar-none');
    expect(html).toContain('sm:justify-center');
    expect(html).toContain('shrink-0');
    expect(html).toContain('whitespace-nowrap');
    expect(html).toContain('min-h-[44px]');
    expect(html).toContain('Floral &amp; Musk');
    expect(html).toContain('Sweet &amp; Gourmand');
    expect(html).toContain('Warm &amp; Amber');

    // Hairline-ruled responsive boutique gallery grid (1-col mobile, 2-col sm/md, 4-col lg+)
    expect(html).toContain('data-women-gallery-grid="true"');
    expect(html).toContain('grid-cols-1');
    expect(html).toContain('sm:grid-cols-2');
    expect(html).toContain('lg:grid-cols-4');
    expect(html).toContain('min-w-0');
    expect(html).toContain('border-t border-l');
    const cardCount = (html.match(/data-women-collection-card="true"/g) ?? []).length;
    expect(cardCount).toBe(8);
    expect(html).toContain('Damask Rose · White Musk · Pink Peony');
    expect(html).toContain('Red Saffron · Turkish Rose · Ambergris');

    // Unified storefront responsive container gutters
    expect(html).toContain('px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20');

    // Bottom-centered outline-to-solid CTA (full-width thumb-friendly on mobile, auto-width on sm+)
    expect(html).toContain('data-women-collection-cta="true"');
    expect(html).toContain('data-women-collection-cta-link="true"');
    expect(html).toContain('w-full max-w-[320px]');
    expect(html).toContain('sm:w-auto sm:max-w-none');
    expect(html).toContain('href="/shop?gender=female"');
    expect(html).toContain('Explore All Women&#x27;s');

    // Shared ProductCard tokens, mobile horizontal layout, BDT pricing, and mandatory quick-action animations
    expect(html).toContain('data-mobile-layout="horizontal"');
    expect(html).toContain('flex-row');
    expect(html).toContain('sm:flex-col');
    expect(html).toContain('w-[114px]');
    expect(html).toContain('sm:w-full');
    expect(html).toContain('bg-[#F0F0F4]');
    expect(html).toContain('aspect-[302/360]');
    expect(html).toContain('French Avenue Velvet Rose');
    expect(html).toContain('Rayhaan Saffron Veil');
    expect(html).toContain('Rayhaan Honeyed Oud');
    expect(html).toContain('৳2890');
    expect(html).toContain('৳3490');
    expect(html).not.toContain('Tk.');
    expect(html).toContain('line-through');
    expect(html).toContain('tabular-nums');
    expect(html).toContain('data-favorite-btn="true"');
    expect(html).toContain('data-add-to-cart-btn="true"');
    expect(html).toContain('min-h-[44px]');
    expect(html).toContain('duration-300');
    expect(html).toContain('ease-editorial');
    expect(html).toContain('lg:opacity-0');
    expect(html).toContain('lg:group-hover:opacity-100');
    expect(html).toContain('lg:group-focus-within:opacity-100');
  });

  it('supports overriding title and CTA props cleanly', () => {
    const html = renderToStaticMarkup(
      <WomenCollectionSection
        products={WOMEN_COLLECTION_PRODUCTS}
        title="Signature Women"
        ctaLabel="Browse Women's"
        ctaHref="/shop?gender=female&sort=featured"
      />,
    );

    expect(html).toContain('aria-label="Signature Women"');
    expect(html).toContain('Signature Women');
    expect(html).toContain('href="/shop?gender=female&amp;sort=featured"');
    expect(html).toContain('Browse Women&#x27;s');
  });
});
