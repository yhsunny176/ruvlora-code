import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchFeaturedReviews,
  fetchHeroBadges,
  fetchMenuNavItems,
  fetchSiteContent,
} from '@/lib/site-content';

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

describe('fetchMenuNavItems', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('returns the saved menu in order without hidden items', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    const items = [
      { id: 'sale', label: 'Offers', href: '/shop?sale=true', visible: true },
      { id: 'home', label: 'HOME', href: '/', visible: false },
      { id: 'gifts', label: 'Gifts', href: '/shop?tag=gift', visible: true },
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ menu: { items } })),
    );

    expect((await fetchMenuNavItems()).map((i) => i.id)).toEqual(['sale', 'gifts']);
  });

  it('falls back to the built-in 7 items when nothing is saved or the API is down', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({})),
    );
    expect(await fetchMenuNavItems()).toHaveLength(7);

    vi.stubEnv('API_PROXY_TARGET', '');
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    expect((await fetchMenuNavItems())[3]?.id).toBe('brands');
  });
});

describe('fetchHeroBadges', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('returns the saved badges in order', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    const items = [{ icon: 'cod', title: 'Pay Later', text: 'Cash when it arrives.' }];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ hero_badges: { items } })),
    );
    expect(await fetchHeroBadges()).toEqual(items);
  });

  it('falls back to the built-in 4 badges when none saved, invalid, or the API is down', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ hero_badges: { items: [] } })),
    );
    expect((await fetchHeroBadges()).map((b) => b.icon)).toEqual([
      'source',
      'delivery',
      'brands',
      'cod',
    ]);

    vi.stubEnv('API_PROXY_TARGET', '');
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    expect(await fetchHeroBadges()).toHaveLength(4);
  });
});

describe('fetchFeaturedReviews', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const review = {
    id: '123e4567-e89b-12d3-a456-426614174023',
    name: 'Rahim',
    city: 'Dhaka',
    rating: 5,
    comment: 'Lasts all day',
    verifiedPurchase: true,
    createdAt: '2026-12-09T04:00:00.000Z',
  };

  it('returns parsed reviews, refreshed by both review and settings changes', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    const fetchMock = vi.fn(async () => json([review]));
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchFeaturedReviews()).toEqual([review]);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/reviews/featured',
      expect.objectContaining({
        next: { revalidate: 300, tags: ['reviews', 'site-settings'] },
      }),
    );
  });

  it('hides the strip on bad data or an API error', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json([{ id: 'x' }])),
    );
    expect(await fetchFeaturedReviews()).toEqual([]);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({}, 500)),
    );
    expect(await fetchFeaturedReviews()).toEqual([]);
  });
});
