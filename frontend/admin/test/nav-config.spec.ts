import { describe, expect, it } from 'vitest';
import { getVisibleSidebarSections, isNavHrefActive } from '@/components/layout/nav-config';

const hrefs = (role: 'owner' | 'manager' | 'staff') =>
  getVisibleSidebarSections(role).flatMap((s) => s.items.map((i) => i.href));

describe('Sidebar sections', () => {
  it('shows the same Sales pages to every admin role (no new role limits yet)', () => {
    const sales = (role: 'owner' | 'manager' | 'staff') =>
      getVisibleSidebarSections(role)
        .find((s) => s.id === 'sales')
        ?.items.map((i) => i.id);
    expect(sales('staff')).toEqual(sales('owner'));
    expect(sales('manager')).toEqual(sales('owner'));
  });

  it('never links to a removed route and never repeats a link', () => {
    const owner = hrefs('owner');
    expect(owner).not.toContain('/orders/queue');
    expect(new Set(owner).size).toBe(owner.length);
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
