import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import type { AdminWishlistItem } from '@ruvlora/shared';
import { isNavHrefActive, requiredPermission } from '@/components/layout/nav-config';
import {
  WishlistReportCardList,
  WishlistReportTable,
} from '@/components/wishlists/wishlist-report-table';
import { buildWishlistSearch } from '@/lib/admin-wishlist-client';

vi.mock('@/lib/use-admin-session', () => ({ useCan: () => true }));

const item: AdminWishlistItem = {
  productId: '00000000-0000-4000-8000-000000000001',
  productName: 'Khamrah Qahwa',
  brandName: 'Lattafa',
  imageUrl: null,
  isActive: false,
  saves: 7,
  lastSavedAt: '2026-12-16T10:00:00.000Z',
  totalStock: 0,
  level: 'out',
};

describe('wishlist report (R6.2c)', () => {
  it('is its own Sales page gated by reports.view, not an order detail page', () => {
    expect(requiredPermission('/orders/wishlists')).toBe('reports.view');
    expect(isNavHrefActive('/orders', '/orders/wishlists', null)).toBe(false);
    expect(isNavHrefActive('/orders/wishlists', '/orders/wishlists', null)).toBe(true);
  });

  it('shows saves, stock and an unpublished hint per product', () => {
    const html = renderToStaticMarkup(
      <WishlistReportTable items={[item]} onShowCustomers={() => {}} />,
    );
    expect(html).toContain('Khamrah Qahwa');
    expect(html).toContain('>7<');
    expect(html).toContain('Out Of Stock');
    expect(html).toContain('Not on the store');
    expect(html).toContain('16/12/26');
    expect(html).toContain('aria-label="Customers who saved Khamrah Qahwa"');
  });

  it('uses cards on small screens', () => {
    const html = renderToStaticMarkup(
      <WishlistReportCardList items={[item]} onShowCustomers={() => {}} />,
    );
    expect(html).toContain('saved by 7 shoppers');
  });

  it('sends stock, trimmed search and paging', () => {
    expect(buildWishlistSearch({ stock: 'out', search: '  oud ', page: 2, limit: 20 })).toBe(
      '?stock=out&search=oud&page=2&limit=20',
    );
  });
});
