'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

export interface MenuNavItem {
  readonly id: string;
  readonly label: string;
  readonly href: string;
}

export const MENU_NAV_ITEMS: readonly MenuNavItem[] = [
  { id: 'home', label: 'HOME', href: '/' },
  { id: 'all-perfumes', label: 'ALL PERFUMES', href: '/shop' },
  { id: 'new-arrivals', label: 'NEW ARRIVALS', href: '/shop?sort=newest' },
  { id: 'brands', label: 'BRANDS', href: '/shop?view=brands' },
  { id: 'men', label: 'MEN', href: '/shop?gender=male' },
  { id: 'women', label: 'WOMEN', href: '/shop?gender=female' },
  { id: 'sale', label: 'SALE', href: '/shop?sale=true' },
] as const;

export interface MenuNavBarProps {
  /** Override navigation items (defaults to the 7 items from ruvlora-design/navbar.jpg) */
  items?: readonly MenuNavItem[];
  /** Explicit active item ID override (takes precedence over pathname resolution) */
  activeId?: string;
  className?: string;
}

/**
 * Resolves the active navigation item ID from an explicit override or current pathname.
 * Uses pathname matching only (never useSearchParams) so static RSC prerendering stays intact.
 */
export function resolveActiveNavId(
  pathname: string | null,
  items: readonly MenuNavItem[] = MENU_NAV_ITEMS,
  activeId?: string,
): string | null {
  if (activeId !== undefined) {
    return activeId || null;
  }

  if (pathname === null || pathname === '/') {
    const homeItem = items.find((item) => item.href === '/');
    return homeItem ? homeItem.id : null;
  }

  const exactMatch = items.find((item) => item.href === pathname);
  if (exactMatch) {
    return exactMatch.id;
  }

  if (pathname === '/shop') {
    const shopItem = items.find((item) => item.href.split('?')[0] === '/shop');
    return shopItem ? shopItem.id : null;
  }

  return null;
}

/**
 * Storefront Primary Menu Navigation Bar (Section 2, matching `ruvlora-design/navbar.jpg`).
 * Renders a 7-column desktop grid (`92px` + `1px` `#C3C2C0` bottom border) with a `6px` `#CE9933`
 * active indicator bar, and a horizontally scrollable single-row strip on mobile viewports.
 */
export function MenuNavBar({
  items = MENU_NAV_ITEMS,
  activeId,
  className,
}: MenuNavBarProps): React.JSX.Element {
  const pathname = usePathname();
  const resolvedActiveId = resolveActiveNavId(pathname, items, activeId);

  return (
    <nav
      aria-label="Primary"
      className={cn(
        'w-full border-b border-[var(--color-border-navbar)] bg-[var(--color-surface-background)] text-[var(--color-ink-primary)]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] lg:px-20">
        <ul className="flex h-[56px] w-full scrollbar-none flex-nowrap items-stretch overflow-x-auto overscroll-x-contain px-4 sm:h-[64px] sm:px-8 md:grid md:h-[92px] md:grid-cols-7 md:overflow-visible md:px-8 lg:px-0">
          {items.map((item) => {
            const isActive = item.id === resolvedActiveId;

            return (
              <li key={item.id} className="flex shrink-0 md:min-w-0">
                <Link
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'group relative flex h-full w-full items-center justify-center px-4 text-[13px] leading-none font-normal tracking-[0.02em] whitespace-nowrap text-[var(--color-ink-primary)] uppercase transition-colors duration-150 hover:text-[var(--color-ink-brand)] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none focus-visible:ring-inset sm:px-5 sm:text-[14px] md:px-1 md:text-[13px] lg:px-2 lg:text-[16px]',
                  )}
                >
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute inset-x-0 bottom-0 h-[4px] transition-opacity duration-150 md:h-[6px]',
                      isActive
                        ? 'bg-[var(--color-accent-gold)] opacity-100'
                        : 'bg-[var(--color-accent-gold)]/45 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                    )}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
