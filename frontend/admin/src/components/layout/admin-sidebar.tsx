'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { FileSpreadsheet, LayoutGrid, Menu, Package, PhoneCall, X } from 'lucide-react';
import type { PermissionKey } from '@ruvlora/shared';
import { cn } from '@/lib/utils';
import { isAdminAuthApiConfigured, logoutAdmin } from '@/lib/auth-client';
import { formatNewOrderBadge, useNewOrders } from '@/lib/new-orders';
import { useAdminSession, useCan } from '@/lib/use-admin-session';
import { NoAccess } from '@/components/ui/no-access';
import { getVisibleSidebarSections, isNavHrefActive, requiredPermission } from './nav-config';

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

interface SidebarContentProps {
  onNavigate?: (() => void) | undefined;
}

function SidebarContent({ onNavigate }: SidebarContentProps): React.JSX.Element {
  const pathname = usePathname() || '/';
  const searchParams = useSearchParams();
  const searchStatus = searchParams?.get('status') ?? null;
  const { admin, permissions } = useAdminSession();
  const newOrders = useNewOrders();

  const sections = React.useMemo(() => getVisibleSidebarSections(permissions), [permissions]);

  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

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

      <nav aria-label="Admin primary navigation" className="flex-1 overflow-y-auto px-3 pb-4">
        {sections.map((section) => (
          <div key={section.id} className="pt-4 first:pt-0">
            <h2
              id={`nav-section-${section.id}`}
              className="text-sidebar-muted px-3 pb-1.5 text-[11px] font-semibold tracking-wider uppercase"
            >
              {section.label}
            </h2>
            <ul aria-labelledby={`nav-section-${section.id}`} className="space-y-0.5">
              {section.items.map((item) => {
                const active = isNavHrefActive(item.href, pathname, searchStatus);
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={() => onNavigate?.()}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'focus-visible:ring-focus-ring flex items-center gap-3 rounded-sm border-l-2 px-3 py-2 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                        active
                          ? 'border-btn-blue bg-sidebar-surface text-sidebar-ink font-medium'
                          : 'text-sidebar-muted hover:bg-sidebar-surface/60 hover:text-sidebar-ink border-transparent font-normal',
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          active ? 'text-sidebar-ink' : 'text-sidebar-muted',
                        )}
                        aria-hidden="true"
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.id === 'all-orders' ? <NewOrdersBadge count={newOrders.count} /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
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
}): React.JSX.Element | null {
  const ordersActive = isNavHrefActive('/orders', pathname, searchStatus);
  const pendingActive = isNavHrefActive('/orders?status=pending', pathname, searchStatus);
  const newOrders = useNewOrders();
  if (!useCan('orders.view')) return null;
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
  const { permissions, isLoading } = useAdminSession();
  const can = (key: PermissionKey): boolean => permissions.includes(key);
  const needed = requiredPermission(pathname);
  // While /me loads, render the page; its own API calls are still guarded server-side.
  const blocked = !isLoading && needed !== null && !can(needed);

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
      <aside
        aria-label="Admin navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block"
      >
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

        {can('products.edit') ? (
          <Link
            href="/products/new"
            className="bg-btn-blue rounded-md px-3 py-1.5 text-xs font-medium text-white"
          >
            + Product
          </Link>
        ) : (
          <span className="w-10" aria-hidden="true" />
        )}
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
      <main className="flex min-h-screen flex-col pb-16 lg:pb-0 lg:pl-60">
        {blocked ? <NoAccess /> : children}
      </main>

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
        {can('products.view') ? (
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
        ) : null}
      </nav>
    </div>
  );
}
