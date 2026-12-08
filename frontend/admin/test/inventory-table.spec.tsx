import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminInventoryItem } from '@ruvlora/shared';
import { InventoryStatsCards, InventoryTable } from '@/components/inventory/inventory-table';
import { InventoryLogTable } from '@/components/inventory/inventory-log-table';

const item: AdminInventoryItem = {
  variantId: '123e4567-e89b-12d3-a456-426614174000',
  sku: 'RAY-LION-100',
  volumeMl: 100,
  stockQuantity: 2,
  lowStockThreshold: 5,
  level: 'low',
  isActive: true,
  productId: 'p1',
  productName: 'Rayhaan Lion',
  productSlug: 'rayhaan-lion',
  brandName: 'Rayhaan',
  imageUrl: null,
};

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('InventoryTable', () => {
  it('shows one row per variant with its stock level and history link', () => {
    const html = renderToStaticMarkup(
      <InventoryTable items={[item]} canAdjust onAdjust={() => {}} />,
    );
    const headers = [...html.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]);
    expect(headers).toEqual(['Product Name', 'Brand', 'SKU', 'Size', 'Stock', 'Low At', 'Actions']);
    expect(text(html)).toContain('Low Stock 2 units');
    expect(html).toContain(`/inventory/logs?variantId=${item.variantId}`);
    expect(text(html)).toContain('Adjust');
  });

  it('notes a hidden size', () => {
    const html = renderToStaticMarkup(
      <InventoryTable items={[{ ...item, isActive: false }]} canAdjust onAdjust={() => {}} />,
    );
    expect(text(html)).toContain('Size hidden from the store');
  });

  it('hides Adjust for staff', () => {
    const html = renderToStaticMarkup(
      <InventoryTable items={[item]} canAdjust={false} onAdjust={() => {}} />,
    );
    expect(text(html)).not.toContain('Adjust');
  });
});

describe('InventoryStatsCards', () => {
  it('derives in-stock from all minus low and out', () => {
    const html = renderToStaticMarkup(
      <InventoryStatsCards
        counts={{ all: 12, low: 6, out: 2 }}
        isLoading={false}
        active="low"
        onSelect={() => {}}
      />,
    );
    expect(text(html)).toContain('Total Variants 12 In Stock 4 Low Stock 6 Out Of Stock 2');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });
});

describe('InventoryLogTable', () => {
  const log = {
    id: 'l1',
    variantId: item.variantId,
    changeType: 'order_reserved',
    quantityChange: -2,
    previousStock: 5,
    newStock: 3,
    note: 'COD Order reserved',
    createdAt: '2026-12-05T04:00:00.000Z',
    sku: 'RAY-LION-100',
    volumeMl: 100,
    productId: 'p1',
    productName: 'Rayhaan Lion',
    reference: { kind: 'order' as const, id: 'o1', orderNumber: 'RL-20261205-AB12' },
  };

  it('labels the change, shows the stock move and links the order', () => {
    const html = renderToStaticMarkup(<InventoryLogTable items={[log]} />);
    expect(text(html)).toContain('Order placed');
    expect(text(html)).toContain('−2');
    expect(text(html)).toContain('5 → 3');
    expect(html).toContain('href="/orders/o1"');
    expect(text(html)).toContain('RL-20261205-AB12');
  });

  it('shows the admin for manual changes and marks deleted orders', () => {
    const html = renderToStaticMarkup(
      <InventoryLogTable
        items={[
          {
            ...log,
            id: 'l2',
            changeType: 'manual_restock',
            quantityChange: 4,
            reference: { kind: 'admin', id: 'a1', name: 'Store Manager' },
          },
          { ...log, id: 'l3', reference: { kind: 'order', id: 'o2', orderNumber: null } },
        ]}
      />,
    );
    expect(text(html)).toContain('Restock');
    expect(text(html)).toContain('+4');
    expect(text(html)).toContain('Store Manager');
    expect(text(html)).toContain('Deleted order');
    expect(html).not.toContain('href="/orders/o2"');
  });
});
