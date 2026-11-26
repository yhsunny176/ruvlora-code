'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP);

export const BRANDS_MEGA_MENU_ID = 'storefront-brands-mega-menu';

export interface BrandDirectoryLink {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly href: string;
}

export interface BrandOfTheMonthConfig {
  readonly name: string;
  readonly slug: string;
  readonly href: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly ctaLabel: string;
}

export const BRANDS_AZ_LIST: readonly BrandDirectoryLink[] = [
  { id: 'afnan', name: 'Afnan', slug: 'afnan', href: '/shop?brand=afnan' },
  {
    id: 'ahmed-al-maghribi',
    name: 'Ahmed Al Maghribi',
    slug: 'ahmed-al-maghribi',
    href: '/shop?brand=ahmed-al-maghribi',
  },
  {
    id: 'al-haramain',
    name: 'Al Haramain',
    slug: 'al-haramain',
    href: '/shop?brand=al-haramain',
  },
  { id: 'armaf', name: 'Armaf', slug: 'armaf', href: '/shop?brand=armaf' },
  {
    id: 'french-avenue',
    name: 'French Avenue',
    slug: 'french-avenue',
    href: '/shop?brand=french-avenue',
  },
  { id: 'khadlaj', name: 'Khadlaj', slug: 'khadlaj', href: '/shop?brand=khadlaj' },
  { id: 'lattafa', name: 'Lattafa', slug: 'lattafa', href: '/shop?brand=lattafa' },
  { id: 'rasasi', name: 'Rasasi', slug: 'rasasi', href: '/shop?brand=rasasi' },
  { id: 'rayhaan', name: 'Rayhaan', slug: 'rayhaan', href: '/shop?brand=rayhaan' },
] as const;

export const FEATURED_BRANDS_LIST: readonly BrandDirectoryLink[] = [
  { id: 'armaf', name: 'Armaf', slug: 'armaf', href: '/shop?brand=armaf' },
  {
    id: 'french-avenue',
    name: 'French Avenue',
    slug: 'french-avenue',
    href: '/shop?brand=french-avenue',
  },
  { id: 'lattafa', name: 'Lattafa', slug: 'lattafa', href: '/shop?brand=lattafa' },
  { id: 'rasasi', name: 'Rasasi', slug: 'rasasi', href: '/shop?brand=rasasi' },
  { id: 'rayhaan', name: 'Rayhaan', slug: 'rayhaan', href: '/shop?brand=rayhaan' },
] as const;

export const BRAND_OF_THE_MONTH: BrandOfTheMonthConfig = {
  name: 'French Avenue',
  slug: 'french-avenue',
  href: '/shop?brand=french-avenue',
  imageSrc: '/products/product-luquid-brun-french-avenue.webp',
  imageAlt: 'French Avenue — Brand of the Month',
  ctaLabel: 'Explore Now',
};

export interface BrandsMegaMenuProps {
  id?: string;
  isOpen: boolean;
  brandsAZ?: readonly BrandDirectoryLink[];
  featuredBrands?: readonly BrandDirectoryLink[];
  brandOfTheMonth?: BrandOfTheMonthConfig;
  onPointerEnter?: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerLeave?: (event: React.PointerEvent<HTMLDivElement>) => void;
  onLinkClick?: () => void;
  className?: string;
}

/**
 * Full-width Desktop Expanded Brands Mega-Menu (Section 7, matching `ruvlora-design/expanded-navbar.jpg`).
 * Anchors flush below `MenuNavBar` on `md+` viewports, displaying `Brands A-Z`, `Featured`,
 * and `Brand of the Month` spotlight with restrained GSAP reveal transitions.
 */
export function BrandsMegaMenu({
  id = BRANDS_MEGA_MENU_ID,
  isOpen,
  brandsAZ = BRANDS_AZ_LIST,
  featuredBrands = FEATURED_BRANDS_LIST,
  brandOfTheMonth = BRAND_OF_THE_MONTH,
  onPointerEnter,
  onPointerLeave,
  onLinkClick,
  className,
}: BrandsMegaMenuProps): React.JSX.Element | null {
  const panelRef = React.useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!isOpen || !panelRef.current) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
        gsap.from(panelRef.current, {
          opacity: 0,
          y: -8,
          duration: 0.26,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
        });

        gsap.from('[data-brands-mega-col="true"]', {
          opacity: 0,
          y: 8,
          duration: 0.32,
          stagger: 0.05,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
        });
      });

      return () => mm.revert();
    },
    { dependencies: [isOpen], scope: panelRef },
  );

  if (!isOpen) {
    return null;
  }

  const handleLinkClick = (): void => {
    onLinkClick?.();
  };

  return (
    <div
      id={id}
      ref={panelRef}
      role="region"
      aria-label="Brands directory"
      data-brands-mega-menu="true"
      data-lenis-prevent
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      className={cn(
        'absolute inset-x-0 top-full z-40 hidden border-b border-[var(--color-border-hairline)] bg-[var(--color-surface-background)] shadow-[0_16px_32px_rgba(38,21,14,0.06)] md:block',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-8 py-10 lg:px-12 lg:py-12 xl:px-20 xl:py-[48px]">
        <div className="grid grid-cols-3 gap-10 lg:gap-14 xl:gap-20">
          {/* Column 1: Brands A-Z */}
          <div data-brands-mega-col="true">
            <p
              id="brands-az-heading"
              className="mb-5 text-[15px] leading-snug font-semibold text-[var(--color-ink-primary)] lg:text-[16px]"
            >
              Brands A-Z
            </p>
            <ul aria-labelledby="brands-az-heading" className="grid grid-cols-2 gap-x-6 gap-y-3.5">
              {brandsAZ.map((brand) => (
                <li key={brand.id}>
                  <Link
                    href={brand.href}
                    onClick={handleLinkClick}
                    className="inline-block text-[15px] leading-snug font-normal text-[var(--color-ink-primary)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] focus-visible:rounded-[2px] focus-visible:text-[var(--color-ink-brand)] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none motion-reduce:transition-none lg:text-[16px]"
                  >
                    {brand.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/shop?view=brands"
                  onClick={handleLinkClick}
                  className="inline-block text-[15px] leading-snug font-medium text-[var(--color-ink-primary)] underline decoration-[var(--color-ink-primary)]/50 underline-offset-4 transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] hover:decoration-[var(--color-accent-gold)] focus-visible:rounded-[2px] focus-visible:text-[var(--color-ink-brand)] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none motion-reduce:transition-none lg:text-[16px]"
                >
                  View All Brands
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Featured */}
          <div data-brands-mega-col="true">
            <p
              id="brands-featured-heading"
              className="mb-5 text-[15px] leading-snug font-semibold text-[var(--color-ink-primary)] lg:text-[16px]"
            >
              Featured
            </p>
            <ul aria-labelledby="brands-featured-heading" className="flex flex-col gap-3.5">
              {featuredBrands.map((brand) => (
                <li key={brand.id}>
                  <Link
                    href={brand.href}
                    onClick={handleLinkClick}
                    className="inline-block text-[15px] leading-snug font-normal text-[var(--color-ink-primary)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] focus-visible:rounded-[2px] focus-visible:text-[var(--color-ink-brand)] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none motion-reduce:transition-none lg:text-[16px]"
                  >
                    {brand.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Brand of the Month */}
          <div data-brands-mega-col="true">
            <p
              id="brands-spotlight-heading"
              className="mb-5 text-[15px] leading-snug font-semibold text-[var(--color-ink-primary)] lg:text-[16px]"
            >
              Brand of the Month
            </p>
            <p className="mb-4 text-[15px] leading-snug font-normal text-[var(--color-ink-primary)] lg:text-[16px]">
              {brandOfTheMonth.name}
            </p>
            <Link
              href={brandOfTheMonth.href}
              onClick={handleLinkClick}
              className="group block w-full max-w-[268px] overflow-hidden rounded-[2px] bg-[#F0F0F4] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none"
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
              onClick={handleLinkClick}
              className="mt-4 inline-block text-[14px] leading-snug font-normal text-[var(--color-ink-primary)] underline decoration-[var(--color-ink-primary)]/60 underline-offset-4 transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-ink-brand)] hover:decoration-[var(--color-accent-gold)] focus-visible:rounded-[2px] focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:outline-none motion-reduce:transition-none lg:text-[15px]"
            >
              {brandOfTheMonth.ctaLabel}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
