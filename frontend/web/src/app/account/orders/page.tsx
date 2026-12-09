import type * as React from 'react';
import type { Metadata } from 'next';
import { AccountPageShell } from '@/components/account/account-page-shell';
import { MyOrdersList } from '@/components/account/my-orders-list';

export const metadata: Metadata = {
  title: 'My Orders',
  description: 'Track your Ruvlora orders and cancel one before it is confirmed.',
  robots: { index: false, follow: false },
};

export default function MyOrdersPage(): React.JSX.Element {
  return (
    <AccountPageShell
      title={'My Orders'}
      subtitle={
        'Orders you placed while signed in. You can cancel an order until our team confirms it by phone.'
      }
    >
      <MyOrdersList />
    </AccountPageShell>
  );
}
