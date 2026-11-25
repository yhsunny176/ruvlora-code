import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  SeasonalFragrancesSection,
  WINTER_FRAGRANCES,
} from '@/components/home/seasonal-fragrances-section';

describe('SeasonalFragrancesSection (Section 6 — Winter Fragrances)', () => {
  it('defines 4 winter-demanded fragrances using real studio .webp assets and BDT pricing', () => {
    expect(WINTER_FRAGRANCES.length).toBe(4);
    for (const product of WINTER_FRAGRANCES) {
      expect(product.imageSrc).toMatch(/^\/products\/.*\.webp$/);
      expect(product.priceBdt).toBeGreaterThan(0);
    }
  });

  it('renders warm ivory #FEF9EF section background, centered Winter Fragrances header, and normal 4-column grid (no concave design)', () => {
    const html = renderToStaticMarkup(<SeasonalFragrancesSection />);

    expect(html).toContain('<section');
    expect(html).toContain('bg-[var(--color-surface-warm)]');
    expect(html).toContain('data-season="winter"');
    expect(html).toContain('aria-label="Winter Fragrances"');

    // Centered header with flanking gold hairlines & subtitle
    expect(html).toContain('data-seasonal-header="true"');
    expect(html).toContain('Winter Fragrances');
    expect(html).toContain('bg-[var(--color-accent-gold)]');
    expect(html).toContain('Most-demanded warm amber, spice &amp; woody scents for winter');

    // Normal responsive editorial card grid (no 3D concave markup)
    expect(html).toContain('data-seasonal-grid="true"');
    expect(html).toContain('grid-cols-1');
    expect(html).toContain('min-[480px]:grid-cols-2');
    expect(html).toContain('lg:grid-cols-4');
    expect(html).not.toContain('data-concave-card');
    expect(html).not.toContain('data-bestseller-viewport');

    // All 4 product cards with standard quick actions & editorial transitions
    expect(html).toContain('French Avenue Liquid Brun');
    expect(html).toContain('Rayhaan Lion');
    expect(html).toContain('French Avenue Liquid Brun Elixir');
    expect(html).toContain('Rayhaan Nocturne Gold');
    expect(html).toContain('data-favorite-btn="true"');
    expect(html).toContain('data-add-to-cart-btn="true"');
    expect(html).toContain('duration-300');
    expect(html).toContain('ease-[var(--ease-editorial)]');
    expect(html).toContain('lg:opacity-0');
    expect(html).toContain('lg:group-hover:opacity-100');

    // Bottom outline-to-solid CTA
    expect(html).toContain('data-seasonal-cta-link="true"');
    expect(html).toContain('href="/shop?season=winter"');
    expect(html).toContain('Explore Winter Collection');
    expect(html).toContain('border-[1.5px]');
    expect(html).toContain('hover:bg-[var(--color-ink-brand)]');
    expect(html).toContain('hover:text-white');
  });

  it('supports overriding season, title, and CTA props cleanly', () => {
    const html = renderToStaticMarkup(
      <SeasonalFragrancesSection
        season="summer"
        title="Summer Fragrances"
        subtitle="Crisp citrus & aquatic scents for warm days"
        ctaLabel="Explore Summer Collection"
        ctaHref="/shop?season=summer"
      />,
    );

    expect(html).toContain('data-season="summer"');
    expect(html).toContain('aria-label="Summer Fragrances"');
    expect(html).toContain('Summer Fragrances');
    expect(html).toContain('Crisp citrus &amp; aquatic scents for warm days');
    expect(html).toContain('href="/shop?season=summer"');
    expect(html).toContain('Explore Summer Collection');
  });
});
