import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProductStatsCards } from '@/components/products/list/product-stats-cards';
import { ProductsTable } from '@/components/products/list/products-table';
import type { AdminProductListItem } from '@/lib/admin-products-client';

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
