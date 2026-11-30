import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { BrandLogoMarquee, MARQUEE_CLONE_TRACK_COUNT } from '@/components/home/brand-logo-marquee';
import { BRAND_MARQUEE_ITEMS } from './fixtures/home-products';

describe('BrandLogoMarquee (marquee-section.jpg)', () => {
  it('renders an accessible landmark with espresso background and 112px desktop height', () => {
    const html = renderToStaticMarkup(<BrandLogoMarquee brands={BRAND_MARQUEE_ITEMS} />);

    expect(html).toContain('<section');
    expect(html).toContain('aria-label="Featured fragrance houses"');
    expect(html).toContain('bg-brand');
    expect(html).toContain('xl:h-[112px]');
    expect(html).toContain('motion-reduce:overflow-x-auto');
  });

  it('renders all 9 partner fragrance houses in exact screenshot order with CSS-masked gold logos and shop links', () => {
    const html = renderToStaticMarkup(<BrandLogoMarquee brands={BRAND_MARQUEE_ITEMS} />);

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

    expect(html).toContain('xl:w-[193px]');
    expect(html).toContain('bg-accent-gold');
    expect(html).toContain('group-hover:bg-[#E0AF4F]');

    for (const brand of BRAND_MARQUEE_ITEMS) {
      expect(html).toContain(`href="/shop?brand=${brand.slug}"`);
      expect(html).toContain(`aria-label="Shop ${brand.name} perfumes"`);
      expect(html).toContain(brand.logoSrc);
    }
  });

  it('keeps primary track accessible once and marks cloned marquee tracks aria-hidden with tabIndex=-1', () => {
    const html = renderToStaticMarkup(<BrandLogoMarquee brands={BRAND_MARQUEE_ITEMS} />);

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

  it('adapts band height, proportional logo slots, edge masks, and touch/reduced-motion scroll fallback across 320px-1440px', () => {
    const html = renderToStaticMarkup(<BrandLogoMarquee brands={BRAND_MARQUEE_ITEMS} />);

    // Proportional container height ramp
    expect(html).toContain('h-[72px]');
    expect(html).toContain('sm:h-[84px]');
    expect(html).toContain('md:h-[92px]');
    expect(html).toContain('lg:h-[102px]');
    expect(html).toContain('xl:h-[112px]');

    // Proportional 193:112 cell width ramp
    expect(html).toContain('w-[124px]');
    expect(html).toContain('sm:w-[145px]');
    expect(html).toContain('md:w-[159px]');
    expect(html).toContain('lg:w-[176px]');
    expect(html).toContain('xl:w-[193px]');

    // Mobile/tablet edge masks hidden at desktop xl+ and reduced-motion scroll mode
    expect(html).toContain('data-marquee-edge="left"');
    expect(html).toContain('data-marquee-edge="right"');
    expect(html).toContain('xl:hidden');

    // Touch & reduced-motion scroll snap + WCAG >=44px link target
    expect(html).toContain('touch-pan-y');
    expect(html).toContain('motion-reduce:touch-pan-x');
    expect(html).toContain('motion-reduce:snap-x');
    expect(html).toContain('motion-reduce:snap-mandatory');
    expect(html).toContain('motion-reduce:snap-start');
    expect(html).toContain('motion-reduce:px-3');
    expect(html).toContain('min-h-[44px] w-full min-w-[44px]');
  });

  it('renders external Cloudflare R2 brand logos as <img> tags with shop links', () => {
    const html = renderToStaticMarkup(
      <BrandLogoMarquee
        brands={[
          {
            id: 'brand-r2-1',
            name: 'French Avenue',
            slug: 'french-avenue',
            logoSrc: 'https://pub-123.r2.dev/brands/french-avenue.svg',
            href: '/shop?brand=french-avenue',
          },
        ]}
      />,
    );

    expect(html).toContain('<img');
    expect(html).toContain('src="https://pub-123.r2.dev/brands/french-avenue.svg"');
    expect(html).toContain('href="/shop?brand=french-avenue"');
    expect(html).toContain('aria-label="Shop French Avenue perfumes"');
  });
});
