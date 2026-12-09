import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchSiteContent } from '@/lib/site-content';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const footer = {
  tagline: 'Luxury fragrances',
  phone: '+8801751832763',
  addressLines: ['Dhaka, Bangladesh'],
  socialLinks: [{ network: 'facebook', url: 'https://www.facebook.com/ruvlora' }],
  informationLinks: [{ label: 'Privacy Policy', href: '/privacy-policy' }],
  usefulLinks: [{ label: 'All Perfumes', href: '/shop' }],
};

describe('fetchSiteContent', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('returns parsed keys and tags the cache with site-settings', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    const fetchMock = vi.fn(async () => json({ footer }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await fetchSiteContent()).toEqual({ footer });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/settings/public',
      expect.objectContaining({ next: { revalidate: 300, tags: ['site-settings'] } }),
    );
  });

  it('drops only a malformed key and keeps the others', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json({
          footer,
          menu: { items: [{ id: 'x', label: 'X', href: 'javascript:alert(1)', visible: true }] },
          unknown_key: { a: 1 },
        }),
      ),
    );

    const content = await fetchSiteContent();
    expect(content).toEqual({ footer });
    expect(content?.menu).toBeUndefined();
  });

  it('returns null when the API is down, errors or is not configured', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );
    expect(await fetchSiteContent()).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ error: 'x' }, 500)),
    );
    expect(await fetchSiteContent()).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(['not', 'an', 'object'])),
    );
    expect(await fetchSiteContent()).toBeNull();

    vi.stubEnv('API_PROXY_TARGET', '');
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    expect(await fetchSiteContent()).toBeNull();
  });
});
