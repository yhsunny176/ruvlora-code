'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ChevronDown,
  FileSpreadsheet,
  Image as ImageIcon,
  LayoutGrid,
  Menu,
  Package,
  PhoneCall,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isAdminAuthApiConfigured, logoutAdmin } from '@/lib/auth-client';
import { formatNewOrderBadge, useNewOrders } from '@/lib/new-orders';
import { useAdminSession } from '@/lib/use-admin-session';
import {
  NAV_GROUP_PREFIXES,
  getVisibleSidebarItems,
  isInNavGroup,
  isNavHrefActive,
  type SidebarNavItem,
} from './nav-config';

function SidebarIcon({
  icon,
  active,
}: {
  icon: SidebarNavItem['icon'];
  active: boolean;
}): React.JSX.Element {
  const cls = cn('h-4 w-4 shrink-0', active ? 'text-sidebar-ink' : 'text-sidebar-muted');
  switch (icon) {
    case 'dashboard':
      return <LayoutGrid className={cls} aria-hidden="true" />;
    case 'products':
      return <Package className={cls} aria-hidden="true" />;
    case 'sales':
      return <ShoppingBag className={cls} aria-hidden="true" />;
    case 'customers':
      return <Users className={cls} aria-hidden="true" />;
    case 'fraud-checker':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'blocklist':
      return <ShieldAlert className={cls} aria-hidden="true" />;
    case 'banners':
      return <ImageIcon className={cls} aria-hidden="true" />;
    case 'settings':
      return <Settings className={cls} aria-hidden="true" />;
  }
}

/** Count of storefront orders placed since the admin last looked at the Orders list. */
function NewOrdersBadge({
  count,
  className,
}: {
  count: number;
  className?: string;
}): React.JSX.Element | null {
  const text = formatNewOrderBadge(count);
  if (!text) return null;
  return (
    <span
      className={cn(
        'bg-btn-blue inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold text-white tabular-nums',
        className,
      )}
    >
      {text}
      <span className="sr-only"> new {count === 1 ? 'order' : 'orders'}</span>
    </span>
  );
}

function isGroupActive(
  item: SidebarNavItem,
  pathname: string,
  searchStatus: string | null,
): boolean {
  if (item.href) {
    return isNavHrefActive(item.href, pathname, searchStatus);
  }
  if (NAV_GROUP_PREFIXES[item.id]) {
    return isInNavGroup(item.id, pathname);
  }
  return Boolean(
    item.children?.some((child) => isNavHrefActive(child.href, pathname, searchStatus)),
  );
}

interface SidebarContentProps {
  onNavigate?: (() => void) | undefined;
}

function SidebarContent({ onNavigate }: SidebarContentProps): React.JSX.Element {
  const pathname = usePathname() || '/';
  const searchParams = useSearchParams();
  const searchStatus = searchParams?.get('status') ?? null;
  const { admin, role } = useAdminSession();
  const newOrders = useNewOrders();

  const visibleItems = React.useMemo(() => getVisibleSidebarItems(role), [role]);

  const [expandedGroups, setExpandedGroups] = React.useState<Record<string, boolean>>(() => ({
    'product-management': pathname === '/' || isInNavGroup('product-management', pathname),
    sales: isInNavGroup('sales', pathname),
  }));

  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  React.useEffect(() => {
    for (const groupId of Object.keys(NAV_GROUP_PREFIXES)) {
      if (isInNavGroup(groupId, pathname)) {
        setExpandedGroups((prev) => ({ ...prev, [groupId]: true }));
      }
    }
  }, [pathname]);

  const toggleGroup = (id: string): void => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleLogout = async (): Promise<void> => {
    setIsLoggingOut(true);
    try {
      if (isAdminAuthApiConfigured()) {
        await logoutAdmin();
      }
    } finally {
      setIsLoggingOut(false);
      if (typeof window !== 'undefined') {
        window.location.assign('/login');
      }
    }
  };

  return (
    <div className="bg-sidebar text-sidebar-ink flex h-full flex-col">
      {/* Top Logo Box matching screen-1.jpg */}
      <div className="px-5 pt-5 pb-6">
        <Link
          href="/"
          onClick={() => onNavigate?.()}
          aria-label="Ruvlora Admin Home"
          className="bg-btn-gray hover:bg-elevated focus-visible:ring-focus-ring flex h-11 w-full items-center justify-center rounded-xs px-4 transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
        >
          <img
            src="/logo/ruvlora-logo-primary.svg"
            alt="Ruvlora"
            width={118}
            height={25}
            className="h-5 w-auto"
          />
        </Link>
      </div>

      {/* Clean Minimal Navigation */}
      <nav aria-label="Admin primary navigation" className="flex-1 space-y-1 overflow-y-auto px-4">
        {visibleItems.map((item) => {
          if (!item.children) {
            const active = item.href ? isNavHrefActive(item.href, pathname, searchStatus) : false;
            return (
              <Link
                key={item.id}
                href={item.href ?? '/'}
                onClick={() => onNavigate?.()}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-sm px-2.5 py-2 text-sm transition-colors duration-150',
                  active
                    ? 'text-sidebar-ink font-medium'
                    : 'text-sidebar-muted hover:text-sidebar-ink font-normal',
                )}
              >
                <SidebarIcon icon={item.icon} active={active} />
                <span>{item.label}</span>
              </Link>
            );
          }

          const groupActive = isGroupActive(item, pathname, searchStatus);
          const isOpen = Boolean(expandedGroups[item.id]);

          return (
            <div key={item.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(item.id)}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-between rounded-sm px-2.5 py-2 text-left text-sm transition-colors duration-150',
                  groupActive
                    ? 'text-sidebar-ink font-medium'
                    : 'text-sidebar-muted hover:text-sidebar-ink font-normal',
                )}
              >
                <span className="inline-flex items-center gap-3">
                  <SidebarIcon icon={item.icon} active={groupActive} />
                  <span>{item.label}</span>
                  {item.id === 'sales' && !isOpen ? (
                    <NewOrdersBadge count={newOrders.count} />
                  ) : null}
                </span>
                <ChevronDown
                  className={cn(
                    'text-sidebar-muted h-3.5 w-3.5 transition-transform duration-150',
                    isOpen ? 'rotate-180' : '',
                  )}
                  aria-hidden="true"
                />
              </button>

              {isOpen ? (
                <div className="space-y-1 pt-1 pb-2 pl-9">
                  {item.children.map((child) => {
                    const childActive = isNavHrefActive(child.href, pathname, searchStatus);
                    return (
                      <Link
                        key={child.id}
                        href={child.href}
                        onClick={() => onNavigate?.()}
                        aria-current={childActive ? 'page' : undefined}
                        className={cn(
                          'flex items-center gap-2 rounded-sm py-1.5 text-[13px] transition-colors duration-150',
                          childActive
                            ? 'text-sidebar-ink font-medium'
                            : 'text-sidebar-muted hover:text-sidebar-ink font-normal',
                        )}
                      >
                        {child.label}
                        {child.id === 'all-orders' ? (
                          <NewOrdersBadge count={newOrders.count} />
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      {/* Bottom Profile & Logout matching screen-1.jpg */}
      <div className="mt-auto space-y-3 px-5 pt-4 pb-6">
        <Link
          href="/account"
          onClick={() => onNavigate?.()}
          className="block rounded-sm py-1 transition-opacity duration-150 hover:opacity-85"
        >
          <div className="text-sidebar-ink truncate text-sm font-medium">
            {admin?.fullName ?? 'Ruvlora Owner'}
          </div>
          <div className="text-sidebar-muted mt-0.5 truncate text-xs">
            {admin?.email ?? 'owner@ruvlora.com'}
          </div>
        </Link>

        <button
          type="button"
          disabled={isLoggingOut}
          onClick={() => void handleLogout()}
          className="bg-elevated text-espresso hover:bg-btn-gray focus-visible:ring-focus-ring flex h-11 w-full cursor-pointer items-center justify-center rounded-sm text-xs font-semibold tracking-wider uppercase transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
        >
          {isLoggingOut ? 'Signing Out...' : 'LOGOUT'}
        </button>
      </div>
    </div>
  );
}

/** Orders / Pending tabs of the mobile bottom bar; "Pending" is `/orders?status=pending`. */
function MobileOrdersLinks({
  pathname,
  searchStatus,
}: {
  pathname: string;
  searchStatus: string | null;
}): React.JSX.Element {
  const ordersActive = isNavHrefActive('/orders', pathname, searchStatus);
  const pendingActive = isNavHrefActive('/orders?status=pending', pathname, searchStatus);
  const newOrders = useNewOrders();
  return (
    <>
      <Link
        href="/orders"
        aria-current={ordersActive ? 'page' : undefined}
        className={cn(
          'flex flex-col items-center gap-0.5 px-3 py-1 text-xs',
          ordersActive ? 'text-espresso font-semibold' : 'text-walnut font-medium',
        )}
      >
        <span className="relative">
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          <NewOrdersBadge count={newOrders.count} className="absolute -top-1.5 left-2.5" />
        </span>
        <span>Orders</span>
      </Link>
      <Link
        href="/orders?status=pending"
        aria-current={pendingActive ? 'page' : undefined}
        className={cn(
          'flex flex-col items-center gap-0.5 px-3 py-1 text-xs',
          pendingActive ? 'text-espresso font-semibold' : 'text-walnut font-medium',
        )}
      >
        <PhoneCall className="h-4 w-4" aria-hidden="true" />
        <span>Pending</span>
      </Link>
    </>
  );
}

function MobileOrdersLinksWithStatus({ pathname }: { pathname: string }): React.JSX.Element {
  const searchStatus = useSearchParams()?.get('status') ?? null;
  return <MobileOrdersLinks pathname={pathname} searchStatus={searchStatus} />;
}

export function AdminDashboardShell({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const pathname = usePathname() || '/';

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <div className="bg-canvas text-espresso min-h-screen">
      {/* Desktop Fixed Left Sidebar (240px matching screen-1.jpg) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
        <React.Suspense fallback={<div className="bg-sidebar h-full w-full" />}>
          <SidebarContent />
        </React.Suspense>
      </aside>

      {/* Mobile Top Bar (< lg) */}
      <header className="border-ledger bg-paper sticky top-0 z-20 flex h-14 items-center justify-between border-b px-4 lg:hidden">
        <button
          type="button"
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(true)}
          className="text-espresso hover:bg-linen inline-flex h-10 w-10 items-center justify-center rounded-md"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <Link href="/" className="inline-flex items-center">
          <img
            src="/logo/ruvlora-logo-primary.svg"
            alt="Ruvlora"
            width={114}
            height={24}
            className="h-5 w-auto"
          />
        </Link>

        <Link
          href="/products/new"
          className="bg-btn-blue rounded-md px-3 py-1.5 text-xs font-medium text-white"
        >
          + Product
        </Link>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation drawer"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="bg-sidebar/50 fixed inset-0"
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-60 max-w-[85vw] shadow-lg">
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileOpen(false)}
              className="text-sidebar-ink hover:bg-sidebar-surface absolute top-3.5 right-3 z-20 inline-flex h-8 w-8 items-center justify-center rounded-md"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <React.Suspense fallback={<div className="bg-sidebar h-full w-full" />}>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </React.Suspense>
          </div>
        </div>
      ) : null}

      {/* Main Workspace */}
      <div className="flex min-h-screen flex-col pb-16 lg:pb-0 lg:pl-60">{children}</div>

      {/* Mobile Persistent Bottom Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="border-ledger bg-paper fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t px-2 py-2 lg:hidden"
      >
        <Link
          href="/"
          aria-current={pathname === '/' ? 'page' : undefined}
          className={cn(
            'flex flex-col items-center gap-0.5 px-3 py-1 text-xs',
            pathname === '/' ? 'text-espresso font-semibold' : 'text-walnut font-medium',
          )}
        >
          <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          <span>Dashboard</span>
        </Link>
        {/* useSearchParams needs a Suspense boundary, or every dashboard page fails to prerender. */}
        <React.Suspense fallback={<MobileOrdersLinks pathname={pathname} searchStatus={null} />}>
          <MobileOrdersLinksWithStatus pathname={pathname} />
        </React.Suspense>
        <Link
          href="/products"
          aria-current={pathname.startsWith('/products') ? 'page' : undefined}
          className={cn(
            'flex flex-col items-center gap-0.5 px-3 py-1 text-xs',
            pathname.startsWith('/products')
              ? 'text-espresso font-semibold'
              : 'text-walnut font-medium',
          )}
        >
          <Package className="h-4 w-4" aria-hidden="true" />
          <span>Products</span>
        </Link>
      </nav>
    </div>
  );
}
