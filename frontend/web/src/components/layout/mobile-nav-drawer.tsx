'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import {
  BRAND_OF_THE_MONTH,
  FEATURED_BRANDS_LIST,
  type BrandDirectoryLink,
  type BrandOfTheMonthConfig,
} from '@/components/layout/brands-mega-menu';
import type { MenuNavItem } from '@/components/layout/menu-nav-bar';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP);

export const MOBILE_BRANDS_SUBMENU_ID = 'storefront-mobile-brands-submenu';

export interface MobileNavDrawerProps {
  id: string;
  isOpen: boolean;
  items: readonly MenuNavItem[];
  activeId: string | null;
  onClose: () => void;
  defaultBrandsExpanded?: boolean;
  brandsAZHref?: string;
  featuredBrands?: readonly BrandDirectoryLink[];
  brandOfTheMonth?: BrandOfTheMonthConfig;
}

function CloseIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      className={className}
    >
      <path d="M4.5 4.5L15.5 15.5" />
      <path d="M15.5 4.5L4.5 15.5" />
    </svg>
  );
}

function ChevronRightIcon({
  className,
  ...props
}: React.SVGProps<SVGSVGElement>): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M6 3.5L10.5 8L6 12.5" />
    </svg>
  );
}

/**
 * Accessible mobile slide-over navigation drawer for `MenuNavBar` (`< md` viewports).
 * Includes WAI-ARIA dialog semantics, Escape/Tab focus trapping, body scroll lock,
 * `data-lenis-prevent`, expandable `Brands` submenu accordion, and restrained GSAP slide-in entrance.
 */
export function MobileNavDrawer({
  id,
  isOpen,
  items,
  activeId,
  onClose,
  defaultBrandsExpanded = false,
  brandsAZHref = '/shop?view=brands',
  featuredBrands = FEATURED_BRANDS_LIST,
  brandOfTheMonth = BRAND_OF_THE_MONTH,
}: MobileNavDrawerProps): React.JSX.Element | null {
  const overlayRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const [brandsExpanded, setBrandsExpanded] = React.useState(defaultBrandsExpanded);

  React.useEffect(() => {
    if (!isOpen) {
      setBrandsExpanded(defaultBrandsExpanded);
    }
  }, [isOpen, defaultBrandsExpanded]);

  useGSAP(
    () => {
      if (!isOpen) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-mobile-nav-backdrop="true"]', {
          opacity: 0,
          duration: 0.24,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'opacity',
        });
        gsap.from('[data-mobile-nav-panel="true"]', {
          xPercent: -100,
          duration: 0.34,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform',
        });
        gsap.from('[data-mobile-nav-item="true"]', {
          y: 10,
          opacity: 0,
          duration: 0.28,
          stagger: 0.035,
          delay: 0.08,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
        });
      });

      return () => mm.revert();
    },
    { scope: overlayRef, dependencies: [isOpen], revertOnUpdate: true },
  );

  React.useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !panelRef.current) {
        return;
      }

      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) {
        return;
      }

      const firstEl = focusables[0];
      const lastEl = focusables[focusables.length - 1];
      if (!firstEl || !lastEl) {
        return;
      }

      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div ref={overlayRef} className="fixed inset-0 z-50 md:hidden">
      <div
        aria-hidden="true"
        data-mobile-nav-backdrop="true"
        onClick={onClose}
        className="absolute inset-0 bg-[#26150E]/35"
      />

      <div
        ref={panelRef}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-nav-drawer-title"
        data-lenis-prevent
        data-mobile-nav-panel="true"
        className="relative flex h-full w-[84vw] max-w-[320px] flex-col overflow-y-auto border-r border-[var(--color-border-hairline)] bg-[var(--color-surface-background)] text-[var(--color-ink-primary)]"
      >
        <div className="flex h-[64px] shrink-0 items-center justify-between border-b border-[var(--color-border-hairline)] px-4 sm:px-6">
          <span
            id="mobile-nav-drawer-title"
            className="text-[13px] font-medium tracking-[0.08em] text-[var(--color-ink-brand)] uppercase"
          >
            Menu
          </span>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[4px] text-[var(--color-ink-primary)] transition-colors duration-150 hover:bg-[var(--color-surface-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <ul className="flex flex-1 flex-col divide-y divide-[var(--color-border-hairline)] px-4 py-2 sm:px-6">
          {items.map((item) => {
            const isActive = item.id === activeId;
            const hasSubmenu = item.id === 'brands';

            if (hasSubmenu) {
              return (
                <li key={item.id} data-mobile-nav-item="true">
                  <button
                    type="button"
                    onClick={() => setBrandsExpanded((prev) => !prev)}
                    aria-expanded={brandsExpanded}
                    aria-controls={MOBILE_BRANDS_SUBMENU_ID}
                    className={cn(
                      'flex min-h-[52px] w-full cursor-pointer items-center justify-between py-3 text-left text-[14px] leading-none tracking-[0.04em] uppercase transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-ink-brand)] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none focus-visible:ring-inset motion-reduce:transition-none',
                      isActive || brandsExpanded
                        ? 'font-medium text-[var(--color-ink-brand)]'
                        : 'font-normal text-[var(--color-ink-primary)]',
                    )}
                  >
                    <span>{item.label}</span>
                    <ChevronRightIcon
                      data-mobile-nav-chevron="true"
                      className={cn(
                        'h-4 w-4 shrink-0 text-[var(--color-ink-muted)] transition-transform duration-[250ms] ease-[var(--ease-editorial)] motion-reduce:transition-none',
                        brandsExpanded && 'rotate-90 text-[var(--color-ink-brand)]',
                      )}
                    />
                  </button>

                  {brandsExpanded ? (
                    <div
                      id={MOBILE_BRANDS_SUBMENU_ID}
                      role="region"
                      aria-label="Brands submenu"
                      data-mobile-brands-submenu="true"
                      className="flex flex-col gap-6 pt-1 pb-5 pl-2"
                    >
                      <div>
                        <Link
                          href={brandsAZHref}
                          onClick={onClose}
                          className="flex min-h-[44px] items-center text-[14px] leading-snug font-bold text-[var(--color-ink-primary)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] focus-visible:rounded-[2px] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none motion-reduce:transition-none"
                        >
                          Brands A-Z
                        </Link>
                      </div>

                      <div>
                        <p className="mb-1.5 text-[14px] leading-snug font-bold text-[var(--color-ink-primary)]">
                          Featured
                        </p>
                        <ul className="flex flex-col">
                          {featuredBrands.map((brand) => (
                            <li key={brand.id}>
                              <Link
                                href={brand.href}
                                onClick={onClose}
                                className="flex min-h-[44px] items-center text-[14px] leading-snug font-normal text-[var(--color-ink-primary)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] focus-visible:rounded-[2px] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none motion-reduce:transition-none"
                              >
                                {brand.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <p className="mb-2 text-[14px] leading-snug font-bold text-[var(--color-ink-primary)]">
                          Brand of the Month
                        </p>
                        <p className="mb-2.5 text-[14px] leading-snug font-normal text-[var(--color-ink-primary)]">
                          {brandOfTheMonth.name}
                        </p>
                        <Link
                          href={brandOfTheMonth.href}
                          onClick={onClose}
                          className="group block w-full max-w-[240px] overflow-hidden rounded-[2px] bg-[#F0F0F4] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none"
                        >
                          <div className="aspect-[16/10] w-full overflow-hidden">
                            <img
                              src={brandOfTheMonth.imageSrc}
                              alt={brandOfTheMonth.imageAlt}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 ease-[var(--ease-editorial)] group-hover:scale-[1.03] motion-reduce:transition-none"
                            />
                          </div>
                        </Link>
                        <Link
                          href={brandOfTheMonth.href}
                          onClick={onClose}
                          className="mt-2 inline-flex min-h-[44px] items-center text-[14px] leading-snug font-normal text-[var(--color-ink-primary)] underline decoration-[var(--color-ink-primary)]/60 underline-offset-4 transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-ink-brand)] hover:decoration-[var(--color-accent-gold)] focus-visible:rounded-[2px] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none motion-reduce:transition-none"
                        >
                          {brandOfTheMonth.ctaLabel}
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            }

            return (
              <li key={item.id} data-mobile-nav-item="true">
                <Link
                  href={item.href}
                  onClick={onClose}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[52px] w-full items-center py-3 text-[14px] leading-none tracking-[0.04em] uppercase transition-colors duration-150 hover:text-[var(--color-ink-brand)] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none focus-visible:ring-inset',
                    isActive
                      ? 'font-medium text-[var(--color-ink-brand)]'
                      : 'font-normal text-[var(--color-ink-primary)]',
                  )}
                >
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
