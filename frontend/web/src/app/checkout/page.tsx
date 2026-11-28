import type { Metadata } from 'next';
import { CheckoutFooter } from '@/components/checkout/checkout-footer';
import {
  CheckoutFormClient,
  type InitialBuyNowParam,
} from '@/components/checkout/checkout-form-client';
import { CheckoutHeader } from '@/components/checkout/checkout-header';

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

export default async function CheckoutPage({
  searchParams,
}: CheckoutPageProps): Promise<React.JSX.Element> {
  const params = await searchParams;
  const buyNowSlug = params.buyNow?.trim();
  const parsedSize = params.size ? Number(params.size) : undefined;
  const parsedQty = params.qty ? Number(params.qty) : undefined;

  const initialBuyNow: InitialBuyNowParam | null = buyNowSlug
    ? {
        slug: buyNowSlug,
        sizeMl: parsedSize && Number.isFinite(parsedSize) ? parsedSize : undefined,
        qty: parsedQty && Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1,
      }
    : null;

  return (
    <div className="bg-surface flex min-h-screen flex-col">
      <CheckoutHeader />
      <main className="flex-1">
        <CheckoutFormClient initialBuyNow={initialBuyNow} />
      </main>
      <CheckoutFooter />
    </div>
  );
}
