import type { Metadata } from 'next';
import { CheckoutFooter } from '@/components/checkout/checkout-footer';
import { CheckoutFormClient, type BuyNowHandoff } from '@/components/checkout/checkout-form-client';
import { CheckoutHeader } from '@/components/checkout/checkout-header';
import { resolveBuyNowCartItem } from '@/lib/buy-now';
import { fetchCatalogProduct } from '@/lib/catalog-api';
import { toProductDetailView } from '@/lib/product-detail-view';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Complete your Cash on Delivery fragrance order with Ruvlora.',
  robots: {
    index: false,
    follow: false,
  },
};

export interface CheckoutPageProps {
  searchParams: Promise<{ buyNow?: string; size?: string; qty?: string }>;
}

function toPositiveNumber(value: string | undefined): number | undefined {
  const parsed = value ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/** `?buyNow=<slug>` deep link: resolve the live product and variant on the server. */
async function loadBuyNow(params: Awaited<CheckoutPageProps['searchParams']>) {
  const slug = params.buyNow?.trim();
  if (!slug) return null;
  const result = await fetchCatalogProduct(slug);
  const item = result.ok
    ? resolveBuyNowCartItem(toProductDetailView(result.data), {
        sizeMl: toPositiveNumber(params.size),
        qty: toPositiveNumber(params.qty),
      })
    : null;
  return { item } satisfies BuyNowHandoff;
}

export default async function CheckoutPage({
  searchParams,
}: CheckoutPageProps): Promise<React.JSX.Element> {
  const buyNow = await loadBuyNow(await searchParams);

  return (
    <div className="bg-surface flex min-h-screen flex-col">
      <CheckoutHeader />
      <main className="flex-1">
        <CheckoutFormClient buyNow={buyNow} />
      </main>
      <CheckoutFooter />
    </div>
  );
}
