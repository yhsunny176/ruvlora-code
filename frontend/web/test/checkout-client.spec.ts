import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CheckoutApiError,
  FALLBACK_CHECKOUT_ZONES,
  fetchCheckoutDeliveryZones,
  fetchOrderTracking,
  previewCheckoutCoupon,
  submitCodCheckout,
  zoneSlugForDistrict,
  type CheckoutOrderSubmission,
} from '@/lib/checkout-client';
import type { CartItem } from '@/stores/cart-store';
import { INVOICE_FIXTURE } from './fixtures/invoice';

const dummyItem: CartItem = {
  id: 'rayhaan-lion:100',
  productId: 'rayhaan-lion',
  variantId: 'rayhaan-lion-100',
  slug: 'rayhaan-lion',
  name: 'Rayhaan Lion',
  brand: 'Rayhaan',
  concentration: 'EDP',
  sizeMl: 100,
  priceBdt: 2707,
  imageSrc: '/lion.webp',
  imageAlt: 'Lion',
  quantity: 1,
  maxStock: 10,
};

const submission: CheckoutOrderSubmission = {
  customerName: 'Test Customer',
  customerPhone: '01711111111',
  deliveryDistrict: 'Dhaka',
  deliveryCity: 'Gulshan',
  deliveryAddress: 'House 1, Road 2',
  deliveryZone: FALLBACK_CHECKOUT_ZONES[0]!,
  items: [dummyItem],
};

describe('submitCodCheckout', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('never fakes a receipt when the API is configured but an item has no live variant ID', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const error = await submitCodCheckout(submission).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(CheckoutApiError);
    expect((error as CheckoutApiError).message).toMatch(/remove .* re-add/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sends the district so the API can check it against the delivery zone', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    const fetchSpy = vi.fn(
      async () =>
        new Response(JSON.stringify({ orderNumber: 'RL-1', breakdown: {} }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchSpy);

    await submitCodCheckout({
      ...submission,
      deliveryZone: { ...FALLBACK_CHECKOUT_ZONES[0]!, id: '123e4567-e89b-12d3-a456-426614174000' },
      items: [{ ...dummyItem, variantId: '123e4567-e89b-12d3-a456-426614174001' }],
    });

    const init = (fetchSpy.mock.calls[0] as unknown[])[1] as RequestInit;
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body['deliveryDistrict']).toBe('Dhaka');
    expect(body['deliveryCity']).toBe('Gulshan');
  });

  it('keeps the invoice the API sent and drops a malformed one', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    const respond = (invoice: unknown) =>
      vi.stubGlobal(
        'fetch',
        vi.fn(
          async () =>
            new Response(
              JSON.stringify({ orderNumber: 'RL-20261210-AB12', breakdown: {}, invoice }),
              {
                status: 201,
                headers: { 'content-type': 'application/json' },
              },
            ),
        ),
      );
    const live = {
      ...submission,
      deliveryZone: { ...FALLBACK_CHECKOUT_ZONES[0]!, id: '123e4567-e89b-12d3-a456-426614174000' },
      items: [{ ...dummyItem, variantId: '123e4567-e89b-12d3-a456-426614174001' }],
    };
    const invoice = { ...INVOICE_FIXTURE };

    respond(invoice);
    expect((await submitCodCheckout(live)).invoice).toEqual(invoice);

    respond({ orderNumber: 'RL-20261210-AB12' });
    expect((await submitCodCheckout(live)).invoice).toBeNull();
  });

  it('never fakes a receipt when no API is configured (F-23)', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    const error = await submitCodCheckout(submission).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(CheckoutApiError);
    expect((error as CheckoutApiError).statusCode).toBe(503);
  });

  it('never makes up an order number when the success response has none (F-35)', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ status: 'pending', breakdown: {} }), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    );

    const error = await submitCodCheckout({
      ...submission,
      deliveryZone: { ...FALLBACK_CHECKOUT_ZONES[0]!, id: '123e4567-e89b-12d3-a456-426614174000' },
      items: [{ ...dummyItem, variantId: '123e4567-e89b-12d3-a456-426614174001' }],
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(CheckoutApiError);
    expect((error as CheckoutApiError).message).toMatch(/My Orders/);
  });
});

describe('zoneSlugForDistrict', () => {
  it('maps Dhaka city to Inside Dhaka and far districts to Outside Dhaka', () => {
    expect(zoneSlugForDistrict('Dhaka', 'Gulshan')).toBe('inside-dhaka');
    expect(zoneSlugForDistrict('Dhaka')).toBe('inside-dhaka');
    expect(zoneSlugForDistrict('Chattogram', 'Agrabad')).toBe('outside-dhaka');
  });

  it('maps the outer Dhaka areas, Gazipur and Narayanganj to Sub Dhaka', () => {
    expect(zoneSlugForDistrict('Dhaka', 'Savar')).toBe('sub-dhaka');
    expect(zoneSlugForDistrict('Dhaka', 'Keraniganj')).toBe('sub-dhaka');
    expect(zoneSlugForDistrict('Gazipur')).toBe('sub-dhaka');
    expect(zoneSlugForDistrict('Narayanganj', 'Rupganj')).toBe('sub-dhaka');
  });

  it('selects no zone until a district is chosen', () => {
    expect(zoneSlugForDistrict('')).toBeNull();
    expect(zoneSlugForDistrict('   ')).toBeNull();
  });
});

describe('fetchCheckoutDeliveryZones', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('falls back to 70 / 100 / 120 taka zones', () => {
    expect(FALLBACK_CHECKOUT_ZONES.map((zone) => [zone.slug, zone.charge])).toEqual([
      ['inside-dhaka', 70],
      ['sub-dhaka', 100],
      ['outside-dhaka', 120],
    ]);
  });

  it('maps the three live zones in Inside, Sub, Outside order', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify([
              { id: '123e4567-e89b-12d3-a456-426614174010', name: 'Inside Dhaka', charge: '70.00' },
              { id: '123e4567-e89b-12d3-a456-426614174011', name: 'Sub Dhaka', charge: '100.00' },
              {
                id: '123e4567-e89b-12d3-a456-426614174012',
                name: 'Outside Dhaka',
                charge: '120.00',
              },
            ]),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
      ),
    );

    const zones = await fetchCheckoutDeliveryZones();
    expect(zones.map((zone) => [zone.slug, zone.name, zone.charge])).toEqual([
      ['inside-dhaka', 'Inside Dhaka', 70],
      ['sub-dhaka', 'Sub Dhaka', 100],
      ['outside-dhaka', 'Outside Dhaka', 120],
    ]);
  });
});

describe('previewCheckoutCoupon', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const liveItem = { ...dummyItem, variantId: '123e4567-e89b-12d3-a456-426614174001', quantity: 2 };
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });

  it('asks the API for the discount on the bag', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    const fetchSpy = vi.fn(async () => json(200, { code: 'EID10', subtotal: 5414, discount: 541 }));
    vi.stubGlobal('fetch', fetchSpy);

    await expect(previewCheckoutCoupon(' eid10 ', [liveItem])).resolves.toEqual({
      code: 'EID10',
      discount: 541,
    });
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/checkout/coupon-preview');
    expect(JSON.parse(String(init.body))).toEqual({
      code: 'EID10',
      items: [{ variantId: liveItem.variantId, quantity: 2 }],
    });
  });

  it('passes on the server reason when the code does not apply', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(400, { message: 'This coupon has expired.' })),
    );
    await expect(previewCheckoutCoupon('OLD10', [liveItem])).rejects.toThrow(
      'This coupon has expired.',
    );
  });

  it('explains a rate limit and a network failure', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(429, {})),
    );
    await expect(previewCheckoutCoupon('EID10', [liveItem])).rejects.toThrow(/too many/i);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('offline');
      }),
    );
    await expect(previewCheckoutCoupon('EID10', [liveItem])).rejects.toThrow(/connection/i);
  });

  it('cannot check codes without an API (preview mode) or for saved dummy items', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    await expect(previewCheckoutCoupon('EID10', [liveItem])).rejects.toThrow(/can't be checked/i);

    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    await expect(previewCheckoutCoupon('EID10', [dummyItem])).rejects.toThrow(/re-add/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('submitCodCheckout before delivery zones have loaded', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const liveVariant = '123e4567-e89b-12d3-a456-426614174001';
  const liveInsideId = '9b1f6a52-3c1e-4d7a-8f5e-2a6b7c8d9e01';

  function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }

  it('swaps a placeholder zone for the live zone id before placing the order', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    const fetchSpy = vi.fn(async (url: string) =>
      String(url).includes('/settings/delivery-zones')
        ? jsonResponse([{ id: liveInsideId, name: 'Inside Dhaka', charge: '70', isActive: true }])
        : jsonResponse({ orderNumber: 'RL-2', breakdown: {} }, 201),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const receipt = await submitCodCheckout({
      ...submission,
      items: [{ ...dummyItem, variantId: liveVariant }],
    });

    const orderCall = fetchSpy.mock.calls.find(([url]) => String(url).includes('/checkout/cod'));
    const body = JSON.parse(
      String((orderCall as unknown[])[1] && ((orderCall as unknown[])[1] as RequestInit).body),
    ) as Record<string, unknown>;
    expect(body['deliveryZoneId']).toBe(liveInsideId);
    expect(receipt.orderNumber).toBe('RL-2');
  });

  it('never posts a placeholder zone id when the live zones cannot be loaded', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    const fetchSpy = vi.fn(async (url: string) =>
      String(url).includes('/settings/delivery-zones')
        ? jsonResponse({ message: 'down' }, 503)
        : jsonResponse({ orderNumber: 'RL-3', breakdown: {} }, 201),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const error = await submitCodCheckout({
      ...submission,
      items: [{ ...dummyItem, variantId: liveVariant }],
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CheckoutApiError);
    expect((error as CheckoutApiError).message).toMatch(/delivery charges/i);
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('/checkout/cod'))).toBe(false);
  });

  it('stops and hands back the live zones when the real delivery charge differs from the one shown', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    const fetchSpy = vi.fn(async (url: string) =>
      String(url).includes('/settings/delivery-zones')
        ? jsonResponse([{ id: liveInsideId, name: 'Inside Dhaka', charge: '100', isActive: true }])
        : jsonResponse({ orderNumber: 'RL-4', breakdown: {} }, 201),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const error = await submitCodCheckout({
      ...submission,
      items: [{ ...dummyItem, variantId: liveVariant }],
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CheckoutApiError);
    expect((error as CheckoutApiError).message).toMatch(/৳\s?100/);
    expect((error as CheckoutApiError).liveZones?.[0]?.id).toBe(liveInsideId);
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('/checkout/cod'))).toBe(false);
  });
});

describe('fetchOrderTracking', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('posts the order number and key, and returns the parsed status', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    const fetchSpy = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            orderNumber: 'RL-1',
            status: 'shipped',
            updatedAt: '2026-12-10T08:00:00Z',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    );
    vi.stubGlobal('fetch', fetchSpy);

    await expect(fetchOrderTracking('RL-1', 'k'.repeat(43))).resolves.toMatchObject({
      status: 'shipped',
    });
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/checkout/track');
    expect(JSON.parse(String(init.body))).toEqual({ orderNumber: 'RL-1', token: 'k'.repeat(43) });
  });

  it('throws on a refused lookup so the page keeps the last status', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.com');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 404 })),
    );
    await expect(fetchOrderTracking('RL-1', 'k'.repeat(43))).rejects.toThrow();
  });
});
