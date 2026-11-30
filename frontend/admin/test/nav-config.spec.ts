import { describe, expect, it } from 'vitest';
import { getVisibleSidebarItems, isNavHrefActive } from '@/components/layout/nav-config';

const salesChildren = (role: 'owner' | 'manager' | 'staff') =>
  getVisibleSidebarItems(role)
    .find((item) => item.id === 'sales')
    ?.children?.map((child) => child.id) ?? [];

describe('Sales menu', () => {
  it('lists the Sales pages that exist, in order, without the old Call Queue', () => {
    const ids = salesChildren('owner');
    expect(ids.slice(0, 2)).toEqual(['all-orders', 'pending-confirmation']);
    expect(ids).toContain('manual-order');
    expect(ids).toContain('orders-trash');
    expect(ids).not.toContain('call-queue');
    // Pages that are not built yet stay hidden so no link 404s.
    expect(ids).not.toContain('sales-report');
  });

  it('shows the same Sales items to every admin role (no new role limits yet)', () => {
    expect(salesChildren('staff')).toEqual(salesChildren('owner'));
    expect(salesChildren('manager')).toEqual(salesChildren('owner'));
  });

  it('never links to a removed route', () => {
    const hrefs = getVisibleSidebarItems('owner').flatMap((item) => [
      item.href,
      ...(item.children?.map((child) => child.href) ?? []),
    ]);
    expect(hrefs).not.toContain('/orders/queue');
  });
});

describe('isNavHrefActive', () => {
  it('keeps All Orders and Pending Confirmation apart', () => {
    expect(isNavHrefActive('/orders', '/orders', null)).toBe(true);
    expect(isNavHrefActive('/orders', '/orders', 'pending')).toBe(false);
    expect(isNavHrefActive('/orders?status=pending', '/orders', 'pending')).toBe(true);
    expect(isNavHrefActive('/orders?status=pending', '/orders', null)).toBe(false);
  });

  it('marks All Orders active on an order detail page but not on Manual Order', () => {
    expect(isNavHrefActive('/orders', '/orders/123e4567-e89b-12d3-a456-426614174000', null)).toBe(
      true,
    );
    expect(isNavHrefActive('/orders', '/orders/new', null)).toBe(false);
    expect(isNavHrefActive('/orders/new', '/orders/new', null)).toBe(true);
    expect(isNavHrefActive('/orders', '/orders/returns', null)).toBe(false);
  });

  it('lights up Trash on its own page, not All Orders', () => {
    expect(isNavHrefActive('/orders/trash', '/orders/trash', null)).toBe(true);
    expect(isNavHrefActive('/orders', '/orders/trash', null)).toBe(false);
  });

  it('keeps the existing product rules', () => {
    expect(isNavHrefActive('/products', '/products', 'draft')).toBe(false);
    expect(isNavHrefActive('/products?status=draft', '/products', 'draft')).toBe(true);
    expect(isNavHrefActive('/media', '/media/convert', null)).toBe(false);
    expect(isNavHrefActive('/', '/', null)).toBe(true);
    expect(isNavHrefActive('/', '/orders', null)).toBe(false);
  });
});
