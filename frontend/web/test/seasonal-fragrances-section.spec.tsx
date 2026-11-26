import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  SeasonalFragrancesSection,
  WINTER_FRAGRANCES,
} from '@/components/home/seasonal-fragrances-section';

describe('SeasonalFragrancesSection (Section 6 — Winter’s Most Wanted Scents)', () => {
  it('defines at least 12 winter-demanded fragrances using real studio .webp assets and BDT pricing', () => {
    expect(WINTER_FRAGRANCES.length).toBeGreaterThanOrEqual(12);
    expect(WINTER_FRAGRANCES.length).toBe(12);
    for (const product of WINTER_FRAGRANCES) {
      expect(product.imageSrc).toMatch(/^\/products\/.*\.webp$/);
      expect(product.priceBdt).toBeGreaterThan(0);
    }
  });

  it('renders warm ivory #FEF9EF section background, engaging Winter title, 1-col mobile (capped to 4) / 2-col sm / 4-col lg grid, and View All CTA', () => {
    const html = renderToStaticMarkup(<SeasonalFragrancesSection />);

    expect(html).toContain('<section');
    expect(html).toContain('bg-[var(--color-surface-warm)]');
    expect(html).toContain('data-season="winter"');
    expect(html).toContain('aria-label="Winter’s Most Wanted Scents"');

    // Centered header with flanking gold hairlines & engaging subtitle
    expect(html).toContain('data-seasonal-header="true"');
    expect(html).toContain('Winter’s Most Wanted Scents');
    expect(html).toContain('bg-[var(--color-accent-gold)]');
    expect(html).toContain(
      'Rich vanilla, smoky oud &amp; warm amber — the fragrances everyone is reaching for this winter.',
    );

    // Normal responsive editorial card grid: 1-col mobile (cards 5-12 hidden below sm), 2-col sm, 4-col lg
    expect(html).toContain('data-seasonal-grid="true"');
    expect(html).toContain('grid-cols-1');
    expect(html).toContain('sm:grid-cols-2');
    expect(html).toContain('lg:grid-cols-4');
    expect(html).toContain('hidden sm:block');
    expect(html).not.toContain('data-concave-card');
    expect(html).not.toContain('data-bestseller-viewport');

    // Verify 12 product cards with standard quick actions & editorial transitions
    const cardCount = (html.match(/data-seasonal-card="true"/g) ?? []).length;
    expect(cardCount).toBe(12);
    const mobileHiddenCount = (html.match(/hidden sm:block/g) ?? []).length;
    expect(mobileHiddenCount).toBe(8);

    expect(html).toContain('French Avenue Liquid Brun');
    expect(html).toContain('Rayhaan Lion');
    expect(html).toContain('French Avenue Spiced Vanilla Reserve');
    expect(html).toContain('Rayhaan Royal Ambergris');
    expect(html).toContain('৳');
    expect(html).not.toContain('Tk.');
    expect(html).toContain('data-favorite-btn="true"');
    expect(html).toContain('data-add-to-cart-btn="true"');
    expect(html).toContain('duration-300');
    expect(html).toContain('ease-[var(--ease-editorial)]');
    expect(html).toContain('lg:opacity-0');
    expect(html).toContain('lg:group-hover:opacity-100');

    // Bottom outline-to-solid View All CTA
    expect(html).toContain('data-seasonal-cta-link="true"');
    expect(html).toContain('href="/shop?season=winter"');
    expect(html).toContain('View All Winter Collection');
    expect(html).toContain('border-[1.5px]');
    expect(html).toContain('hover:bg-[var(--color-ink-brand)]');
    expect(html).toContain('hover:text-white');
  });

  it('supports overriding season, title, and CTA props cleanly', () => {
    const html = renderToStaticMarkup(
      <SeasonalFragrancesSection
        season="summer"
        title="Summer’s Signature Scents"
        subtitle="Crisp citrus & aquatic scents for warm days"
        ctaLabel="View All Summer Collection"
        ctaHref="/shop?season=summer"
      />,
    );

    expect(html).toContain('data-season="summer"');
    expect(html).toContain('aria-label="Summer’s Signature Scents"');
    expect(html).toContain('Summer’s Signature Scents');
    expect(html).toContain('Crisp citrus &amp; aquatic scents for warm days');
    expect(html).toContain('href="/shop?season=summer"');
    expect(html).toContain('View All Summer Collection');
  });
});
