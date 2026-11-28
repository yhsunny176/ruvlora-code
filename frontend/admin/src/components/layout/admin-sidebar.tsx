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
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isAdminAuthApiConfigured, logoutAdmin, type AdminRole } from '@/lib/auth-client';
import { useAdminSession } from '@/lib/use-admin-session';
import { getVisibleSidebarItems, type SidebarNavItem } from './nav-config';

const ROLE_LABEL: Record<AdminRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  staff: 'Staff',
};

function SidebarIcon({
  icon,
  active,
}: {
  icon: SidebarNavItem['icon'];
  active: boolean;
}): React.JSX.Element {
  const cls = cn('h-4 w-4 shrink-0', active ? 'text-gold' : 'text-sidebar-muted');
  switch (icon) {
    case 'dashboard':
      return <LayoutGrid className={cls} aria-hidden="true" />;
    case 'products':
      return <Package className={cls} aria-hidden="true" />;
    case 'sales':
      return <ShoppingBag className={cls} aria-hidden="true" />;
    case 'customers':
      return <Users className={cls} aria-hidden="true" />;
    case 'blocklist':
      return <ShieldAlert className={cls} aria-hidden="true" />;
    case 'banners':
      return <ImageIcon className={cls} aria-hidden="true" />;
    case 'settings':
      return <Settings className={cls} aria-hidden="true" />;
  }
}

function isHrefActive(href: string, pathname: string, searchStatus: string | null): boolean {
  if (href === '/') {
    return pathname === '/';
  }
  if (href === '/products?status=draft') {
    return pathname === '/products' && searchStatus === 'draft';
  }
  if (href === '/products') {
    return pathname === '/products' && searchStatus !== 'draft';
  }
  if (href === '/products/new') {
    return pathname === '/products/new';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function isGroupActive(
  item: SidebarNavItem,
  pathname: string,
  searchStatus: string | null,
): boolean {
  if (item.href) {
    return isHrefActive(item.href, pathname, searchStatus);
  }
  if (item.id === 'product-management') {
    return (
      pathname.startsWith('/products') ||
      pathname.startsWith('/catalog') ||
      pathname.startsWith('/inventory')
    );
  }
  return Boolean(item.children?.some((child) => isHrefActive(child.href, pathname, searchStatus)));
}

interface SidebarContentProps {
  onNavigate?: (() => void) | undefined;
}

function SidebarContent({ onNavigate }: SidebarContentProps): React.JSX.Element {
  const pathname = usePathname() || '/';
  const searchParams = useSearchParams();
  const searchStatus = searchParams?.get('status') ?? null;
  const { admin, role } = useAdminSession();

  const visibleItems = React.useMemo(() => getVisibleSidebarItems(role), [role]);

  const [expandedGroups, setExpandedGroups] = React.useState<Record<string, boolean>>(() => ({
    'product-management':
      pathname === '/' ||
      pathname.startsWith('/products') ||
      pathname.startsWith('/catalog') ||
      pathname.startsWith('/inventory'),
    sales: pathname.startsWith('/orders'),
  }));

  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  React.useEffect(() => {
    if (
      pathname.startsWith('/products') ||
      pathname.startsWith('/catalog') ||
      pathname.startsWith('/inventory')
    ) {
      setExpandedGroups((prev) => ({ ...prev, 'product-management': true }));
    } else if (pathname.startsWith('/orders')) {
      setExpandedGroups((prev) => ({ ...prev, sales: true }));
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
      {/* Brand Block */}
      <div className="border-sidebar-border flex items-center justify-between border-b px-5 py-4">
        <Link
          href="/"
          onClick={() => onNavigate?.()}
          className="focus-visible:ring-gold inline-flex items-center gap-2 rounded-sm focus-visible:ring-2 focus-visible:outline-none"
          aria-label="Ruvlora Admin Home"
        >
          <span
            aria-hidden="true"
            className="bg-gold block h-7 w-32"
            style={{
              WebkitMaskImage: 'url(/logo/ruvlora-logo-primary.svg)',
              maskImage: 'url(/logo/ruvlora-logo-primary.svg)',
              WebkitMaskRepeat: 'no-repeat',
              maskRepeat: 'no-repeat',
              WebkitMaskPosition: 'left center',
              maskPosition: 'left center',
              WebkitMaskSize: 'contain',
              maskSize: 'contain',
            }}
          />
          <span className="sr-only">Ruvlora</span>
        </Link>
        <span className="border-sidebar-border bg-sidebar-surface text-gold rounded-xs border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase">
          Admin
        </span>
      </div>

      {/* Primary Navigation */}
      <nav
        aria-label="Admin primary navigation"
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
      >
        {visibleItems.map((item) => {
          if (!item.children) {
            const active = item.href ? isHrefActive(item.href, pathname, searchStatus) : false;
            return (
              <Link
                key={item.id}
                href={item.href ?? '/'}
                onClick={() => onNavigate?.()}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                  active
                    ? 'bg-sidebar-surface text-sidebar-ink'
                    : 'text-sidebar-muted hover:bg-sidebar-surface hover:text-sidebar-ink',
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
            <div key={item.id} className="space-y-0.5">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(item.id)}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2.5 text-left text-sm font-medium transition-colors duration-150',
                  groupActive
                    ? 'bg-sidebar-surface text-sidebar-ink'
                    : 'text-sidebar-muted hover:bg-sidebar-surface hover:text-sidebar-ink',
                )}
              >
                <span className="inline-flex items-center gap-3">
                  <SidebarIcon icon={item.icon} active={groupActive} />
                  <span>{item.label}</span>
                </span>
                <ChevronDown
                  className={cn(
                    'text-sidebar-muted h-4 w-4 transition-transform duration-150',
                    isOpen ? 'rotate-180' : '',
                  )}
                  aria-hidden="true"
                />
              </button>

              {isOpen ? (
                <div className="space-y-0.5 pt-0.5 pb-1 pl-9">
                  {item.children.map((child) => {
                    const childActive = isHrefActive(child.href, pathname, searchStatus);
                    return (
                      <Link
                        key={child.id}
                        href={child.href}
                        onClick={() => onNavigate?.()}
                        aria-current={childActive ? 'page' : undefined}
                        className={cn(
                          'block rounded-md px-3 py-2 text-[13px] transition-colors duration-150',
                          childActive
                            ? 'bg-sidebar-surface text-gold font-semibold'
                            : 'text-sidebar-muted hover:bg-sidebar-surface hover:text-sidebar-ink font-normal',
                        )}
                      >
                        {child.label}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      {/* Bottom Profile & Logout Block (Matching screen-1.jpg footer structure) */}
      <div className="border-sidebar-border space-y-3 border-t p-4">
        <Link
          href="/account"
          onClick={() => onNavigate?.()}
          className="hover:bg-sidebar-surface block rounded-md px-2 py-1.5 transition-colors duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sidebar-ink truncate text-sm font-semibold">
              {admin?.fullName ?? 'Ruvlora Admin'}
            </span>
            <span className="border-sidebar-border text-gold rounded-xs border px-1.5 py-0.5 text-[10px] font-medium uppercase">
              {ROLE_LABEL[role]}
            </span>
          </div>
          <div className="text-sidebar-muted mt-0.5 truncate text-xs">
            {admin?.email ?? 'ops@ruvlora.com'}
          </div>
        </Link>

        <button
          type="button"
          disabled={isLoggingOut}
          onClick={() => void handleLogout()}
          className="bg-elevated text-espresso hover:bg-linen focus-visible:ring-gold flex h-10 w-full cursor-pointer items-center justify-center rounded-md text-xs font-semibold tracking-wider uppercase transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
        >
          {isLoggingOut ? 'Signing Out...' : 'LOGOUT'}
        </button>
      </div>
    </div>
  );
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
      {/* Desktop Fixed Left Sidebar (256px) */}
      <aside className="border-sidebar-border fixed inset-y-0 left-0 z-30 hidden w-64 border-r lg:block">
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

        <Link href="/" className="inline-flex items-center gap-2">
          <img
            src="/logo/ruvlora-logo-primary.svg"
            alt="Ruvlora"
            width={118}
            height={26}
            className="h-6 w-auto"
          />
        </Link>

        <Link
          href="/products/new"
          className="bg-amber text-paper rounded-md px-2.5 py-1.5 text-xs font-semibold"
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
            className="bg-espresso/50 fixed inset-0"
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-64 max-w-[85vw] shadow-lg">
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
      <div className="flex min-h-screen flex-col pb-16 lg:pb-0 lg:pl-64">{children}</div>

      {/* Mobile Persistent Bottom Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="border-strong bg-paper fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t px-2 py-2 lg:hidden"
      >
        <Link
          href="/"
          aria-current={pathname === '/' ? 'page' : undefined}
          className={cn(
            'flex flex-col items-center gap-0.5 px-3 py-1 text-xs',
            pathname === '/' ? 'text-espresso font-semibold' : 'text-walnut font-medium',
          )}
        >
          <LayoutGrid className="text-amber h-4 w-4" aria-hidden="true" />
          <span>Dashboard</span>
        </Link>
        <Link
          href="/orders"
          aria-current={pathname === '/orders' ? 'page' : undefined}
          className={cn(
            'flex flex-col items-center gap-0.5 px-3 py-1 text-xs',
            pathname === '/orders' ? 'text-espresso font-semibold' : 'text-walnut font-medium',
          )}
        >
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          <span>Orders</span>
        </Link>
        <Link
          href="/orders/queue"
          aria-current={pathname.startsWith('/orders/queue') ? 'page' : undefined}
          className={cn(
            'flex flex-col items-center gap-0.5 px-3 py-1 text-xs',
            pathname.startsWith('/orders/queue')
              ? 'text-espresso font-semibold'
              : 'text-walnut font-medium',
          )}
        >
          <PhoneCall className="text-amber h-4 w-4" aria-hidden="true" />
          <span>Queue</span>
        </Link>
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
