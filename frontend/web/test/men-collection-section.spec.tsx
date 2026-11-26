import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  MEN_COLLECTION_PRODUCTS,
  MenCollectionSection,
} from '@/components/home/men-collection-section';

describe("MenCollectionSection (Section 11 — The Gentleman's Collection)", () => {
  it('defines 4 curated men fragrances using real studio .webp assets and BDT pricing', () => {
    expect(MEN_COLLECTION_PRODUCTS.length).toBe(4);
    for (const product of MEN_COLLECTION_PRODUCTS) {
      expect(product.imageSrc).toMatch(/^\/products\/.*\.webp$/);
      expect(product.priceBdt).toBeGreaterThan(0);
    }
  });

  it('renders centered serif heading flanked by gold hairlines, 4-col grid, and shared ProductCard tokens', () => {
    const html = renderToStaticMarkup(<MenCollectionSection />);

    expect(html).toContain('<section');
    expect(html).toContain('data-men-collection-section="true"');
    expect(html).toContain('bg-[var(--color-surface-background)]');
    expect(html).toContain('aria-label="The Gentleman&#x27;s Collection"');

    // Centered header with symmetrical gold hairlines
    expect(html).toContain('data-men-collection-header="true"');
    expect(html).toContain('The Gentleman&#x27;s Collection');
    expect(html).toContain('bg-[var(--color-accent-gold)]');
    expect(html).toContain('w-[40px]');

    // 4-column desktop grid & 4 cards
    expect(html).toContain('data-men-collection-grid="true"');
    expect(html).toContain('grid-cols-4');
    const cardCount = (html.match(/data-men-collection-card="true"/g) ?? []).length;
    expect(cardCount).toBe(4);

    // Shared ProductCard tokens, BDT pricing, and mandatory quick-action animations
    expect(html).toContain('bg-[#F0F0F4]');
    expect(html).toContain('aspect-[302/360]');
    expect(html).toContain('French Avenue Liquid Brun');
    expect(html).toContain('Rayhaan Lion');
    expect(html).toContain('৳2750');
    expect(html).toContain('৳3200');
    expect(html).not.toContain('Tk.');
    expect(html).toContain('line-through');
    expect(html).toContain('tabular-nums');
    expect(html).toContain('data-favorite-btn="true"');
    expect(html).toContain('data-add-to-cart-btn="true"');
    expect(html).toContain('duration-300');
    expect(html).toContain('ease-[var(--ease-editorial)]');
    expect(html).toContain('lg:opacity-0');
    expect(html).toContain('lg:group-hover:opacity-100');

    // No bottom CTA rendered by default to match gentleman's-collection.jpg
    expect(html).not.toContain('data-men-collection-cta-link="true"');
  });

  it('renders optional bottom outline-to-solid CTA when ctaLabel and ctaHref are provided', () => {
    const html = renderToStaticMarkup(
      <MenCollectionSection ctaLabel="View All Men's Fragrances" ctaHref="/shop?gender=male" />,
    );

    expect(html).toContain('data-men-collection-cta-link="true"');
    expect(html).toContain('href="/shop?gender=male"');
    expect(html).toContain('View All Men&#x27;s Fragrances');
    expect(html).toContain('border-[1.5px]');
    expect(html).toContain('hover:bg-[var(--color-ink-brand)]');
  });
});
