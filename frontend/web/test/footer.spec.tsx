import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_FOOTER_SETTINGS as D, FooterSettingsSchema } from '@ruvlora/shared';
import { StorefrontFooter } from '@/components/layout/footer';
import { fetchSiteContent } from '@/lib/site-content';

vi.mock('@/lib/site-content', () => ({ fetchSiteContent: vi.fn() }));

const renderFooter = async (): Promise<string> => renderToStaticMarkup(await StorefrontFooter({}));

describe('StorefrontFooter (Section 8 — ruvlora-design/footer.jpg)', () => {
  beforeEach(() => {
    // API unreachable -> built-in footer.
    vi.mocked(fetchSiteContent).mockResolvedValue(null);
  });

  it('keeps the built-in footer valid against the shared schema', () => {
    expect(FooterSettingsSchema.parse(D)).toEqual(D);
    expect(D.informationLinks.map((item) => item.label)).toEqual([
      'Refund & Returns',
      'Shipping Details',
      'Cancellation Policy',
      'Privacy Policy',
      'Terms & Conditions',
    ]);
  });

  it('renders dark footer surface, gold Ruvlora emblem/wordmark, and tagline', async () => {
    const html = await renderFooter();

    expect(html).toContain('<footer');
    expect(html).toContain('aria-label="Storefront footer"');
    expect(html).toContain('data-storefront-footer="true"');
    expect(html).toContain('bg-footer-surface');
    expect(html).toContain('text-on-dark');

    // Gold masked logo linking home
    expect(html).toContain('aria-label="Ruvlora home"');
    expect(html).toContain('href="/"');
    expect(html).toContain('bg-accent-gold');
    expect(html).toContain('/logo/ruvlora-logo-primary.svg');

    // Exact tagline copy (HTML-encoded ampersand in static markup)
    expect(html).toContain(D.tagline!.replace('&', '&amp;'));
  });

  it('renders Information, Useful Links, and Get In Touch columns with accessible landmarks', async () => {
    const html = await renderFooter();

    expect(html).toContain('<nav aria-label="Information"');
    expect(html).toContain('<nav aria-label="Useful Links"');
    expect(html).toContain('<address');

    for (const item of D.informationLinks) {
      expect(html).toContain(item.label.replace('&', '&amp;'));
      expect(html).toContain(`href="${item.href}"`);
    }

    for (const item of D.usefulLinks) {
      expect(html).toContain(item.label);
      expect(html).toContain(`href="${item.href}"`);
    }

    expect(html).toContain('Get In Touch');
    expect(html).toContain('href="tel:+8801751832763"');
    expect(html).toContain('+8801751832763');
    expect(html).toContain('Bashundhara R/A, 1219');
    expect(html).toContain('Dhaka, Bangladesh');
  });

  it('renders full-width bottom hairline divider, copyright, Follow Us social links, and GSAP reveal targets', async () => {
    const html = await renderFooter();

    expect(html).toContain('border-footer-border w-full border-t');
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

  it('uses unified storefront responsive gutters, stacking grid, and >=44px mobile tap targets', async () => {
    const html = await renderFooter();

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

  it('renders saved footer settings instead of the built-in footer', async () => {
    vi.mocked(fetchSiteContent).mockResolvedValue({
      footer: {
        tagline: null,
        phone: '+880 1700-000000',
        addressLines: ['Gulshan 2'],
        socialLinks: [
          { network: 'tiktok', url: 'https://www.tiktok.com/@ruvlora' },
          { network: 'whatsapp', url: 'https://wa.me/8801700000000' },
        ],
        informationLinks: [{ label: 'About Us', href: '/about' }],
        usefulLinks: [],
      },
    });
    const html = await renderFooter();

    expect(html).toContain('href="tel:+8801700000000"');
    expect(html).toContain('+880 1700-000000');
    expect(html).toContain('Gulshan 2');
    expect(html).not.toContain('Bashundhara');
    expect(html).not.toContain('Your Scent');
    expect(html).toContain('href="/about"');
    expect(html).not.toContain('href="/refund-returns"');
    expect(html).toContain('TikTok');
    expect(html).toContain('href="https://wa.me/8801700000000"');
    expect(html).not.toContain('Facebook');
  });

  it('always links My Orders under Useful Links, once, even with a saved footer', async () => {
    expect((await renderFooter()).match(/href="\/account\/orders"/g)).toHaveLength(1);

    vi.mocked(fetchSiteContent).mockResolvedValue({
      footer: {
        ...D,
        usefulLinks: [{ label: 'Orders', href: '/account/orders' }],
      },
    });
    const html = await renderFooter();
    expect(html.match(/href="\/account\/orders"/g)).toHaveLength(1);
    expect(html).not.toContain('My Orders');
  });

  it('falls back to the built-in footer when settings exist but no footer is saved', async () => {
    vi.mocked(fetchSiteContent).mockResolvedValue({});
    const html = await renderFooter();
    expect(html).toContain('Bashundhara R/A, 1219');
    expect(html).toContain('href="https://www.facebook.com/ruvlora"');
  });

  it('hides Follow Us when no social links are saved', async () => {
    vi.mocked(fetchSiteContent).mockResolvedValue({ footer: { ...D, socialLinks: [] } });
    expect(await renderFooter()).not.toContain('Follow Us:');
  });
});
