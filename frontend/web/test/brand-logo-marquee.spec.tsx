import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  BRAND_MARQUEE_ITEMS,
  BrandLogoMarquee,
  MARQUEE_CLONE_TRACK_COUNT,
} from '@/components/home/brand-logo-marquee';

describe('BrandLogoMarquee (marquee-section.jpg)', () => {
  it('renders an accessible landmark with espresso background and 112px height', () => {
    const html = renderToStaticMarkup(<BrandLogoMarquee />);

    expect(html).toContain('<section');
    expect(html).toContain('aria-label="Featured fragrance houses"');
    expect(html).toContain('bg-[var(--color-ink-brand)]');
    expect(html).toContain('h-[112px]');
    expect(html).toContain('motion-reduce:overflow-x-auto');
  });

  it('renders all 9 partner fragrance houses in exact screenshot order with CSS-masked gold logos and shop links', () => {
    const html = renderToStaticMarkup(<BrandLogoMarquee />);

    expect(BRAND_MARQUEE_ITEMS).toHaveLength(9);
    expect(BRAND_MARQUEE_ITEMS.map((item) => item.name)).toEqual([
      'Al Haramain',
      'French Avenue',
      'Afnan',
      'Ahmed Al Maghribi',
      'Rayhaan',
      'Rasasi',
      'Lattafa',
      'Khadlaj',
      'Armaf',
    ]);

    expect(html).toContain('w-[193px]');
    expect(html).toContain('bg-[var(--color-accent-gold)]');
    expect(html).toContain('group-hover:bg-[#E0AF4F]');

    for (const brand of BRAND_MARQUEE_ITEMS) {
      expect(html).toContain(`href="/shop?brand=${brand.slug}"`);
      expect(html).toContain(`aria-label="Shop ${brand.name} perfumes"`);
      expect(html).toContain(brand.logoSrc);
    }
  });

  it('keeps primary track accessible once and marks cloned marquee tracks aria-hidden with tabIndex=-1', () => {
    const html = renderToStaticMarkup(<BrandLogoMarquee />);

    const primaryMatches = html.match(/data-marquee-primary="true"/g) ?? [];
    const cloneMatches = html.match(/data-marquee-clone="true"/g) ?? [];

    expect(primaryMatches).toHaveLength(1);
    expect(cloneMatches).toHaveLength(MARQUEE_CLONE_TRACK_COUNT);
    expect(html).toContain('data-marquee-clone="true" aria-hidden="true"');
    expect(html).toContain('motion-reduce:hidden');

    // Screen readers announce each brand only once via the primary track
    for (const brand of BRAND_MARQUEE_ITEMS) {
      const labelMatches =
        html.match(new RegExp(`aria-label="Shop ${brand.name} perfumes"`, 'g')) ?? [];
      expect(labelMatches).toHaveLength(1);
    }

    // Cloned links are excluded from keyboard tab order
    const clonedTabIndexMatches = html.match(/tabindex="-1"/gi) ?? [];
    expect(clonedTabIndexMatches).toHaveLength(
      BRAND_MARQUEE_ITEMS.length * MARQUEE_CLONE_TRACK_COUNT,
    );
  });
});
