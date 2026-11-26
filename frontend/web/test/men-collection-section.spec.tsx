import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  MEN_COLLECTION_PRODUCTS,
  MenCollectionSection,
} from '@/components/home/men-collection-section';

describe('MenCollectionSection (Section 11 — Editorial Lookbook Split)', () => {
  it('defines 8 curated men fragrances using real studio .webp assets and BDT pricing', () => {
    expect(MEN_COLLECTION_PRODUCTS.length).toBe(8);
    for (const product of MEN_COLLECTION_PRODUCTS) {
      expect(product.imageSrc).toMatch(/^\/products\/.*\.webp$/);
      expect(product.priceBdt).toBeGreaterThan(0);
    }
  });

  it('renders a seamless portrait feature panel paired with a crisp 8-card horizontal strip of pure ProductCards', () => {
    const html = renderToStaticMarkup(<MenCollectionSection />);

    expect(html).toContain('<section');
    expect(html).toContain('data-men-collection-section="true"');
    expect(html).toContain('bg-[var(--color-surface-background)]');
    expect(html).toContain('aria-label="The Gentleman&#x27;s Collection"');

    // Left portrait lookbook feature panel (no eyebrow/kicker above heading)
    expect(html).toContain('data-men-lookbook-feature="true"');
    expect(html).toContain('data-men-feature-image="true"');
    expect(html).toContain('/products/product-rayhaan-lion.webp');
    expect(html).toContain('The Gentleman&#x27;s Collection');
    expect(html).toContain(
      'Spiced woods, smoked leather, and warm amber — curated for lasting presence.',
    );
    expect(html).toContain('data-men-collection-cta-link="true"');
    expect(html).toContain('href="/shop?gender=male"');
    expect(html).toContain('Shop Men&#x27;s Collection');

    // Right horizontal strip controls, progress hairline, and 8 pure ProductCards
    expect(html).toContain('8 Curated Fragrances');
    expect(html).toContain('data-men-strip-prev="true"');
    expect(html).toContain('data-men-strip-next="true"');
    expect(html).toContain('data-men-strip="true"');
    expect(html).toContain('data-men-strip-progress="true"');

    const cardCount = (html.match(/data-men-collection-card="true"/g) ?? []).length;
    expect(cardCount).toBe(8);

    // Zero extra card chrome or mood tabs
    expect(html).not.toContain('data-inspect-notes-btn');
    expect(html).not.toContain('data-men-mood-tabs');
    expect(html).not.toContain('CURATED FOR HIM');

    // Shared ProductCard tokens, BDT pricing, and mandatory quick-action animations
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
