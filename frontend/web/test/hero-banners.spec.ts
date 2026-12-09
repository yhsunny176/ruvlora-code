import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchHeroSlides } from '@/lib/hero-banners';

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
