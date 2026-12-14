import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchHeroSlides, fetchPromotionBanners } from '@/lib/hero-banners';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const banner = {
  id: 'b1',
  title: 'Winter Collection',
  linkUrl: '/shop?sort=newest',
  buttonText: 'Explore',
  desktopImageUrl: 'https://media.test/banners/a-full.webp',
  mobileImageUrl: 'https://media.test/banners/a-mobile.webp',
  altText: 'Perfume bottles on a marble pedestal',
};

describe('fetchHeroSlides', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('maps live banners to hero slides and tags the cache', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    const fetchMock = vi.fn(async () => json([banner]));
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchHeroSlides()).toEqual([
      {
        id: 'b1',
        title: 'Winter Collection',
        ctaLabel: 'Explore',
        ctaHref: '/shop?sort=newest',
        imageSrc: banner.desktopImageUrl,
        mobileImageSrc: banner.mobileImageUrl,
        imageAlt: banner.altText,
      },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/banners?location=hero',
      expect.objectContaining({ next: expect.objectContaining({ tags: ['banners'] }) }),
    );
  });

  it('fills a missing button, mobile image and alt text', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json([{ ...banner, buttonText: null, linkUrl: null, mobileImageUrl: null, altText: null }]),
      ),
    );
    expect(await fetchHeroSlides()).toEqual([
      expect.objectContaining({
        ctaLabel: 'Shop Now',
        ctaHref: '/shop',
        mobileImageSrc: banner.desktopImageUrl,
        imageAlt: 'Winter Collection',
      }),
    ]);
  });

  it('returns [] when none are live, null when the API fails', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json([])),
    );
    expect(await fetchHeroSlides()).toEqual([]);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ error: 'x' }, 500)),
    );
    expect(await fetchHeroSlides()).toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ unexpected: true })),
    );
    expect(await fetchHeroSlides()).toBeNull();
  });
});

describe('fetchPromotionBanners', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('maps live promotion banners to section props', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    const fetchMock = vi.fn(async () => json([banner]));
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchPromotionBanners()).toEqual([
      {
        heading: 'Winter Collection',
        ctaLabel: 'Explore',
        ctaHref: '/shop?sort=newest',
        imageSrc: banner.desktopImageUrl,
        mobileImageSrc: banner.mobileImageUrl,
        imageAlt: banner.altText,
        ariaLabel: 'Winter Collection promotion',
      },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/banners?location=promotion',
      expect.objectContaining({ next: expect.objectContaining({ tags: ['banners'] }) }),
    );
  });

  it('keeps the built-in CTA when the banner has none; [] none live, null API down', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json([{ ...banner, buttonText: null, linkUrl: null, mobileImageUrl: null, altText: null }]),
      ),
    );
    const [props] = (await fetchPromotionBanners()) ?? [];
    expect(props).not.toHaveProperty('ctaLabel');
    expect(props).not.toHaveProperty('ctaHref');
    expect(props).toMatchObject({
      mobileImageSrc: banner.desktopImageUrl,
      imageAlt: 'Winter Collection',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json([])),
    );
    expect(await fetchPromotionBanners()).toEqual([]);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ error: 'x' }, 500)),
    );
    expect(await fetchPromotionBanners()).toBeNull();
  });
});
