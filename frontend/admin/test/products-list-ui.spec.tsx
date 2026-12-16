import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProductStatsCards } from '@/components/products/list/product-stats-cards';
import { ProductsTable } from '@/components/products/list/products-table';
import type { AdminProductListItem } from '@/lib/admin-products-client';

let seesCost = true;
let canPublish = true;
vi.mock('@/lib/use-admin-session', () => ({
  useCan: (key: string) =>
    key === 'products.costPrice' ? seesCost : key === 'products.publish' ? canPublish : true,
}));

const base: AdminProductListItem = {
  id: 'p1',
  name: 'Oud Royale',
  slug: 'oud-royale',
  concentration: 'EDP',
  gender: 'unisex',
  skuPrefix: 'OUD',
  isActive: true,
  brandId: 'b1',
  brandName: 'Ruvlora',
  sku: 'OUD-100',
  purchasePrice: '1200.00',
  price: '2500.00',
  discountType: 'percentage',
  discountValue: '40.00',
  variantCount: 2,
  totalStock: 12,
  stockState: 'in_stock',
  primaryImage: null,
  createdAt: '2026-11-01T20:00:00.000Z',
  updatedAt: '2026-11-01T20:00:00.000Z',
};

describe('ProductsTable', () => {
  it('renders product columns, stock state, prices, discount and status', () => {
    const html = renderToStaticMarkup(
      <ProductsTable
        items={[
          base,
          {
            ...base,
            id: 'p2',
            name: 'Amber Draft',
            isActive: false,
            stockState: 'out_of_stock',
            totalStock: 0,
            discountType: null,
            discountValue: null,
          },
        ]}
        selectedIds={new Set(['p2'])}
        onToggle={vi.fn()}
        onTogglePage={vi.fn()}
        selectable
      />,
    );

    expect(html).toContain('href="/products/p1/information"');
    expect(html).toContain('OUD-100');
    expect(html).toContain('02/11/26');
    expect(html).toContain('In stock');
    expect(html).toContain('12 units');
    expect(html).toContain('৳1,200');
    expect(html).toContain('৳2,500');
    expect(html).toContain('40%');
    expect(html).toContain('Published');
    expect(html).toContain('Out of stock');
    expect(html).toContain('None');
    expect(html).toContain('Draft');
    expect(html).toContain('aria-label="Select Amber Draft"');
  });

  it('hides the purchase price column without products.costPrice', () => {
    seesCost = false;
    const html = renderToStaticMarkup(
      <ProductsTable
        items={[base]}
        selectedIds={new Set()}
        onToggle={vi.fn()}
        onTogglePage={vi.fn()}
        selectable={false}
      />,
    );
    seesCost = true;
    expect(html).not.toContain('P. Price');
    expect(html).not.toContain('৳1,200');
    expect(html).toContain('৳2,500');
  });
});

describe('ProductsTable row actions', () => {
  const render = (props: Partial<React.ComponentProps<typeof ProductsTable>> = {}) =>
    renderToStaticMarkup(
      <ProductsTable
        items={[
          base,
          { ...base, id: 'p2', name: 'Amber Draft', slug: 'amber-draft', isActive: false },
        ]}
        selectedIds={new Set()}
        onToggle={vi.fn()}
        onTogglePage={vi.fn()}
        selectable
        onTogglePublish={vi.fn()}
        onView={vi.fn()}
        {...props}
      />,
    );

  it('shows a publish switch per row reflecting the status', () => {
    const html = render();
    expect(html).toMatch(/role="switch" aria-checked="true" aria-label="Published: Oud Royale"/);
    expect(html).toMatch(/role="switch" aria-checked="false" aria-label="Published: Amber Draft"/);
  });

  it('links published products to the storefront page in a new tab, not drafts', () => {
    const html = render();
    expect(html).toContain('href="http://localhost:3000/product/oud-royale"');
    expect(html).toContain('target="_blank"');
    expect(html).not.toContain('/product/amber-draft');
    expect(html).toContain('title="Publish to view on the storefront"');
  });

  it('has a view button per product', () => {
    expect(render()).toContain('aria-label="View details of Oud Royale"');
  });

  it('hides the switch without products.publish but keeps the status badge', () => {
    canPublish = false;
    const html = render();
    canPublish = true;
    expect(html).not.toContain('role="switch"');
    expect(html).toContain('Published');
    expect(html).toContain('Draft');
  });

  it('disables the switch while saving', () => {
    const saving = render({ pendingIds: new Set(['p1']) });
    expect(saving.match(/role="switch"[^>]*disabled=""/g)).toHaveLength(1);
  });
});

describe('ProductStatsCards', () => {
  it('shows counts, the monthly additions chip and marks the active filter', () => {
    const html = renderToStaticMarkup(
      <ProductStatsCards
        stats={{ total: 42, inStock: 30, lowStock: 8, outOfStock: 4, addedThisMonth: 3 }}
        isLoading={false}
        activeStockState="low_stock"
        onSelectStockState={vi.fn()}
      />,
    );

    expect(html).toContain('Total Products');
    expect(html).toContain('42');
    expect(html).toContain('3 added this month');
    expect(html).toMatch(/aria-pressed="true"[^>]*>.*?Low Stock/);
  });
});
