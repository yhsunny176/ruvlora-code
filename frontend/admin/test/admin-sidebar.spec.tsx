import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { getVisibleSidebarItems } from '@/components/layout/nav-config';
import { AdminDashboardShell } from '@/components/layout/admin-sidebar';
import { AdminQueryProvider } from '@/lib/query-client';

describe('Admin Sidebar RBAC & Layout Shell', () => {
  it('shows all groups including Settings for owner role', () => {
    const items = getVisibleSidebarItems('owner');
    const topIds = items.map((item) => item.id);

    expect(topIds).toEqual([
      'dashboard',
      'product-management',
      'sales',
      'customers',
      'fraud-checker',
      'blocklist',
      'banners',
      'settings',
    ]);

    const productChildren =
      items.find((i) => i.id === 'product-management')?.children?.map((c) => c.id) ?? [];
    expect(productChildren).toContain('add-new-product');
    expect(productChildren).toContain('image-gallery');
    expect(productChildren).toContain('drafts');
  });

  it('hides Settings for manager role while preserving catalog & sales operations', () => {
    const items = getVisibleSidebarItems('manager');
    const topIds = items.map((item) => item.id);

    expect(topIds).not.toContain('settings');
    expect(topIds).toContain('customers');
    expect(topIds).toContain('fraud-checker');
    expect(topIds).toContain('banners');
    expect(topIds).toContain('product-management');
  });

  it('restricts staff role to read-only catalog and order verification routes', () => {
    const items = getVisibleSidebarItems('staff');
    const topIds = items.map((item) => item.id);

    expect(topIds).toEqual(['dashboard', 'product-management', 'sales']);

    const productChildren =
      items.find((i) => i.id === 'product-management')?.children?.map((c) => c.id) ?? [];
    expect(productChildren).toEqual(['all-products', 'image-gallery', 'brands', 'inventory']);
    expect(productChildren).not.toContain('add-new-product');
    expect(productChildren).not.toContain('drafts');
  });

  it('renders dark obsidian sidebar shell, brand mark, LOGOUT button, and mobile bottom bar', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <AdminDashboardShell>
          <div>Workspace Content</div>
        </AdminDashboardShell>
      </AdminQueryProvider>,
    );

    expect(html).toContain('Product Management');
    expect(html).toContain('All Products');
    expect(html).toContain('Add New Product');
    expect(html).toContain('Image Gallery');
    expect(html).toContain('LOGOUT');
    expect(html).toContain('Mobile bottom navigation');
    expect(html).toContain('Workspace Content');
  });
});
