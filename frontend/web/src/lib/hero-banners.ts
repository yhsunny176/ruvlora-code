import { PublicBannerSchema, type PublicBanner } from '@ruvlora/shared';
import type { HeroBannerSlide } from '@/components/home/hero-banner';
import type { PromotionBannerSectionProps } from '@/components/home/promotion-banner-section';
import { internalApiHeaders, resolveServerApiBaseUrl } from '@/lib/catalog-api';

/**
 * Live banners of one location from the admin's Banners page (images on R2). `null` means the API
 * could not be reached, so the page keeps its built-in content; `[]` means the admin has none live.
 */
async function fetchLiveBanners(location: 'hero' | 'promotion'): Promise<PublicBanner[] | null> {
  const apiUrl = resolveServerApiBaseUrl();
  if (!apiUrl) return null;

  try {
    const response = await fetch(`${apiUrl}/banners?location=${location}`, {
      next: { revalidate: 300, tags: ['banners'] },
      headers: internalApiHeaders(),
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return null;

    const parsed = PublicBannerSchema.array().safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function fetchHeroSlides(): Promise<HeroBannerSlide[] | null> {
  const banners = await fetchLiveBanners('hero');
  return (
    banners?.map((banner) => ({
      id: banner.id,
      title: banner.title,
      // The hero design always has a button; a banner without one gets the shop default.
      ctaLabel: banner.buttonText ?? 'Shop Now',
      ctaHref: banner.linkUrl ?? '/shop',
      imageSrc: banner.desktopImageUrl,
      mobileImageSrc: banner.mobileImageUrl ?? banner.desktopImageUrl,
      imageAlt: banner.altText ?? banner.title,
    })) ?? null
  );
}

/** Banners have no body text, so the section keeps its built-in description (and CTA when unset). */
export async function fetchPromotionBanners(): Promise<PromotionBannerSectionProps[] | null> {
  const banners = await fetchLiveBanners('promotion');
  return (
    banners?.map((banner) => ({
      heading: banner.title,
      ...(banner.buttonText ? { ctaLabel: banner.buttonText } : {}),
      ...(banner.linkUrl ? { ctaHref: banner.linkUrl } : {}),
      imageSrc: banner.desktopImageUrl,
      mobileImageSrc: banner.mobileImageUrl ?? banner.desktopImageUrl,
      imageAlt: banner.altText ?? banner.title,
      ariaLabel: `${banner.title} promotion`,
    })) ?? null
  );
}
