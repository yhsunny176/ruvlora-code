import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  MEN_COLLECTION_PRODUCTS,
  MenCollectionSection,
} from '@/components/home/men-collection-section';

describe('MenCollectionSection (Section 11 — Responsive Editorial Lookbook Split)', () => {
  it('defines 8 curated men fragrances using real studio .webp assets and BDT pricing', () => {
    expect(MEN_COLLECTION_PRODUCTS.length).toBe(8);
    for (const product of MEN_COLLECTION_PRODUCTS) {
      expect(product.imageSrc).toMatch(/^\/products\/.*\.webp$/);
      expect(product.priceBdt).toBeGreaterThan(0);
    }
  });

  it('renders responsive gutters, stacked-to-split lookbook layout, 8 pure ProductCards, and zero count label', () => {
    const html = renderToStaticMarkup(<MenCollectionSection />);

    expect(html).toContain('<section');
    expect(html).toContain('data-men-collection-section="true"');
    expect(html).toContain('bg-[var(--color-surface-background)]');
    expect(html).toContain('aria-label="The Gentleman&#x27;s Collection"');

    // Unified storefront gutters & responsive split layout (320px -> 1440px)
    expect(html).toContain('px-3');
    expect(html).toContain('sm:px-6');
    expect(html).toContain('md:px-8');
    expect(html).toContain('lg:px-12');
    expect(html).toContain('xl:px-20');
    expect(html).toContain('grid-cols-1');
    expect(html).toContain('lg:grid-cols-12');
    expect(html).toContain('lg:col-span-5');
    expect(html).toContain('lg:col-span-7');

    // Left portrait lookbook feature panel (responsive height & serif type, no eyebrow/kicker)
    expect(html).toContain('data-men-lookbook-feature="true"');
    expect(html).toContain('data-men-feature-image="true"');
    expect(html).toContain('min-h-[380px]');
    expect(html).toContain('xl:min-h-[540px]');
    expect(html).toContain('text-[30px]');
    expect(html).toContain('xl:text-[48px]');
    expect(html).toContain('/products/product-rayhaan-lion.webp');
    expect(html).toContain('The Gentleman&#x27;s Collection');
    expect(html).toContain(
      'Spiced woods, smoked leather, and warm amber — curated for lasting presence.',
    );
    expect(html).toContain('data-men-collection-cta-link="true"');
    expect(html).toContain('href="/shop?gender=male"');
    expect(html).toContain('Shop Men&#x27;s Collection');
    expect(html).toContain('min-h-[48px]');

    // Right horizontal strip controls (>= 44px touch targets), progress hairline, and 8 responsive cards
    expect(html).not.toContain('Curated Fragrances');
    expect(html).toContain('data-men-strip-prev="true"');
    expect(html).toContain('data-men-strip-next="true"');
    expect(html).toContain('h-11 w-11');
    expect(html).toContain('data-men-strip="true"');
    expect(html).toContain('data-men-strip-progress="true"');
    expect(html).toContain('w-[248px]');
    expect(html).toContain('xl:w-[264px]');

    const cardCount = (html.match(/data-men-collection-card="true"/g) ?? []).length;
    expect(cardCount).toBe(8);

    // Zero extra card chrome or mood tabs
    expect(html).not.toContain('data-inspect-notes-btn');
    expect(html).not.toContain('data-men-mood-tabs');
    expect(html).not.toContain('CURATED FOR HIM');

    // Shared ProductCard tokens, BDT pricing, visible mobile Add to Cart (>= 44px), and desktop hover reveal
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
    expect(html).toContain('ease-[var(--ease-editorial)]');
    expect(html).toContain('lg:opacity-0');
    expect(html).toContain('lg:group-hover:opacity-100');
  });

  it('supports overriding title, feature image, and CTA props cleanly', () => {
    const html = renderToStaticMarkup(
      <MenCollectionSection
        title="Signature Men"
        featureImageSrc="/products/product-luquid-brun-french-avenue.webp"
        ctaLabel="Explore Men's"
        ctaHref="/shop?gender=male&sort=featured"
      />,
    );

    expect(html).toContain('aria-label="Signature Men"');
    expect(html).toContain('Signature Men');
    expect(html).toContain('/products/product-luquid-brun-french-avenue.webp');
    expect(html).toContain('href="/shop?gender=male&amp;sort=featured"');
    expect(html).toContain('Explore Men&#x27;s');
  });
});
