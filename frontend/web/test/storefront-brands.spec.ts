import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchMarqueeBrands } from '@/lib/storefront-brands';

function brandsResponse(items: unknown[]) {
  return new Response(JSON.stringify(items), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('fetchMarqueeBrands', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('returns live brands that have a logo', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        brandsResponse([
          { id: 'b1', name: 'Afnan', slug: 'afnan', logoUrl: 'https://cdn.test/afnan.svg' },
          { id: 'b2', name: 'No Logo', slug: 'no-logo', logoUrl: null },
        ]),
      ),
    );
    const brands = await fetchMarqueeBrands();
    expect(brands.map((b) => b.slug)).toEqual(['afnan']);
    expect(brands[0]?.href).toBe('/shop?brand=afnan');
  });

  it('returns no brands, never placeholder logos, when the API fails or has none', async () => {
    vi.stubEnv('API_PROXY_TARGET', 'http://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('nope', { status: 500 })),
    );
    expect(await fetchMarqueeBrands()).toEqual([]);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => brandsResponse([])),
    );
    expect(await fetchMarqueeBrands()).toEqual([]);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('down');
      }),
    );
    expect(await fetchMarqueeBrands()).toEqual([]);
  });

  it('returns no brands when no API is configured', async () => {
    vi.stubEnv('API_PROXY_TARGET', '');
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    expect(await fetchMarqueeBrands()).toEqual([]);
  });
});
