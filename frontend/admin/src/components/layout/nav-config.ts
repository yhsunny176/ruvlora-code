import type { LucideIcon } from 'lucide-react';
import {
  Award,
  Boxes,
  FileText,
  FilePen,
  FilePlus2,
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
import type { AdminRole } from '@/lib/auth-client';

export interface SidebarNavItem {
  id: string;
  label: string;
  href: string;
  roles: readonly AdminRole[];
  icon: LucideIcon;
}

export interface SidebarNavSection {
  id: string;
  label: string;
  items: readonly SidebarNavItem[];
}

const ALL_ROLES: readonly AdminRole[] = ['owner', 'manager', 'staff'];
const MANAGERS: readonly AdminRole[] = ['owner', 'manager'];

/** Website content pages live under /content/<id>. */
export const CMS_PAGES: Record<string, string> = {};
function cms(id: string, label: string, icon: LucideIcon): SidebarNavItem {
  CMS_PAGES[id] = label;
  return { id, label, href: `/content/${id}`, roles: MANAGERS, icon };
}

export const SIDEBAR_NAV_SECTIONS: readonly SidebarNavSection[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', href: '/', roles: ALL_ROLES, icon: LayoutGrid },
      // Every admin sees every Sales page for now; a Roles & Permissions page comes later.
      {
        id: 'sales-report',
        label: 'Sales Report',
        href: '/sales/reports',
        roles: ALL_ROLES,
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
        roles: ALL_ROLES,
        icon: ShoppingCart,
      },
      {
        id: 'pending-confirmation',
        label: 'Pending Confirmation',
        href: '/orders?status=pending',
        roles: ALL_ROLES,
        icon: PhoneCall,
      },
      {
        id: 'manual-order',
        label: 'Manual Order',
        href: '/orders/new',
        roles: ALL_ROLES,
        icon: FilePlus2,
      },
      {
        id: 'returns',
        label: 'Returns & Cancellations',
        href: '/orders/returns',
        roles: ALL_ROLES,
        icon: RotateCcw,
      },
      { id: 'coupons', label: 'Coupons', href: '/sales/coupons', roles: ALL_ROLES, icon: Percent },
      { id: 'orders-trash', label: 'Trash', href: '/orders/trash', roles: ALL_ROLES, icon: Trash2 },
    ],
  },
  {
    id: 'customers',
    label: 'Customers',
    items: [
      { id: 'customers', label: 'Customers', href: '/customers', roles: MANAGERS, icon: Users },
      {
        id: 'fraud-checker',
        label: 'Fraud Checker',
        href: '/fraud-checker',
        roles: MANAGERS,
        icon: ShieldCheck,
      },
      {
        id: 'blocklist',
        label: 'Fraud Blocklist',
        href: '/customers/blocklist',
        roles: MANAGERS,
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
        roles: ALL_ROLES,
        icon: Package,
      },
      {
        id: 'add-new-product',
        label: 'Add New Product',
        href: '/products/new',
        roles: MANAGERS,
        icon: PackagePlus,
      },
      {
        id: 'drafts',
        label: 'Drafts',
        href: '/products?status=draft',
        roles: MANAGERS,
        icon: FilePen,
      },
      { id: 'brands', label: 'Brands', href: '/catalog/brands', roles: ALL_ROLES, icon: Tag },
      { id: 'inventory', label: 'Inventory', href: '/inventory', roles: ALL_ROLES, icon: Boxes },
    ],
  },
  {
    id: 'content',
    label: 'Content',
    // shortcut: these open the /content/[page] placeholder until each editor is built (5.6+).
    items: [
      cms('homepage', 'Homepage', LayoutTemplate),
      cms('banners', 'Banners', SlidersVertical),
      cms('hero-badges', 'Hero Badges', Award),
      cms('footer-contact', 'Footer & Contact', FileText),
      cms('reviews', 'Reviews', Star),
      cms('menu-manager', 'Menu Manager', Menu),
      cms('product-reviews', 'Product Reviews', MessageSquareText),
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
        roles: ALL_ROLES,
        icon: Images,
      },
      {
        id: 'image-converter',
        label: 'Image Converter',
        href: '/media/convert',
        roles: MANAGERS,
        icon: RefreshCw,
      },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { id: 'settings', label: 'Settings', href: '/settings', roles: ['owner'], icon: Settings },
      {
        id: 'admin-users',
        label: 'Admin Users',
        href: '/admin-users',
        roles: ['owner'],
        icon: UserCog,
      },
    ],
  },
];

/** Sections with only the items this role may see; empty sections are dropped. */
export function getVisibleSidebarSections(role: AdminRole): SidebarNavSection[] {
  return SIDEBAR_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.roles.includes(role)),
  })).filter((section) => section.items.length > 0);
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
