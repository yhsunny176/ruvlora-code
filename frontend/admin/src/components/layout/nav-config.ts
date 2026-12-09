import type { AdminRole } from '@/lib/auth-client';

export interface SidebarSubItem {
  id: string;
  label: string;
  href: string;
  roles: readonly AdminRole[];
}

const ALL_ROLES: readonly AdminRole[] = ['owner', 'manager', 'staff'];

export interface SidebarNavItem {
  id: string;
  label: string;
  href?: string;
  roles: readonly AdminRole[];
  icon:
    | 'dashboard'
    | 'products'
    | 'sales'
    | 'customers'
    | 'fraud-checker'
    | 'blocklist'
    | 'banners'
    | 'settings';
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
        id: 'image-converter',
        label: 'Image Converter',
        href: '/media/convert',
        roles: ['owner', 'manager'],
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
    // Every admin sees every Sales page for now; a Roles & Permissions page comes later.
    children: [
      { id: 'all-orders', label: 'All Orders', href: '/orders', roles: ALL_ROLES },
      {
        id: 'pending-confirmation',
        label: 'Pending Confirmation',
        href: '/orders?status=pending',
        roles: ALL_ROLES,
      },
      {
        id: 'manual-order',
        label: 'Manual Order',
        href: '/orders/new',
        roles: ALL_ROLES,
      },
      {
        id: 'orders-trash',
        label: 'Trash',
        href: '/orders/trash',
        roles: ALL_ROLES,
      },
      {
        id: 'returns',
        label: 'Returns & Cancellations',
        href: '/orders/returns',
        roles: ALL_ROLES,
      },
      {
        id: 'coupons',
        label: 'Coupons',
        href: '/sales/coupons',
        roles: ALL_ROLES,
      },
      {
        id: 'sales-report',
        label: 'Sales Report',
        href: '/sales/reports',
        roles: ALL_ROLES,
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
    id: 'fraud-checker',
    label: 'Fraud Checker',
    href: '/fraud-checker',
    roles: ['owner', 'manager'],
    icon: 'fraud-checker',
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

/** Order routes that are their own nav items (not an order detail page). */
const ORDER_SUBPAGES = new Set(['new', 'returns', 'invoices', 'trash']);

/** Whether a nav link is the current page. `searchStatus` is the `?status=` value. */
export function isNavHrefActive(
  href: string,
  pathname: string,
  searchStatus: string | null,
): boolean {
  switch (href) {
    case '/':
      return pathname === '/';
    case '/products?status=draft':
      return pathname === '/products' && searchStatus === 'draft';
    case '/products':
      return pathname === '/products' && searchStatus !== 'draft';
    case '/products/new':
      return pathname === '/products/new';
    case '/media':
      // The converter lives under /media but has its own nav item.
      return pathname === '/media';
    case '/orders?status=pending':
      return pathname === '/orders' && searchStatus === 'pending';
    case '/orders': {
      if (pathname === '/orders') return searchStatus !== 'pending';
      // An order detail page (/orders/:id or deeper) belongs to All Orders.
      const segment = pathname.match(/^\/orders\/([^/]+)/)?.[1];
      return segment !== undefined && !ORDER_SUBPAGES.has(segment);
    }
    case '/customers':
      // The blocklist lives under /customers but has its own nav item.
      return (
        pathname === '/customers' ||
        (pathname.startsWith('/customers/') && !pathname.startsWith('/customers/blocklist'))
      );
    default:
      return pathname === href || pathname.startsWith(`${href}/`);
  }
}

/** Route prefixes that belong to each nav group (keeps the group open and highlighted). */
export const NAV_GROUP_PREFIXES: Readonly<Record<string, readonly string[]>> = {
  'product-management': ['/products', '/media', '/catalog', '/inventory'],
  sales: ['/orders', '/sales'],
};

export function isInNavGroup(groupId: string, pathname: string): boolean {
  return (NAV_GROUP_PREFIXES[groupId] ?? []).some((prefix) => pathname.startsWith(prefix));
}
