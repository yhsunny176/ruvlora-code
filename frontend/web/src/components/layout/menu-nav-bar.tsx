'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { MOBILE_BRANDS_SUBMENU_ID, MobileNavDrawer } from '@/components/layout/mobile-nav-drawer';
import { BRANDS_MEGA_MENU_ID, BrandsMegaMenu } from '@/components/layout/brands-mega-menu';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import type { BrandsMenuData } from '@/lib/brands-menu';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP);

export const MOBILE_NAV_DRAWER_ID = 'storefront-mobile-nav-drawer';
export { BRANDS_MEGA_MENU_ID, MOBILE_BRANDS_SUBMENU_ID };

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
  /** Initial open state for the mobile hamburger drawer */
  defaultMobileMenuOpen?: boolean;
  /** Initial expanded state for the mobile Brands accordion inside the drawer */
  defaultMobileBrandsOpen?: boolean;
  /** Initial open state for the desktop Brands mega-menu */
  defaultBrandsMenuOpen?: boolean;
  /** Live Brands menu data from `fetchBrandsMenu`; omitted shows only Brands A-Z. */
  brandsMenu?: BrandsMenuData;
  className?: string;
}

function HamburgerIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="16"
      viewBox="0 0 20 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      className={className}
    >
      <path d="M1.5 2.5H18.5" />
      <path d="M1.5 8H18.5" />
      <path d="M1.5 13.5H18.5" />
    </svg>
  );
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
 * Renders a 7-column desktop grid (`md+`) with subtle GSAP mount settle and a GPU-composited
 * `#CE9933` gold underline that glides across hovered columns, paired with an accessible
 * hamburger menu + slide-over drawer on mobile (`< md`) viewports.
 */
export function MenuNavBar({
  items = MENU_NAV_ITEMS,
  activeId,
  defaultMobileMenuOpen = false,
  defaultMobileBrandsOpen = false,
  defaultBrandsMenuOpen = false,
  brandsMenu,
  className,
}: MenuNavBarProps): React.JSX.Element {
  const pathname = usePathname();
  const resolvedActiveId = resolveActiveNavId(pathname, items, activeId);

  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(defaultMobileMenuOpen);
  const [brandsMenuOpen, setBrandsMenuOpen] = React.useState(defaultBrandsMenuOpen);

  const navRef = React.useRef<HTMLElement>(null);
  const menuButtonRef = React.useRef<HTMLButtonElement>(null);
  const brandsItemRef = React.useRef<HTMLLIElement>(null);
  const brandsLinkRef = React.useRef<HTMLAnchorElement>(null);
  const indicatorRef = React.useRef<HTMLSpanElement>(null);
  const isIndicatorVisibleRef = React.useRef(false);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCloseTimer = React.useCallback((): void => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      clearCloseTimer();
    };
  }, [clearCloseTimer]);

  const handleCloseMobileMenu = React.useCallback((): void => {
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        menuButtonRef.current?.focus();
      });
    }
  }, []);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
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

  const showIndicatorForItem = contextSafe((itemEl: HTMLLIElement) => {
    const indicatorEl = indicatorRef.current;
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

  const hideIndicator = contextSafe(() => {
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

  const scheduleCloseBrandsMenu = React.useCallback((): void => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setBrandsMenuOpen(false);
      hideIndicator();
    }, 120);
  }, [clearCloseTimer, hideIndicator]);

  const handleCloseBrandsMenu = React.useCallback((): void => {
    clearCloseTimer();
    setBrandsMenuOpen(false);
    hideIndicator();
  }, [clearCloseTimer, hideIndicator]);

  React.useEffect(() => {
    if (!brandsMenuOpen || typeof document === 'undefined') {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        handleCloseBrandsMenu();
        brandsLinkRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [brandsMenuOpen, handleCloseBrandsMenu]);

  const handleItemPointerEnter = (
    itemId: string,
    event: React.PointerEvent<HTMLLIElement>,
  ): void => {
    if (event.pointerType === 'touch') {
      return;
    }

    clearCloseTimer();
    setBrandsMenuOpen(itemId === 'brands');
    showIndicatorForItem(event.currentTarget);
  };

  const handleNavPointerLeave = (): void => {
    if (brandsMenuOpen) {
      scheduleCloseBrandsMenu();
      return;
    }
    hideIndicator();
  };

  const handleMegaMenuPointerEnter = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === 'touch') {
      return;
    }
    clearCloseTimer();
    setBrandsMenuOpen(true);
    if (brandsItemRef.current) {
      showIndicatorForItem(brandsItemRef.current);
    }
  };

  const handleMegaMenuPointerLeave = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === 'touch') {
      return;
    }
    scheduleCloseBrandsMenu();
  };

  const handleItemFocus = (itemId: string, event: React.FocusEvent<HTMLLIElement>): void => {
    clearCloseTimer();
    if (itemId === 'brands') {
      setBrandsMenuOpen(true);
      if (brandsItemRef.current) {
        showIndicatorForItem(brandsItemRef.current);
      }
      return;
    }
    setBrandsMenuOpen(false);
    showIndicatorForItem(event.currentTarget);
  };

  const handleNavBlurCapture = (event: React.FocusEvent<HTMLElement>): void => {
    const nextFocused = event.relatedTarget as Node | null;
    if (!nextFocused || !event.currentTarget.contains(nextFocused)) {
      clearCloseTimer();
      setBrandsMenuOpen(false);
      hideIndicator();
    }
  };

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      onBlurCapture={handleNavBlurCapture}
      className={cn(
        'border-navbar-border bg-surface text-primary relative z-30 w-full border-b',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] lg:px-12 xl:px-20">
        {/* Mobile Hamburger Trigger Bar (< md) */}
        <div className="flex h-[52px] items-center px-3 sm:h-[56px] sm:px-6 md:hidden">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls={MOBILE_NAV_DRAWER_ID}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="text-primary hover:text-brand focus-visible:ring-focus inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[4px] px-1.5 text-[13px] leading-none font-normal tracking-[0.06em] uppercase transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
          >
            <HamburgerIcon className="h-4 w-5 shrink-0" />
            <span>Menu</span>
          </button>
        </div>

        {/* Desktop 7-Column Grid (md+) */}
        <ul
          onPointerLeave={handleNavPointerLeave}
          className="relative hidden w-full md:grid md:h-[76px] md:grid-cols-7 md:items-stretch md:overflow-visible md:px-8 lg:h-[92px] lg:px-0"
        >
          {items.map((item) => {
            const isActive = item.id === resolvedActiveId;
            const isBrands = item.id === 'brands';

            return (
              <li
                key={item.id}
                ref={isBrands ? brandsItemRef : undefined}
                data-nav-item="true"
                onPointerEnter={(event) => handleItemPointerEnter(item.id, event)}
                onFocus={(event) => handleItemFocus(item.id, event)}
                className="flex min-w-0"
              >
                <Link
                  ref={isBrands ? brandsLinkRef : undefined}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  aria-expanded={isBrands ? brandsMenuOpen : undefined}
                  aria-controls={isBrands ? BRANDS_MEGA_MENU_ID : undefined}
                  aria-haspopup={isBrands ? 'true' : undefined}
                  className="text-primary hover:text-brand focus-visible:ring-focus flex h-full w-full items-center justify-center px-1 text-[12px] leading-none font-normal tracking-[0.02em] whitespace-nowrap uppercase transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset lg:px-2 lg:text-[14px] xl:text-[16px]"
                >
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}

          <li
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[6px]"
          >
            <span
              ref={indicatorRef}
              data-nav-indicator="true"
              aria-hidden="true"
              className="bg-accent-gold block h-full w-full origin-left opacity-0 will-change-[transform,opacity]"
            />
          </li>
        </ul>
      </div>

      <BrandsMegaMenu
        id={BRANDS_MEGA_MENU_ID}
        isOpen={brandsMenuOpen}
        onPointerEnter={handleMegaMenuPointerEnter}
        onPointerLeave={handleMegaMenuPointerLeave}
        onLinkClick={handleCloseBrandsMenu}
        featuredBrands={brandsMenu?.featured ?? []}
        brandOfTheMonth={brandsMenu?.brandOfTheMonth ?? null}
      />

      <MobileNavDrawer
        id={MOBILE_NAV_DRAWER_ID}
        isOpen={mobileMenuOpen}
        items={items}
        activeId={resolvedActiveId}
        onClose={handleCloseMobileMenu}
        defaultBrandsExpanded={defaultMobileBrandsOpen}
        featuredBrands={brandsMenu?.featured ?? []}
        brandOfTheMonth={brandsMenu?.brandOfTheMonth ?? null}
      />
    </nav>
  );
}
