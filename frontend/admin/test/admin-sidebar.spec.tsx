import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { defaultPermissions } from '@ruvlora/shared';
import { getVisibleSidebarSections } from '@/components/layout/nav-config';
import { AdminDashboardShell } from '@/components/layout/admin-sidebar';
import { AdminQueryProvider } from '@/lib/query-client';

const ids = (role: 'owner' | 'manager' | 'staff') =>
  getVisibleSidebarSections(defaultPermissions(role)).map((s) => [s.id, s.items.map((i) => i.id)]);

describe('Admin Sidebar RBAC & Layout Shell', () => {
  it('groups every page into flat sections for the owner', () => {
    expect(ids('owner')).toEqual([
      ['overview', ['dashboard', 'sales-report']],
      [
        'sales',
        [
          'all-orders',
          'pending-confirmation',
          'manual-order',
          'returns',
          'wishlists',
          'coupons',
          'orders-trash',
        ],
      ],
      ['customers', ['customers', 'fraud-checker', 'blocklist']],
      ['catalog', ['all-products', 'add-new-product', 'drafts', 'brands', 'inventory']],
      [
        'content',
        [
          'homepage',
          'banners',
          'hero-badges',
          'variant-types',
          'footer-contact',
          'reviews',
          'menu-manager',
          'product-reviews',
          'popup-ads',
        ],
      ],
      ['media', ['image-gallery', 'image-converter']],
      ['system', ['settings', 'admin-users', 'permissions']],
    ]);
  });

  it('shows managers Settings but not Admin Users or Permissions', () => {
    expect(ids('manager').map(([id]) => id)).toEqual([
      'overview',
      'sales',
      'customers',
      'catalog',
      'content',
      'media',
      'system',
    ]);
    expect(ids('manager').find(([id]) => id === 'system')?.[1]).toEqual(['settings']);
  });

  it('limits staff to read-only catalog, sales and the gallery, dropping empty sections', () => {
    expect(ids('staff')).toEqual([
      ['overview', ['dashboard', 'sales-report']],
      [
        'sales',
        [
          'all-orders',
          'pending-confirmation',
          'manual-order',
          'returns',
          'wishlists',
          'coupons',
          'orders-trash',
        ],
      ],
      ['customers', ['fraud-checker']],
      ['catalog', ['all-products', 'brands', 'inventory']],
      ['media', ['image-gallery']],
    ]);
  });

  it('renders dark obsidian sidebar shell, brand mark, LOGOUT button, and mobile bottom bar', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <AdminDashboardShell>
          <div>Workspace Content</div>
        </AdminDashboardShell>
      </AdminQueryProvider>,
    );

    expect(html).toContain('Catalog');
    expect(html).toContain('All Products');
    expect(html).toContain('Add New Product');
    expect(html).toContain('Image Gallery');
    expect(html).toContain('LOGOUT');
    expect(html).toContain('Mobile bottom navigation');
    expect(html).toContain('Workspace Content');
  });
});
