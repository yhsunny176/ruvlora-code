import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminInventoryItem } from '@ruvlora/shared';
import { InventoryStatsCards, InventoryTable } from '@/components/inventory/inventory-table';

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
