import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CheckoutApiError,
  FALLBACK_CHECKOUT_ZONES,
  submitCodCheckout,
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

  it('still returns a local preview receipt when no API is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    const receipt = await submitCodCheckout(submission);
    expect(receipt.items).toHaveLength(1);
  });
});
