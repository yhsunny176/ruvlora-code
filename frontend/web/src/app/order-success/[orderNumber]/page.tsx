import type { Metadata } from 'next';
import { CheckoutFooter } from '@/components/checkout/checkout-footer';
import { CheckoutHeader } from '@/components/checkout/checkout-header';
import { OrderSuccessClient } from '@/components/checkout/order-success-client';

export const metadata: Metadata = {
  title: 'Order Confirmed',
  description: 'Your Ruvlora Cash on Delivery order has been received.',
  robots: {
    index: false,
    follow: false,
  },
};

export interface OrderSuccessPageProps {
  params: Promise<{ orderNumber: string }>;
}

export default async function OrderSuccessPage({
  params,
}: OrderSuccessPageProps): Promise<React.JSX.Element> {
  const { orderNumber } = await params;
  let decodedOrderNumber = orderNumber;
  try {
    decodedOrderNumber = decodeURIComponent(orderNumber);
  } catch {
    decodedOrderNumber = orderNumber;
  }

  return (
    <div className="bg-surface flex min-h-screen flex-col">
      <div className="print:hidden">
        <CheckoutHeader />
      </div>
      <main className="flex-1">
        <OrderSuccessClient orderNumber={decodedOrderNumber} />
      </main>
      <div className="print:hidden">
        <CheckoutFooter />
      </div>
    </div>
  );
}
