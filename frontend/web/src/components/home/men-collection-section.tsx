'use client';

import * as React from 'react';
import { toast } from 'sonner';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ProductCard, type StorefrontProduct } from '@/components/product/product-card';
import { cn } from '@/lib/utils';
import { buildCardCartItemInput, useCartStore } from '@/stores/cart-store';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type MenScentFamily = 'all' | 'oud-wood' | 'warm-spiced' | 'fresh-citrus';

export interface MenScentFamilyTab {
  readonly id: MenScentFamily;
  readonly label: string;
}

export const MEN_SCENT_FAMILY_TABS: readonly MenScentFamilyTab[] = [
  { id: 'all', label: 'All' },
  { id: 'oud-wood', label: 'Oud & Wood' },
  { id: 'warm-spiced', label: 'Warm & Spiced' },
  { id: 'fresh-citrus', label: 'Fresh & Citrus' },
] as const;

export interface MenCollectionProduct extends StorefrontProduct {
  /** Omitted when the product's scent family has no tab; it then shows under "All" only. */
  readonly family?: Exclude<MenScentFamily, 'all'>;
  readonly noteSummary?: string;
}

export const MEN_COLLECTION_PRODUCTS: readonly MenCollectionProduct[] = [
  {
    id: 'men-french-avenue-liquid-brun',
    name: 'French Avenue Liquid Brun',
    slug: 'french-avenue-liquid-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3200,
    priceBdt: 2750,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun eau de parfum bottle on studio pedestal',
    family: 'warm-spiced',
    noteSummary: 'Cinnamon · Bourbon Vanilla · Guaiac Wood',
  },
  {
    id: 'men-rayhaan-lion',
    name: 'Rayhaan Lion',
    slug: 'rayhaan-lion',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3600,
    priceBdt: 3150,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Lion black and gold medallion perfume bottle',
    family: 'fresh-citrus',
    noteSummary: 'Bergamot · Lavender · Cedarwood',
  },
  {
    id: 'men-french-avenue-liquid-brun-elixir',
    name: 'French Avenue Liquid Brun Elixir',
    slug: 'french-avenue-liquid-brun-elixir',
    brand: 'French Avenue',
    compareAtPriceBdt: 3450,
    priceBdt: 2950,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun Elixir warm spiced perfume bottle',
    family: 'warm-spiced',
    noteSummary: 'Saffron · Madagascar Vanilla · Smoked Amber',
  },
  {
    id: 'men-rayhaan-lion-intense',
    name: 'Rayhaan Lion Intense',
    slug: 'rayhaan-lion-intense',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3800,
    priceBdt: 3290,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Lion Intense perfume bottle with gold crest',
    family: 'oud-wood',
    noteSummary: 'Black Pepper · Smoked Leather · Dark Oud',
  },
  {
    id: 'men-french-avenue-amber-brun',
    name: 'French Avenue Amber Brun',
    slug: 'french-avenue-amber-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3300,
    priceBdt: 2850,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Amber Brun warm spiced fragrance bottle',
    family: 'warm-spiced',
    noteSummary: 'Blood Orange · Labdanum · Sandalwood',
  },
  {
    id: 'men-rayhaan-nocturne-oud',
    name: 'Rayhaan Nocturne Oud',
    slug: 'rayhaan-nocturne-oud',
    brand: 'Rayhaan',
    compareAtPriceBdt: 4100,
    priceBdt: 3590,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Nocturne Oud extrait de parfum bottle',
    family: 'oud-wood',
    noteSummary: 'Pink Pepper · Cambodian Oud · Vetiver',
  },
  {
    id: 'men-french-avenue-bourbon-leather',
    name: 'French Avenue Bourbon Leather',
    slug: 'french-avenue-bourbon-leather',
    brand: 'French Avenue',
    compareAtPriceBdt: 3850,
    priceBdt: 3350,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Bourbon Leather bottle on pedestal',
    family: 'oud-wood',
    noteSummary: 'Cognac · Suede Leather · Oakmoss',
  },
  {
    id: 'men-rayhaan-imperium-bergamot',
    name: 'Rayhaan Imperium Bergamot',
    slug: 'rayhaan-imperium-bergamot',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3100,
    priceBdt: 2650,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Imperium Bergamot fresh aromatic perfume bottle',
    family: 'fresh-citrus',
    noteSummary: 'Calabrian Bergamot · Sage · Ambroxan',
  },
] as const;

export interface MenCollectionSectionProps {
  title?: string;
  products?: readonly MenCollectionProduct[];
  ctaLabel?: string;
  ctaHref?: string;
  onAddToCart?: (product: MenCollectionProduct) => void;
  onToggleFavorite?: (product: MenCollectionProduct) => void;
  className?: string;
}

/**
 * Storefront Men Collection Section (Section 11 — Architectural Hairline-Ruled
 * 8-Card Boutique Gallery, Responsive 320px–1440px). Displays all 8 men's
 * fragrances in a 1-col / 2-col / 4-col hairline-ruled showcase with
 * scent-family filtering.
 */
export function MenCollectionSection({
  title = "The Gentleman's Collection",
  products = MEN_COLLECTION_PRODUCTS,
  ctaLabel = "Explore All Men's",
  ctaHref = '/shop?gender=male',
  onAddToCart,
  onToggleFavorite,
  className,
}: MenCollectionSectionProps): React.JSX.Element {
  const [activeFamily, setActiveFamily] = React.useState<MenScentFamily>('all');
  const [favoriteIds, setFavoriteIds] = React.useState<Set<string>>(() => new Set());
  const [addedProductId, setAddedProductId] = React.useState<string | null>(null);
  const [actionStatusMessage, setActionStatusMessage] = React.useState('');

  const sectionRef = React.useRef<HTMLElement>(null);
  const addedTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const filteredProducts = React.useMemo(
    () =>
      activeFamily === 'all'
        ? products
        : products.filter((product) => product.family === activeFamily),
    [products, activeFamily],
  );

  // Tabs with no products are hidden so a small live catalog never shows an empty grid.
  const visibleTabs = React.useMemo(
    () =>
      MEN_SCENT_FAMILY_TABS.filter(
        (tab) => tab.id === 'all' || products.some((product) => product.family === tab.id),
      ),
    [products],
  );

  const resolveMenProduct = React.useCallback(
    (product: StorefrontProduct): MenCollectionProduct | undefined =>
      products.find((item) => item.id === product.id),
    [products],
  );

  const handleToggleFavorite = React.useCallback(
    (product: StorefrontProduct) => {
      const wasFavorite = favoriteIds.has(product.id);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasFavorite) {
          next.delete(product.id);
        } else {
          next.add(product.id);
        }
        return next;
      });
      toast.success(
        wasFavorite
          ? `Removed ${product.name} from favourites`
          : `Added ${product.name} to favourites`,
      );
      const menProduct = resolveMenProduct(product);
      if (menProduct) {
        onToggleFavorite?.(menProduct);
      }
    },
    [favoriteIds, onToggleFavorite, resolveMenProduct],
  );

  const handleAddToCart = React.useCallback(
    (product: StorefrontProduct) => {
      useCartStore.getState().addItem(buildCardCartItemInput(product));
      setAddedProductId(product.id);
      toast.success(`Added ${product.name} to cart`);
      if (typeof window !== 'undefined') {
        if (addedTimerRef.current !== null) {
          window.clearTimeout(addedTimerRef.current);
        }
        addedTimerRef.current = window.setTimeout(() => {
          setAddedProductId((current) => (current === product.id ? null : current));
          addedTimerRef.current = null;
        }, 1600);
      }
      const menProduct = resolveMenProduct(product);
      if (menProduct) {
        onAddToCart?.(menProduct);
      }
    },
    [onAddToCart, resolveMenProduct],
  );

  const { contextSafe } = useGSAP(
    () => {
      if (products.length === 0 || !sectionRef.current) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-men-collection-header="true"]', {
          y: 16,
          opacity: 0,
          duration: 0.6,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            once: true,
          },
        });

        gsap.from('[data-men-header-line="true"]', {
          scaleX: 0,
          duration: 0.6,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            once: true,
          },
        });

        const cards = gsap.utils.toArray<HTMLElement>(
          '[data-men-collection-card="true"]',
          sectionRef.current,
        );
        if (cards.length > 0) {
          gsap.set(cards, { y: 18, opacity: 0 });
          ScrollTrigger.batch(cards, {
            batchMax: 4,
            start: 'top 86%',
            once: true,
            onEnter: (batch) => {
              gsap.to(batch, {
                y: 0,
                opacity: 1,
                duration: 0.55,
                stagger: 0.055,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
                overwrite: true,
              });
            },
          });
        }

        const ctaEl = sectionRef.current?.querySelector<HTMLElement>(
          '[data-men-collection-cta="true"]',
        );
        if (ctaEl) {
          gsap.from(ctaEl, {
            y: 12,
            opacity: 0,
            duration: 0.5,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: ctaEl,
              start: 'top 92%',
              once: true,
            },
          });
        }
      });

      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  const animateFamilyChange = contextSafe(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !sectionRef.current
    ) {
      return;
    }

    const cards = gsap.utils.toArray<HTMLElement>(
      '[data-men-collection-card="true"]',
      sectionRef.current,
    );
    if (cards.length > 0) {
      gsap.fromTo(
        cards,
        { y: 10, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.32,
          stagger: 0.04,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          overwrite: true,
        },
      );
    }
    ScrollTrigger.refresh();
  });

  const handleSelectFamily = (tab: MenScentFamilyTab): void => {
    setActiveFamily(tab.id);
    setActionStatusMessage(`Showing ${tab.label} men's fragrances`);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => animateFamilyChange());
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label={title}
      data-men-collection-section="true"
      className={cn(
        'border-hairline bg-surface w-full overflow-x-clip border-y py-14 sm:py-16 md:py-20 xl:py-[96px]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        {/* Centered Editorial Header */}
        <div data-men-collection-header="true" className="flex flex-col items-center text-center">
          <div className="flex items-center justify-center gap-3 sm:gap-4 md:gap-6">
            <span
              aria-hidden="true"
              data-men-header-line="true"
              className="bg-accent-gold block h-px w-6 shrink-0 origin-right sm:w-8 md:w-[40px]"
            />
            <h2 className="text-brand font-serif text-[26px] leading-[1.15] font-normal tracking-[-0.015em] min-[375px]:text-[30px] sm:text-[36px] md:text-[42px] lg:text-[44px] xl:text-[48px] xl:leading-[1.1]">
              {title}
            </h2>
            <span
              aria-hidden="true"
              data-men-header-line="true"
              className="bg-accent-gold block h-px w-6 shrink-0 origin-left sm:w-8 md:w-[40px]"
            />
          </div>
        </div>

        {/* Centered Architectural Scent-Family Filter Bar (hidden when it could not narrow anything) */}
        {visibleTabs.length > 2 ? (
          <div
            role="tablist"
            aria-label="Filter men's collection by scent family"
            data-men-family-tabs="true"
            className="border-hairline mt-6 mb-8 flex w-full max-w-full scrollbar-none items-center justify-start gap-5 overflow-x-auto border-b sm:mt-8 sm:mb-10 sm:justify-center sm:gap-8"
          >
            {visibleTabs.map((tab) => {
              const isSelected = activeFamily === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectFamily(tab)}
                  className={cn(
                    'ease-editorial focus-visible:outline-focus -mb-px inline-flex min-h-[44px] shrink-0 cursor-pointer items-center border-b-2 px-1.5 pb-2.5 font-sans text-[13px] leading-none tracking-[0.02em] whitespace-nowrap transition-[color,border-color] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-4 motion-reduce:transition-none sm:px-1 sm:text-[14px]',
                    isSelected
                      ? 'border-accent-gold text-brand font-medium'
                      : 'text-secondary hover:text-brand border-transparent font-normal',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Hairline-Ruled 8-Card Boutique Gallery Grid */}
        <div
          data-men-gallery-grid="true"
          className="border-hairline grid grid-cols-1 border-t border-l sm:grid-cols-2 lg:grid-cols-4"
        >
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              data-men-collection-card="true"
              className="group/cell border-hairline bg-surface ease-editorial hover:bg-surface-subtle relative min-w-0 border-r border-b p-3 transition-colors duration-300 motion-reduce:transition-none sm:p-4 lg:p-5 xl:p-6"
            >
              <span
                aria-hidden="true"
                className="bg-accent-gold ease-editorial pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 transition-transform duration-300 group-focus-within/cell:scale-x-100 group-hover/cell:scale-x-100 motion-reduce:transition-none"
              />
              <ProductCard
                product={product}
                mobileLayout="horizontal"
                noteSummary={product.noteSummary}
                isFavorite={favoriteIds.has(product.id)}
                isAdded={addedProductId === product.id}
                onToggleFavorite={handleToggleFavorite}
                onAddToCart={handleAddToCart}
              />
            </div>
          ))}
        </div>

        {/* Bottom-Centered Outline-to-Solid CTA */}
        {ctaLabel && ctaHref ? (
          <div
            data-men-collection-cta="true"
            className="mt-8 flex justify-center sm:mt-10 md:mt-12"
          >
            <Link
              href={ctaHref}
              data-men-collection-cta-link="true"
              className="border-brand text-brand ease-editorial hover:bg-brand focus-visible:outline-focus inline-flex min-h-[48px] w-full max-w-[320px] items-center justify-center rounded-[4px] border-[1.5px] bg-transparent px-8 py-3 font-sans text-[15px] leading-none font-normal tracking-[0.02em] transition-[color,background-color,border-color,transform] duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 active:scale-[0.98] active:bg-[#1A0E09] motion-reduce:transition-none sm:w-auto sm:max-w-none"
            >
              {ctaLabel}
            </Link>
          </div>
        ) : null}
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {actionStatusMessage}
      </p>
    </section>
  );
}
