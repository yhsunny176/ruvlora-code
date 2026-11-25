'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP);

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
 * Renders a 7-column desktop grid (`92px` + `1px` `#C3C2C0` bottom border) with a subtle GSAP
 * mount settle and a GPU-composited `#CE9933` gold underline that glides across hovered columns.
 */
export function MenuNavBar({
  items = MENU_NAV_ITEMS,
  activeId,
  className,
}: MenuNavBarProps): React.JSX.Element {
  const pathname = usePathname();
  const resolvedActiveId = resolveActiveNavId(pathname, items, activeId);

  const navRef = React.useRef<HTMLElement>(null);
  const indicatorRef = React.useRef<HTMLSpanElement>(null);
  const isIndicatorVisibleRef = React.useRef(false);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-nav-item="true"]', {
          y: 8,
          opacity: 0,
          duration: 0.45,
          stagger: 0.045,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
        });
      });

      return () => mm.revert();
    },
    { scope: navRef },
  );

  const handleItemPointerEnter = contextSafe((event: React.PointerEvent<HTMLLIElement>) => {
    if (event.pointerType === 'touch') {
      return;
    }

    const indicatorEl = indicatorRef.current;
    const itemEl = event.currentTarget;
    if (!indicatorEl || indicatorEl.offsetWidth === 0) {
      return;
    }

    const targetX = itemEl.offsetLeft;
    const targetScaleX = itemEl.offsetWidth / indicatorEl.offsetWidth;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!isIndicatorVisibleRef.current) {
      gsap.set(indicatorEl, {
        x: targetX,
        scaleX: reduceMotion ? targetScaleX : targetScaleX * 0.85,
        transformOrigin: 'left center',
      });
      gsap.to(indicatorEl, {
        opacity: 1,
        scaleX: targetScaleX,
        duration: reduceMotion ? 0 : 0.28,
        ease: MOTION_CONFIG.revealEase,
        overwrite: 'auto',
      });
      isIndicatorVisibleRef.current = true;
      return;
    }

    gsap.to(indicatorEl, {
      x: targetX,
      scaleX: targetScaleX,
      opacity: 1,
      duration: reduceMotion ? 0 : 0.32,
      ease: MOTION_CONFIG.revealEase,
      overwrite: 'auto',
    });
  });

  const handleNavPointerLeave = contextSafe(() => {
    isIndicatorVisibleRef.current = false;
    const indicatorEl = indicatorRef.current;
    if (!indicatorEl) {
      return;
    }

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    gsap.to(indicatorEl, {
      opacity: 0,
      duration: reduceMotion ? 0 : 0.22,
      ease: MOTION_CONFIG.revealEase,
      overwrite: 'auto',
    });
  });

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className={cn(
        'w-full border-b border-[var(--color-border-navbar)] bg-[var(--color-surface-background)] text-[var(--color-ink-primary)]',
        className,
      )}
    >
      <div className="relative mx-auto w-full max-w-[1440px] lg:px-12 xl:px-20">
        <ul
          onPointerLeave={handleNavPointerLeave}
          className="relative flex h-[52px] w-full snap-x snap-mandatory scroll-px-3 scrollbar-none flex-nowrap items-stretch overflow-x-auto overscroll-x-contain px-3 sm:h-[60px] sm:scroll-px-6 sm:px-6 md:grid md:h-[76px] md:snap-none md:grid-cols-7 md:overflow-visible md:px-8 lg:h-[92px] lg:px-0"
        >
          {items.map((item) => {
            const isActive = item.id === resolvedActiveId;

            return (
              <li
                key={item.id}
                data-nav-item="true"
                onPointerEnter={handleItemPointerEnter}
                className="flex shrink-0 snap-start md:min-w-0"
              >
                <Link
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className="flex h-full w-full items-center justify-center px-3.5 text-[13px] leading-none font-normal tracking-[0.02em] whitespace-nowrap text-[var(--color-ink-primary)] uppercase transition-colors duration-150 hover:text-[var(--color-ink-brand)] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none focus-visible:ring-inset active:text-[var(--color-ink-brand)] sm:px-5 sm:text-[14px] md:px-1 md:text-[12px] lg:px-2 lg:text-[14px] xl:text-[16px]"
                >
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}

          <li
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[4px] md:h-[6px]"
          >
            <span
              ref={indicatorRef}
              data-nav-indicator="true"
              aria-hidden="true"
              className="block h-full w-full origin-left bg-[var(--color-accent-gold)] opacity-0 will-change-[transform,opacity]"
            />
          </li>
        </ul>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--color-surface-background)] to-transparent md:hidden"
        />
      </div>
    </nav>
  );
}
