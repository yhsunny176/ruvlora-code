import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  OUR_SERVICES_PILLARS,
  OurServicesSection,
  type ServicePillarItem,
} from '@/components/home/our-services-section';

describe('OurServicesSection (Section 10 — ruvlora-design/our-services.jpg)', () => {
  it('defines exact 4 trust pillars and copy', () => {
    expect(OUR_SERVICES_PILLARS).toEqual([
      {
        id: 'source',
        title: 'Straight From The Source',
        description: '100% Genuine Fragrances, From Trusted Suppliers.',
      },
      {
        id: 'delivery',
        title: 'Delivered To Your Doorstep',
        description: 'Anywhere Across Bangladesh, All 64 Districts.',
      },
      {
        id: 'brands',
        title: 'Top Brands, One Place',
        description: 'Designer, Niche & Arabian Perfumes In One Store.',
      },
      {
        id: 'cod',
        title: 'Cash On Delivery',
        description: 'Pay When It Reaches You.',
      },
    ]);
  });

  it('renders semantic section landmark, warm services surface, and 1440px desktop grid', () => {
    const html = renderToStaticMarkup(<OurServicesSection />);

    expect(html).toContain('<section');
    expect(html).toContain('aria-label="Our services"');
    expect(html).toContain('data-our-services-section="true"');
    expect(html).toContain('bg-[var(--color-surface-services)]');
    expect(html).toContain('xl:py-[52px]');
    expect(html).toContain('max-w-[1440px]');
    expect(html).toContain('xl:px-20');
    expect(html).toContain('lg:grid-cols-4');
  });

  it('renders 4 trust pillars with double-ring gold icon badges, decorative SVGs, and 3 vertical gold dividers', () => {
    const html = renderToStaticMarkup(<OurServicesSection />);

    expect((html.match(/data-service-pillar="true"/g) ?? []).length).toBe(4);
    expect((html.match(/data-service-badge="true"/g) ?? []).length).toBe(4);
    expect((html.match(/<svg[^>]*aria-hidden="true"/g) ?? []).length).toBe(4);
    expect((html.match(/data-service-divider="true"/g) ?? []).length).toBe(3);

    expect(html).toContain('xl:h-[68px] xl:w-[68px]');
    expect(html).toContain('xl:h-[42px] xl:w-[42px]');
    expect(html).toContain('border-[var(--color-accent-gold)]');
    expect(html).toContain('bg-[var(--color-accent-gold)]');
    expect(html).toContain('xl:h-[72px]');

    const decodedHtml = html.replaceAll('&amp;', '&');
    for (const pillar of OUR_SERVICES_PILLARS) {
      expect(decodedHtml).toContain(pillar.title);
      expect(decodedHtml).toContain(pillar.description);
    }
  });

  it('applies unified storefront gutters, responsive 1-2-4 grid, overflow protection, and adaptive non-orphaned dividers', () => {
    const html = renderToStaticMarkup(<OurServicesSection />);

    expect(html).toContain('overflow-x-clip');
    expect(html).toContain('py-9 sm:py-10 md:py-11 lg:py-12 xl:py-[52px]');
    expect(html).toContain('px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20');
    expect(html).toContain('grid-cols-1');
    expect(html).toContain('sm:grid-cols-2');
    expect(html).toContain('lg:grid-cols-4');
    expect(html).toContain('border-b border-[var(--color-accent-gold)]/30 pb-6 sm:border-b-0');

    const dividerMatches = html.match(/data-service-divider="true" class="[^"]+"/g) ?? [];
    expect(dividerMatches).toHaveLength(3);
    expect(dividerMatches[0]).toContain('hidden sm:block');
    expect(dividerMatches[1]).toContain('hidden lg:block');
    expect(dividerMatches[2]).toContain('hidden sm:block');
  });

  it('supports custom pillars and ariaLabel overrides cleanly', () => {
    const customPillars: ServicePillarItem[] = [
      {
        id: 'source',
        title: 'Direct Sourcing',
        description: 'Verified fragrance distributors.',
      },
      {
        id: 'cod',
        title: 'Pay At Doorstep',
        description: 'Cash on delivery across Dhaka.',
      },
    ];

    const html = renderToStaticMarkup(
      <OurServicesSection pillars={customPillars} ariaLabel="Store guarantees" />,
    );

    expect(html).toContain('aria-label="Store guarantees"');
    expect((html.match(/data-service-pillar="true"/g) ?? []).length).toBe(2);
    expect((html.match(/data-service-badge="true"/g) ?? []).length).toBe(2);
    expect((html.match(/data-service-divider="true"/g) ?? []).length).toBe(1);
    expect(html).toContain('Direct Sourcing');
    expect(html).toContain('Pay At Doorstep');
  });
});
