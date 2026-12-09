import { PublicBannerSchema } from '@ruvlora/shared';
import type { HeroBannerSlide } from '@/components/home/hero-banner';
import { resolveServerApiBaseUrl } from '@/lib/catalog-api';

/**
 * Live hero banners from the admin's Banners page (images on R2). `null` means the API could not
 * be reached, so the page can keep the built-in slides; `[]` means the admin has none live.
 */
export async function fetchHeroSlides(): Promise<HeroBannerSlide[] | null> {
  const apiUrl = resolveServerApiBaseUrl();
  if (!apiUrl) return null;

  try {
    const response = await fetch(`${apiUrl}/banners?location=hero`, {
      next: { revalidate: 300, tags: ['banners'] },
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return null;

    const parsed = PublicBannerSchema.array().safeParse(await response.json());
    if (!parsed.success) return null;

    return parsed.data.map((banner) => ({
      id: banner.id,
      title: banner.title,
      // The hero design always has a button; a banner without one gets the shop default.
      ctaLabel: banner.buttonText ?? 'Shop Now',
      ctaHref: banner.linkUrl ?? '/shop',
      imageSrc: banner.desktopImageUrl,
      mobileImageSrc: banner.mobileImageUrl ?? banner.desktopImageUrl,
      imageAlt: banner.altText ?? banner.title,
    }));
  } catch {
    return null;
  }
}
