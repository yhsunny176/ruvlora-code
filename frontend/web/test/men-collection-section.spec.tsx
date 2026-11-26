import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  MEN_COLLECTION_PRODUCTS,
  MEN_SCENT_MOOD_TABS,
  MenCollectionSection,
} from '@/components/home/men-collection-section';

describe("MenCollectionSection (Section 11 — Gentleman's Atelier Split Lookbook)", () => {
  it('defines 8 curated men fragrances using real studio .webp assets, BDT pricing, mood tags, and olfactory notes', () => {
    expect(MEN_COLLECTION_PRODUCTS.length).toBe(8);
    expect(MEN_SCENT_MOOD_TABS.length).toBe(4);
    for (const product of MEN_COLLECTION_PRODUCTS) {
      expect(product.imageSrc).toMatch(/^\/products\/.*\.webp$/);
      expect(product.priceBdt).toBeGreaterThan(0);
      expect(product.mood).toMatch(/^(warm-spiced|woody-oud|fresh-aromatic)$/);
      expect(product.notes.top.length).toBeGreaterThan(0);
      expect(product.notes.heart.length).toBeGreaterThan(0);
      expect(product.notes.base.length).toBeGreaterThan(0);
    }
  });

  it('renders asymmetric editorial header, scent-mood tabs, Dark Atelier Spotlight, and 8 staggered + secondary cards', () => {
    const html = renderToStaticMarkup(<MenCollectionSection />);

    expect(html).toContain('<section');
    expect(html).toContain('data-men-collection-section="true"');
    expect(html).toContain('bg-[var(--color-surface-background)]');
    expect(html).toContain('aria-label="The Gentleman&#x27;s Collection"');

    // Asymmetric editorial header with gold eyebrow, serif title, mood filter tabs & Explore link
    expect(html).toContain('data-men-collection-header="true"');
    expect(html).toContain('CURATED FOR HIM · 08 SIGNATURES');
    expect(html).toContain('The Gentleman&#x27;s Collection');
    expect(html).toContain('data-men-mood-tabs="true"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('All Signatures');
    expect(html).toContain('Warm &amp; Spiced');
    expect(html).toContain('Woody &amp; Oud');
    expect(html).toContain('Fresh &amp; Aromatic');
    expect(html).toContain('data-men-collection-cta-link="true"');
    expect(html).toContain('href="/shop?gender=male"');

    // Dark Atelier Spotlight with Top/Heart/Base olfactory notes & actions
    expect(html).toContain('data-men-spotlight="true"');
    expect(html).toContain('bg-[var(--color-surface-footer)]');
    expect(html).toContain('HOUSE SPOTLIGHT · NO. 01 / 08');
    expect(html).toContain('data-men-spotlight-notes="true"');
    expect(html).toContain('Cinnamon &amp; Cardamom');
    expect(html).toContain('Bourbon Vanilla &amp; Elemi');
    expect(html).toContain('Praline &amp; Guaiac Wood');
    expect(html).toContain('View Bottle');
    expect(html).toContain('data-spotlight-add-to-cart="true"');

    // Tier 1 staggered 2x2 grid + Tier 2 4-col secondary row = 8 total cards
    expect(html).toContain('data-men-collection-grid="true"');
    expect(html).toContain('data-men-collection-grid-secondary="true"');
    expect(html).toContain('grid-cols-2');
    expect(html).toContain('grid-cols-4');
    const cardCount = (html.match(/data-men-collection-card="true"/g) ?? []).length;
    expect(cardCount).toBe(8);
    expect(html).toContain('data-inspect-notes-btn="true"');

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

  it('supports overriding title and CTA props cleanly', () => {
    const html = renderToStaticMarkup(
      <MenCollectionSection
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
