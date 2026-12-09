import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DEFAULT_FOOTER_SETTINGS, type FooterSettings } from '@ruvlora/shared';
import { FooterForm } from '@/components/content/footer-form';
import { footerFormToInput, footerToForm } from '@/lib/admin-footer-client';

describe('footer form', () => {
  it('starts from the built-in footer when nothing is saved and round-trips it', () => {
    const form = footerToForm(null);
    expect(form.addressLines).toBe('Bashundhara R/A, 1219\nDhaka, Bangladesh');
    expect(form.social.facebook).toBe('https://www.facebook.com/ruvlora');
    expect(form.social.tiktok).toBe('');
    expect(footerFormToInput(form)).toEqual({ ok: true, input: DEFAULT_FOOTER_SETTINGS });
  });

  it('drops blank address lines, social URLs and fully empty link rows', () => {
    const form = footerToForm(null);
    const result = footerFormToInput({
      ...form,
      tagline: '  ',
      phone: '',
      addressLines: 'Gulshan 2\n\n  Dhaka  \n',
      social: { facebook: '', instagram: '', whatsapp: 'https://wa.me/8801700000000', tiktok: '' },
      informationLinks: [
        { label: 'About', href: '/about' },
        { label: ' ', href: '' },
      ],
      usefulLinks: [],
    });
    expect(result).toEqual({
      ok: true,
      input: {
        tagline: null,
        phone: null,
        addressLines: ['Gulshan 2', 'Dhaka'],
        socialLinks: [{ network: 'whatsapp', url: 'https://wa.me/8801700000000' }],
        informationLinks: [{ label: 'About', href: '/about' }],
        usefulLinks: [],
      },
    });
  });

  it('keys errors to the field that caused them', () => {
    const result = footerFormToInput({
      ...footerToForm(null),
      addressLines: 'a\nb\nc\nd',
      social: { facebook: 'http://facebook.com/x', instagram: '', whatsapp: '', tiktok: '' },
      usefulLinks: [
        { label: '', href: '' },
        { label: 'Shop', href: '/shop' },
        { label: 'Bad', href: 'javascript:alert(1)' },
        { label: '', href: '/x' },
      ],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.addressLines).toBeTruthy();
    expect(result.errors['social.facebook']).toBe('Use an https:// link');
    expect(result.errors['usefulLinks.2.href']).toMatch(/site path/);
    expect(result.errors['usefulLinks.3.label']).toBe('Required');
    expect(result.errors['usefulLinks.1.href']).toBeUndefined();
  });
});

describe('FooterForm', () => {
  const render = (initial: FooterSettings | null): string =>
    renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <FooterForm initial={initial} />
      </QueryClientProvider>,
    );

  it('prefills the built-in footer when nothing is saved', () => {
    const html = render(null);
    expect(html).toContain('https://www.facebook.com/ruvlora');
    expect(html).toContain('value="/refund-returns"');
    expect(html).toContain('Bashundhara R/A, 1219');
    for (const label of ['Facebook', 'Instagram', 'WhatsApp', 'TikTok'])
      expect(html).toContain(label);
  });

  it('shows saved values and a hidden-column note for an empty list', () => {
    const html = render({ ...DEFAULT_FOOTER_SETTINGS, usefulLinks: [], phone: '+8801700000000' });
    expect(html).toContain('value="+8801700000000"');
    expect(html).toContain('No links. Column hidden.');
  });
});
