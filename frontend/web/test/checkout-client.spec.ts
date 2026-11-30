import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CheckoutApiError,
  FALLBACK_CHECKOUT_ZONES,
  submitCodCheckout,
  zoneSlugForDistrict,
  type CheckoutOrderSubmission,
} from '@/lib/checkout-client';
import type { CartItem } from '@/stores/cart-store';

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

  it('still returns a local preview receipt when no API is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    const receipt = await submitCodCheckout(submission);
    expect(receipt.items).toHaveLength(1);
  });
});

describe('zoneSlugForDistrict', () => {
  it('maps Dhaka district to Inside Dhaka and every other district to Outside Dhaka', () => {
    expect(zoneSlugForDistrict('Dhaka')).toBe('inside-dhaka');
    expect(zoneSlugForDistrict('Gazipur')).toBe('outside-dhaka');
    expect(zoneSlugForDistrict('Chattogram')).toBe('outside-dhaka');
  });

  it('selects no zone until a district is chosen', () => {
    expect(zoneSlugForDistrict('')).toBeNull();
    expect(zoneSlugForDistrict('   ')).toBeNull();
  });
});
