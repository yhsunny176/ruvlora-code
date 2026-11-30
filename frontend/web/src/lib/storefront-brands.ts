import type { BrandMarqueeItem } from '@/components/home/brand-logo-marquee';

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

/** Live brands with a logo for the home marquee; any failure gives [] so the page hides it. */
export async function fetchMarqueeBrands(): Promise<readonly BrandMarqueeItem[]> {
  const apiUrl = resolveServerApiBaseUrl();
  if (!apiUrl) {
    return [];
  }

  try {
    const response = await fetch(`${apiUrl}/catalog/brands`, {
      next: { revalidate: 60, tags: ['brands'] },
      signal: AbortSignal.timeout(3500),
    });

    if (!response.ok) {
      return [];
    }

    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) {
      return [];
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

    return liveItems;
  } catch {
    return [];
  }
}
