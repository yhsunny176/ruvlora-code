import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  FOOTER_CONTACT_INFO,
  FOOTER_INFORMATION_LINKS,
  FOOTER_SOCIAL_LINKS,
  FOOTER_TAGLINE,
  FOOTER_USEFUL_LINKS,
  StorefrontFooter,
} from '@/components/layout/footer';

describe('StorefrontFooter (Section 8 — ruvlora-design/footer.jpg)', () => {
  it('defines exact Information, Useful Links, Contact, and Social constants', () => {
    expect(FOOTER_INFORMATION_LINKS.map((item) => item.label)).toEqual([
      'Refund & Returns',
      'Shipping Details',
      'Cancellation Policy',
      'Privacy Policy',
      'Terms & Conditions',
    ]);
    expect(FOOTER_USEFUL_LINKS.map((item) => item.label)).toEqual([
      'All Perfumes',
      'Brands',
      'Men',
      'Women',
      'Sale',
    ]);
    expect(FOOTER_CONTACT_INFO).toEqual({
      phoneDisplay: '+8801751832763',
      phoneHref: 'tel:+8801751832763',
      addressLine1: 'Bashundhara R/A, 1219',
      addressLine2: 'Dhaka, Bangladesh',
    });
    expect(FOOTER_SOCIAL_LINKS.map((item) => item.label)).toEqual(['Facebook', 'Instagram']);
  });

  it('renders dark footer surface, gold Ruvlora emblem/wordmark, and tagline', () => {
    const html = renderToStaticMarkup(<StorefrontFooter />);

    expect(html).toContain('<footer');
    expect(html).toContain('aria-label="Storefront footer"');
    expect(html).toContain('data-storefront-footer="true"');
    expect(html).toContain('bg-[var(--color-surface-footer)]');
    expect(html).toContain('text-[var(--color-ink-on-dark)]');

    // Gold masked logo linking home
    expect(html).toContain('aria-label="Ruvlora home"');
    expect(html).toContain('href="/"');
    expect(html).toContain('bg-[var(--color-accent-gold)]');
    expect(html).toContain('/logo/ruvlora-logo-primary.svg');

    // Exact tagline copy (HTML-encoded ampersand in static markup)
    expect(html).toContain(FOOTER_TAGLINE.replace('&', '&amp;'));
  });

  it('renders Information, Useful Links, and Get In Touch columns with accessible landmarks', () => {
    const html = renderToStaticMarkup(<StorefrontFooter />);

    expect(html).toContain('<nav aria-label="Information"');
    expect(html).toContain('<nav aria-label="Useful Links"');
    expect(html).toContain('<address');

    for (const item of FOOTER_INFORMATION_LINKS) {
      expect(html).toContain(item.label.replace('&', '&amp;'));
      expect(html).toContain(`href="${item.href}"`);
    }

    for (const item of FOOTER_USEFUL_LINKS) {
      expect(html).toContain(item.label);
      expect(html).toContain(`href="${item.href}"`);
    }

    expect(html).toContain('Get In Touch');
    expect(html).toContain('href="tel:+8801751832763"');
    expect(html).toContain('+8801751832763');
    expect(html).toContain('Bashundhara R/A, 1219');
    expect(html).toContain('Dhaka, Bangladesh');
  });

  it('renders full-width bottom hairline divider, copyright, Follow Us social links, and GSAP reveal targets', () => {
    const html = renderToStaticMarkup(<StorefrontFooter />);

    expect(html).toContain('border-t border-[var(--color-border-footer)]');
    expect(html).toContain('Ruvlora. All Rights Reserved.');
    expect(html).toContain('Follow Us:');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('Facebook');
    expect(html).toContain('Instagram');
    expect(html).toContain('<svg');

    // GSAP reveal markers & reduced-motion guards
    const columnCount = (html.match(/data-footer-column="true"/g) ?? []).length;
    expect(columnCount).toBe(4);
    expect(html).toContain('data-footer-bottom="true"');
    expect(html).toContain('motion-reduce:transition-none');
  });

  it('uses unified storefront responsive gutters, stacking grid, and >=44px mobile tap targets', () => {
    const html = renderToStaticMarkup(<StorefrontFooter />);

    expect(html).toContain('px-3');
    expect(html).toContain('sm:px-6');
    expect(html).toContain('md:px-8');
    expect(html).toContain('lg:px-12');
    expect(html).toContain('xl:px-20');
    expect(html).toContain('grid-cols-1');
    expect(html).toContain('sm:grid-cols-3');
    expect(html).toContain('lg:flex-row');
    expect(html).toContain('min-h-[44px]');
    expect(html).toContain('md:min-h-0');
  });
});
