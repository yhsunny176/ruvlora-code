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
    expect(html).toContain('py-[52px]');
    expect(html).toContain('max-w-[1440px]');
    expect(html).toContain('px-20');
    expect(html).toContain('grid-cols-4');
  });

  it('renders 4 trust pillars with double-ring gold icon badges, decorative SVGs, and 3 vertical gold dividers', () => {
    const html = renderToStaticMarkup(<OurServicesSection />);

    expect((html.match(/data-service-pillar="true"/g) ?? []).length).toBe(4);
    expect((html.match(/data-service-badge="true"/g) ?? []).length).toBe(4);
    expect((html.match(/<svg[^>]*aria-hidden="true"/g) ?? []).length).toBe(4);
    expect((html.match(/data-service-divider="true"/g) ?? []).length).toBe(3);

    expect(html).toContain('h-[68px] w-[68px]');
    expect(html).toContain('h-[42px] w-[42px]');
    expect(html).toContain('border-[var(--color-accent-gold)]');
    expect(html).toContain('bg-[var(--color-accent-gold)]');
    expect(html).toContain('h-[72px] w-px');

    const decodedHtml = html.replaceAll('&amp;', '&');
    for (const pillar of OUR_SERVICES_PILLARS) {
      expect(decodedHtml).toContain(pillar.title);
      expect(decodedHtml).toContain(pillar.description);
    }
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
