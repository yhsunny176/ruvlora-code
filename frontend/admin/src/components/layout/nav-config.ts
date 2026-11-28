import type { AdminRole } from '@/lib/auth-client';

export interface SidebarSubItem {
  id: string;
  label: string;
  href: string;
  roles: readonly AdminRole[];
}

export interface SidebarNavItem {
  id: string;
  label: string;
  href?: string;
  roles: readonly AdminRole[];
  icon: 'dashboard' | 'products' | 'sales' | 'customers' | 'blocklist' | 'banners' | 'settings';
  children?: readonly SidebarSubItem[];
}

export const SIDEBAR_NAV_ITEMS: readonly SidebarNavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    href: '/',
    roles: ['owner', 'manager', 'staff'],
    icon: 'dashboard',
  },
  {
    id: 'product-management',
    label: 'Product Management',
    roles: ['owner', 'manager', 'staff'],
    icon: 'products',
    children: [
      {
        id: 'all-products',
        label: 'All Products',
        href: '/products',
        roles: ['owner', 'manager', 'staff'],
      },
      {
        id: 'add-new-product',
        label: 'Add New Product',
        href: '/products/new',
        roles: ['owner', 'manager'],
      },
      {
        id: 'image-gallery',
        label: 'Image Gallery',
        href: '/media',
        roles: ['owner', 'manager', 'staff'],
      },
      {
        id: 'drafts',
        label: 'Drafts',
        href: '/products?status=draft',
        roles: ['owner', 'manager'],
      },
      {
        id: 'brands',
        label: 'Brands',
        href: '/catalog/brands',
        roles: ['owner', 'manager', 'staff'],
      },
      {
        id: 'fragrance-notes',
        label: 'Fragrance Notes',
        href: '/catalog/notes',
        roles: ['owner', 'manager', 'staff'],
      },
      {
        id: 'inventory',
        label: 'Inventory',
        href: '/inventory',
        roles: ['owner', 'manager', 'staff'],
      },
    ],
  },
  {
    id: 'sales',
    label: 'Sales',
    roles: ['owner', 'manager', 'staff'],
    icon: 'sales',
    children: [
      {
        id: 'orders',
        label: 'Orders',
        href: '/orders',
        roles: ['owner', 'manager', 'staff'],
      },
      {
        id: 'call-queue',
        label: 'Call Queue',
        href: '/orders/queue',
        roles: ['owner', 'manager', 'staff'],
      },
    ],
  },
  {
    id: 'customers',
    label: 'Customers',
    href: '/customers',
    roles: ['owner', 'manager'],
    icon: 'customers',
  },
  {
    id: 'blocklist',
    label: 'Fraud Blocklist',
    href: '/customers/blocklist',
    roles: ['owner', 'manager'],
    icon: 'blocklist',
  },
  {
    id: 'banners',
    label: 'Banners',
    href: '/banners',
    roles: ['owner', 'manager'],
    icon: 'banners',
  },
  {
    id: 'settings',
    label: 'Settings',
    href: '/settings',
    roles: ['owner'],
    icon: 'settings',
  },
];

export function getVisibleSidebarItems(role: AdminRole): SidebarNavItem[] {
  return SIDEBAR_NAV_ITEMS.filter((item) => item.roles.includes(role)).map((item) => {
    if (!item.children) {
      return item;
    }
    return {
      ...item,
      children: item.children.filter((child) => child.roles.includes(role)),
    };
  });
}
