import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AdminCustomerDetail } from '@ruvlora/shared';
import {
  CustomerAddressesCard,
  CustomerPhonesCard,
} from '@/components/customers/customer-contact-cards';
import { ActionStrip } from '@/components/dashboard/dashboard-widgets';
import { dashboardKeys } from '@/lib/dashboard';

const held = vi.hoisted(() => ({ keys: new Set<string>() }));
vi.mock('@/lib/use-admin-session', () => ({ useCan: (key: string) => held.keys.has(key) }));
beforeEach(() => {
  held.keys = new Set();
});

const render = (node: React.ReactNode, client = new QueryClient()): string =>
  renderToStaticMarkup(<QueryClientProvider client={client}>{node}</QueryClientProvider>);

// Only the fields the contact cards read.
const customer = {
  id: 'c1',
  phones: [
    { id: 'p1', phone: '01711111111', isPrimary: true, label: null, isBlocked: false },
    { id: 'p2', phone: '01822222222', isPrimary: false, label: 'Work', isBlocked: false },
  ],
  addresses: [
    {
      id: 'a1',
      isDefault: false,
      label: null,
      district: 'Dhaka',
      city: 'Mirpur',
      address: 'House 1, Road 2',
      lastUsedAt: null,
    },
  ],
} as unknown as AdminCustomerDetail;

describe('customer contact cards', () => {
  it('show add, edit, remove and make-main actions with customers.edit', () => {
    held.keys = new Set(['customers.view', 'customers.edit']);
    const html = render(
      <>
        <CustomerPhonesCard customer={customer} />
        <CustomerAddressesCard customer={customer} />
      </>,
    );
    expect(html).toContain('Make 01822222222 the main number');
    expect(html).toContain('Remove 01822222222');
    expect(html).toContain('Edit the label of 01711111111');
    expect(html).toContain('title="Edit address"');
    expect(html).toContain('title="Remove address"');
    expect(html.match(/>Add<\/button>/g)).toHaveLength(2);
  });

  it('are read-only for a view-only key', () => {
    held.keys = new Set(['customers.view']);
    const html = render(
      <>
        <CustomerPhonesCard customer={customer} />
        <CustomerAddressesCard customer={customer} />
      </>,
    );
    expect(html).toContain('01822222222');
    expect(html).toContain('House 1, Road 2');
    expect(html).not.toContain('<button');
  });
});

describe('dashboard "No orders yet" strip', () => {
  const withNoOrders = (): QueryClient => {
    const client = new QueryClient();
    client.setQueryData(dashboardKeys.summary('today'), { actions: { hasOrders: false } });
    return client;
  };

  it('links to Add Manual Order with orders.create', () => {
    held.keys = new Set(['dashboard.view', 'orders.create']);
    expect(render(<ActionStrip />, withNoOrders())).toContain('href="/orders/new"');
  });

  it('hides the link without orders.create', () => {
    held.keys = new Set(['dashboard.view']);
    const html = render(<ActionStrip />, withNoOrders());
    expect(html).toContain('No orders yet');
    expect(html).not.toContain('/orders/new');
  });
});
