import { describe, expect, it } from 'vitest';
import { defaultPermissions, effectivePermissions, type PermissionKey } from '@ruvlora/shared';
import {
  getVisibleSidebarSections,
  isNavHrefActive,
  requiredPermission,
} from '@/components/layout/nav-config';
import { togglePermission } from '@/lib/permissions-client';

const hrefs = (role: 'owner' | 'manager' | 'staff') =>
  getVisibleSidebarSections(defaultPermissions(role)).flatMap((s) => s.items.map((i) => i.href));

describe('Sidebar sections', () => {
  it('shows the same Sales pages to every admin role (no new role limits yet)', () => {
    const sales = (role: 'owner' | 'manager' | 'staff') =>
      getVisibleSidebarSections(defaultPermissions(role))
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

describe('Permission-driven sidebar', () => {
  const ids = (keys: readonly PermissionKey[]) =>
    getVisibleSidebarSections(keys).flatMap((s) => s.items.map((i) => i.id));

  it('drops All Orders and Pending for staff without orders.view (and what needs it)', () => {
    const staff = effectivePermissions('staff', {
      manager: defaultPermissions('manager') as never,
      staff: togglePermission(defaultPermissions('staff'), 'orders.view', false) as never,
      people: {},
    });
    const visible = ids(staff);
    expect(visible).not.toContain('all-orders');
    expect(visible).not.toContain('pending-confirmation');
    expect(visible).not.toContain('manual-order');
    expect(visible).toContain('all-products');
  });

  it('shows Roles & Permissions to the owner only', () => {
    expect(ids(defaultPermissions('owner'))).toContain('permissions');
    expect(ids(defaultPermissions('manager'))).not.toContain('permissions');
  });
});

describe('requiredPermission', () => {
  it('maps a URL to the key of its nav item', () => {
    expect(requiredPermission('/orders')).toBe('orders.view');
    expect(requiredPermission('/orders/123e4567-e89b-12d3-a456-426614174000')).toBe('orders.view');
    expect(requiredPermission('/orders/new')).toBe('orders.create');
    expect(requiredPermission('/orders/123e4567-e89b-12d3-a456-426614174000/edit')).toBe(
      'orders.edit',
    );
    expect(requiredPermission('/products/new')).toBe('products.edit');
    expect(requiredPermission('/products/123e4567-e89b-12d3-a456-426614174000/pricing')).toBe(
      'products.view',
    );
    expect(requiredPermission('/sales/reports')).toBe('reports.view');
    expect(requiredPermission('/sales/coupons')).toBe('coupons.view');
    expect(requiredPermission('/customers/blocklist')).toBe('blocklist.manage');
    expect(requiredPermission('/content/banners')).toBe('banners.manage');
    expect(requiredPermission('/permissions')).toBe('permissions.manage');
    expect(requiredPermission('/settings')).toBe('settings.view');
    expect(requiredPermission('/')).toBe('dashboard.view');
  });

  it('leaves pages without a nav item open', () => {
    expect(requiredPermission('/account')).toBeNull();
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
