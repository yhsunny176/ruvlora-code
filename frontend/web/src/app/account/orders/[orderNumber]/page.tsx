import type * as React from 'react';
import type { Metadata } from 'next';
import { AccountPageShell } from '@/components/account/account-page-shell';
import { MyOrderDetail } from '@/components/account/my-order-detail';

export const metadata: Metadata = {
  title: 'Order Details',
  robots: { index: false, follow: false },
};

export default async function MyOrderPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}): Promise<React.JSX.Element> {
  const { orderNumber } = await params;
  return (
    <AccountPageShell
      title={'Order Details'}
      subtitle={'Items, delivery details and the amount to pay on delivery.'}
    >
      <MyOrderDetail orderNumber={decodeURIComponent(orderNumber)} />
    </AccountPageShell>
  );
}
