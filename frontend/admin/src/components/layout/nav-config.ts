import type { LucideIcon } from 'lucide-react';
import {
  Award,
  Layers,
  Boxes,
  FileText,
  FilePen,
  FilePlus2,
  Heart,
  KeyRound,
  Images,
  LayoutGrid,
  LayoutTemplate,
  Megaphone,
  Menu,
  MessageSquareText,
  Package,
  PackagePlus,
  Percent,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  SlidersVertical,
  Star,
  Tag,
  Trash2,
  TrendingUp,
  UserCog,
  Users,
} from 'lucide-react';
import type { PermissionKey } from '@ruvlora/shared';

export interface SidebarNavItem {
  id: string;
  label: string;
  href: string;
  /** Key the admin needs to see this item and open its page. */
  permission: PermissionKey;
  icon: LucideIcon;
}

export interface SidebarNavSection {
  id: string;
  label: string;
  items: readonly SidebarNavItem[];
}

/** Website content pages live under /content/<id>. */
export const CMS_PAGES: Record<string, string> = {};
function cms(
  id: string,
  label: string,
  icon: LucideIcon,
  permission: PermissionKey = 'pages.manage',
): SidebarNavItem {
  CMS_PAGES[id] = label;
  return { id, label, href: `/content/${id}`, permission, icon };
}

export const SIDEBAR_NAV_SECTIONS: readonly SidebarNavSection[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        href: '/',
        permission: 'dashboard.view',
        icon: LayoutGrid,
      },
      {
        id: 'sales-report',
        label: 'Sales Report',
        href: '/sales/reports',
        permission: 'reports.view',
        icon: TrendingUp,
      },
    ],
  },
  {
    id: 'sales',
    label: 'Sales',
    items: [
      {
        id: 'all-orders',
        label: 'All Orders',
        href: '/orders',
        permission: 'orders.view',
        icon: ShoppingCart,
      },
      {
        id: 'pending-confirmation',
        label: 'Pending Confirmation',
        href: '/orders?status=pending',
        permission: 'orders.view',
        icon: PhoneCall,
      },
      {
        id: 'manual-order',
        label: 'Manual Order',
        href: '/orders/new',
        permission: 'orders.create',
        icon: FilePlus2,
      },
      {
        id: 'returns',
        label: 'Returns & Cancellations',
        href: '/orders/returns',
        permission: 'orders.view',
        icon: RotateCcw,
      },
      {
        id: 'wishlists',
        label: 'Wishlists',
        href: '/orders/wishlists',
        permission: 'reports.view',
        icon: Heart,
      },
      {
        id: 'coupons',
        label: 'Coupons',
        href: '/sales/coupons',
        permission: 'coupons.view',
        icon: Percent,
      },
      {
        id: 'orders-trash',
        label: 'Trash',
        href: '/orders/trash',
        permission: 'orders.trash',
        icon: Trash2,
      },
    ],
  },
  {
    id: 'customers',
    label: 'Customers',
    items: [
      {
        id: 'customers',
        label: 'Customers',
        href: '/customers',
        permission: 'customers.view',
        icon: Users,
      },
      {
        id: 'fraud-checker',
        label: 'Fraud Checker',
        href: '/fraud-checker',
        permission: 'fraudCheck.lookup',
        icon: ShieldCheck,
      },
      {
        id: 'blocklist',
        label: 'Fraud Blocklist',
        href: '/customers/blocklist',
        permission: 'blocklist.manage',
        icon: ShieldAlert,
      },
    ],
  },
  {
    id: 'catalog',
    label: 'Catalog',
    items: [
      {
        id: 'all-products',
        label: 'All Products',
        href: '/products',
        permission: 'products.view',
        icon: Package,
      },
      {
        id: 'add-new-product',
        label: 'Add New Product',
        href: '/products/new',
        permission: 'products.edit',
        icon: PackagePlus,
      },
      {
        id: 'drafts',
        label: 'Drafts',
        href: '/products?status=draft',
        permission: 'products.edit',
        icon: FilePen,
      },
      {
        id: 'brands',
        label: 'Brands',
        href: '/catalog/brands',
        permission: 'products.view',
        icon: Tag,
      },
      {
        id: 'inventory',
        label: 'Inventory',
        href: '/inventory',
        permission: 'inventory.view',
        icon: Boxes,
      },
    ],
  },
  {
    id: 'content',
    label: 'Content',
    // shortcut: these open the /content/[page] placeholder until each editor is built (5.6+).
    items: [
      cms('homepage', 'Homepage', LayoutTemplate),
      cms('banners', 'Banners', SlidersVertical, 'banners.manage'),
      cms('hero-badges', 'Hero Badges', Award),
      cms('variant-types', 'Variant Types', Layers),
      cms('footer-contact', 'Footer & Contact', FileText),
      cms('reviews', 'Reviews', Star, 'reviews.manage'),
      cms('menu-manager', 'Menu Manager', Menu),
      cms('product-reviews', 'Product Reviews', MessageSquareText, 'reviews.manage'),
      cms('popup-ads', 'Popup Ads', Megaphone),
    ],
  },
  {
    id: 'media',
    label: 'Media',
    items: [
      {
        id: 'image-gallery',
        label: 'Image Gallery',
        href: '/media',
        permission: 'media.view',
        icon: Images,
      },
      {
        id: 'image-converter',
        label: 'Image Converter',
        href: '/media/convert',
        permission: 'media.edit',
        icon: RefreshCw,
      },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      {
        id: 'settings',
        label: 'Settings',
        href: '/settings',
        permission: 'settings.view',
        icon: Settings,
      },
      {
        id: 'admin-users',
        label: 'Admin Users',
        href: '/admin-users',
        permission: 'adminUsers.manage',
        icon: UserCog,
      },
      {
        id: 'permissions',
        label: 'Roles & Permissions',
        href: '/permissions',
        permission: 'permissions.manage',
        icon: KeyRound,
      },
    ],
  },
];

/** Sections with only the items these permissions allow; empty sections are dropped. */
export function getVisibleSidebarSections(
  permissions: readonly PermissionKey[],
): SidebarNavSection[] {
  return SIDEBAR_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => permissions.includes(item.permission)),
  })).filter((section) => section.items.length > 0);
}

/** Key needed to open this page (from its nav item), or null for pages without one. */
export function requiredPermission(pathname: string): PermissionKey | null {
  // The order edit page has no nav item of its own.
  if (/^\/orders\/[^/]+\/edit$/.test(pathname)) return 'orders.edit';
  // Product editor tabs (/products/:id/*) have no nav item either; saving is gated inside.
  if (/^\/products\/(?!new$)[^/]+(\/|$)/.test(pathname)) return 'products.view';
  for (const section of SIDEBAR_NAV_SECTIONS) {
    for (const item of section.items) {
      if (isNavHrefActive(item.href, pathname, null)) return item.permission;
    }
  }
  return null;
}

/** Order routes that are their own nav items (not an order detail page). */
const ORDER_SUBPAGES = new Set(['new', 'returns', 'invoices', 'trash', 'wishlists']);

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
