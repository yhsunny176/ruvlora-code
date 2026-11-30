import type * as React from 'react';
import type { Metadata } from 'next';
import { ManualOrderForm } from '@/components/orders/manual/manual-order-form';

export const metadata: Metadata = { title: 'Manual Order' };

export default function ManualOrderPage(): React.JSX.Element {
  return <ManualOrderForm />;
}
