import { BRAND_MARQUEE_ITEMS, type BrandMarqueeItem } from '@/components/home/brand-logo-marquee';

interface ApiBrandRecord {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  isActive?: boolean;
}

function resolveServerApiBaseUrl(): string | null {
  const raw = (process.env.API_PROXY_TARGET || process.env.NEXT_PUBLIC_API_URL || '').trim();
  if (!raw || (!raw.startsWith('http://') && !raw.startsWith('https://'))) {
    return null;
  }
  return raw.replace(/\/+$/, '');
}

export async function fetchMarqueeBrands(): Promise<readonly BrandMarqueeItem[]> {
  const apiUrl = resolveServerApiBaseUrl();
  if (!apiUrl) {
    return BRAND_MARQUEE_ITEMS;
  }

  try {
    const response = await fetch(`${apiUrl}/catalog/brands`, {
      next: { revalidate: 60, tags: ['brands'] },
      signal: AbortSignal.timeout(3500),
    });

    if (!response.ok) {
      return BRAND_MARQUEE_ITEMS;
    }

    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) {
      return BRAND_MARQUEE_ITEMS;
    }

    const liveItems: BrandMarqueeItem[] = [];
    for (const item of payload as ApiBrandRecord[]) {
      const logoSrc = item.logoUrl?.trim();
      if (!item.id || !item.name || !item.slug || !logoSrc) {
        continue;
      }
      liveItems.push({
        id: item.id,
        name: item.name,
        slug: item.slug,
        logoSrc,
        href: `/shop?brand=${encodeURIComponent(item.slug)}`,
      });
    }

    return liveItems.length > 0 ? liveItems : BRAND_MARQUEE_ITEMS;
  } catch {
    return BRAND_MARQUEE_ITEMS;
  }
}
