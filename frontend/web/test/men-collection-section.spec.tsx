import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  MEN_SCENT_FAMILY_TABS,
  MenCollectionSection,
} from '@/components/home/men-collection-section';
import { MEN_COLLECTION_PRODUCTS } from './fixtures/home-products';

describe('MenCollectionSection (Section 11 — Hairline-Ruled 8-Card Boutique Gallery)', () => {
  it('defines 8 curated men fragrances using real studio .webp assets, BDT pricing, scent families, and note summaries', () => {
    expect(MEN_COLLECTION_PRODUCTS.length).toBe(8);
    expect(MEN_SCENT_FAMILY_TABS.length).toBe(4);
    for (const product of MEN_COLLECTION_PRODUCTS) {
      expect(product.imageSrc).toMatch(/^\/products\/.*\.webp$/);
      expect(product.priceBdt).toBeGreaterThan(0);
      expect(product.family).toMatch(/^(oud-wood|warm-spiced|fresh-citrus)$/);
      expect(product.noteSummary?.length).toBeGreaterThan(0);
    }
  });

  it('renders centered title with flanking gold hairlines, centered filter bar, 8-card hairline-ruled grid, and bottom CTA', () => {
    const html = renderToStaticMarkup(<MenCollectionSection products={MEN_COLLECTION_PRODUCTS} />);

    expect(html).toContain('<section');
    expect(html).toContain('data-men-collection-section="true"');
    expect(html).toContain('bg-surface');
    expect(html).toContain('aria-label="The Gentleman&#x27;s Collection"');

    // Centered editorial header with symmetrical gold hairlines (zero eyebrows or numeric counts)
    expect(html).toContain('data-men-collection-header="true"');
    expect(html).toContain('items-center text-center');
    expect(html).toContain('data-men-header-line="true"');
    const lineCount = (html.match(/data-men-header-line="true"/g) ?? []).length;
    expect(lineCount).toBe(2);
    expect(html).toContain('The Gentleman&#x27;s Collection');
    expect(html).not.toContain(
      'Smoky oud, spiced vanilla, and refined woods — built for lasting presence.',
    );
    expect(html).not.toContain('CURATED FOR HIM');
    expect(html).not.toContain('Curated Fragrances');

    // Centered scent-family filter bar (horizontally scrollable on narrow mobile, centered on sm+)
    expect(html).toContain('data-men-family-tabs="true"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('overflow-x-auto');
    expect(html).toContain('scrollbar-none');
    expect(html).toContain('sm:justify-center');
    expect(html).toContain('shrink-0');
    expect(html).toContain('whitespace-nowrap');
    expect(html).toContain('min-h-[44px]');
    expect(html).toContain('Oud &amp; Wood');
    expect(html).toContain('Warm &amp; Spiced');
    expect(html).toContain('Fresh &amp; Citrus');

    // Hairline-ruled responsive boutique gallery grid (1-col mobile, 2-col sm/md, 4-col lg+)
    expect(html).toContain('data-men-gallery-grid="true"');
    expect(html).toContain('grid-cols-1');
    expect(html).toContain('sm:grid-cols-2');
    expect(html).toContain('lg:grid-cols-4');
    expect(html).toContain('min-w-0');
    expect(html).toContain('border-t border-l');
    const cardCount = (html.match(/data-men-collection-card="true"/g) ?? []).length;
    expect(cardCount).toBe(8);
    expect(html).toContain('Cinnamon · Bourbon Vanilla · Guaiac Wood');
    expect(html).toContain('Pink Pepper · Cambodian Oud · Vetiver');

    // Unified storefront responsive container gutters
    expect(html).toContain('px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20');

    // Bottom-centered outline-to-solid CTA (full-width thumb-friendly on mobile, auto-width on sm+)
    expect(html).toContain('data-men-collection-cta="true"');
    expect(html).toContain('data-men-collection-cta-link="true"');
    expect(html).toContain('w-full max-w-[320px]');
    expect(html).toContain('sm:w-auto sm:max-w-none');
    expect(html).toContain('href="/shop?gender=male"');
    expect(html).toContain('Explore All Men&#x27;s');

    // Shared ProductCard tokens, mobile horizontal layout, BDT pricing, and mandatory quick-action animations
    expect(html).toContain('data-mobile-layout="horizontal"');
    expect(html).toContain('flex-row');
    expect(html).toContain('sm:flex-col');
    expect(html).toContain('w-[114px]');
    expect(html).toContain('sm:w-full');
    expect(html).toContain('bg-[#F0F0F4]');
    expect(html).toContain('aspect-[302/360]');
    expect(html).toContain('French Avenue Liquid Brun');
    expect(html).toContain('Rayhaan Nocturne Oud');
    expect(html).toContain('Rayhaan Imperium Bergamot');
    expect(html).toContain('৳2750');
    expect(html).toContain('৳3590');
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
      <MenCollectionSection
        products={MEN_COLLECTION_PRODUCTS}
        title="Signature Men"
        ctaLabel="Browse Men's"
        ctaHref="/shop?gender=male&sort=featured"
      />,
    );

    expect(html).toContain('aria-label="Signature Men"');
    expect(html).toContain('Signature Men');
    expect(html).toContain('href="/shop?gender=male&amp;sort=featured"');
    expect(html).toContain('Browse Men&#x27;s');
  });
});
