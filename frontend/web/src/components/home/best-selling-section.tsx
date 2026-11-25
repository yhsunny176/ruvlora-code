'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ChevronLeft, ChevronRight } from '@deemlol/next-icons';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export interface BestSellingProduct {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly brand: string;
  readonly priceBdt: number;
  readonly compareAtPriceBdt?: number;
  readonly imageSrc: string;
  readonly imageAlt: string;
}

export const BEST_SELLING_PRODUCTS: readonly BestSellingProduct[] = [
  {
    id: 'french-avenue-liquid-brun',
    name: 'French Avenue Liquid Brun',
    slug: 'french-avenue-liquid-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3200,
    priceBdt: 2750,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun eau de parfum bottle on studio pedestal',
  },
  {
    id: 'rayhaan-lion',
    name: 'Rayhaan Lion',
    slug: 'rayhaan-lion',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3600,
    priceBdt: 3150,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Lion black and gold medallion perfume bottle',
  },
  {
    id: 'french-avenue-liquid-brun-reserve',
    name: 'French Avenue Liquid Brun Elixir',
    slug: 'french-avenue-liquid-brun-elixir',
    brand: 'French Avenue',
    compareAtPriceBdt: 3450,
    priceBdt: 2950,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun Elixir fragrance bottle',
  },
  {
    id: 'rayhaan-lion-intense',
    name: 'Rayhaan Lion Intense',
    slug: 'rayhaan-lion-intense',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3800,
    priceBdt: 3290,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Lion Intense perfume bottle with gold crest',
  },
  {
    id: 'french-avenue-amber-oud',
    name: 'French Avenue Amber Brun',
    slug: 'french-avenue-amber-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3300,
    priceBdt: 2850,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Amber Brun warm spiced fragrance bottle',
  },
  {
    id: 'rayhaan-crimson-crest',
    name: 'Rayhaan Imperium Lion',
    slug: 'rayhaan-imperium-lion',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3750,
    priceBdt: 3250,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Imperium Lion luxury perfume bottle',
  },
  {
    id: 'french-avenue-spiced-vanilla',
    name: 'French Avenue Bourbon Brun',
    slug: 'french-avenue-bourbon-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3250,
    priceBdt: 2790,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Bourbon Brun bottle in warm amber finish',
  },
  {
    id: 'rayhaan-nocturne-gold',
    name: 'Rayhaan Nocturne Gold',
    slug: 'rayhaan-nocturne-gold',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3900,
    priceBdt: 3390,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Nocturne Gold eau de parfum bottle',
  },
] as const;

export const CONCAVE_CAROUSEL_CONFIG = {
  perspectivePx: 1400,
  radiusPx: 1220,
  stepAngleDeg: 16.5,
  cardWidthPx: 296,
  maxVisibleOffset: 2.85,
  autoplayIntervalMs: 5500,
} as const;

export type ConcaveCarouselConfig = typeof CONCAVE_CAROUSEL_CONFIG;

export interface ConcaveCardTransform {
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
  readonly scale: number;
  readonly opacity: number;
  readonly zIndex: number;
  readonly isVisible: boolean;
}

const DRAG_PIXELS_PER_CARD = 260;
const DRAG_LOCK_THRESHOLD_PX = 8;
const DRAG_CLICK_SUPPRESS_PX = 6;
const MAX_CONCAVE_Z_PX = 380;

/**
 * Wraps any slide index into `[0, total - 1]`. Returns `0` when `total <= 0`.
 */
export function normalizeCarouselIndex(index: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return ((index % total) + total) % total;
}

/**
 * Computes the shortest signed cyclic offset in `[-count / 2, count / 2)`
 * from `virtualPosition` to `index`.
 */
export function wrapSignedOffset(index: number, virtualPosition: number, count: number): number {
  if (count <= 0) {
    return 0;
  }

  const raw = (((index - virtualPosition) % count) + count) % count;
  const wrapped = raw >= count / 2 ? raw - count : raw;
  return wrapped === 0 ? 0 : wrapped;
}

/**
 * Computes 3D concave gallery-wall coordinates for a card at `signedOffset`.
 * Cards curve forward around the viewer and angle inward toward the center.
 */
export function computeConcaveCardTransform(
  signedOffset: number,
  config: ConcaveCarouselConfig = CONCAVE_CAROUSEL_CONFIG,
): ConcaveCardTransform {
  const angleDeg = signedOffset * config.stepAngleDeg;
  const angleRad = (angleDeg * Math.PI) / 180;
  const absOffset = Math.abs(signedOffset);

  const x = config.radiusPx * Math.sin(angleRad);
  const z = Math.min(config.radiusPx * (1 - Math.cos(angleRad)), MAX_CONCAVE_Z_PX);
  const rotationY = angleDeg === 0 ? 0 : -angleDeg;
  const scale = 1 - Math.min(absOffset * 0.03, 0.12);

  const fadeStart = 1.85;
  const fadeRange = Math.max(config.maxVisibleOffset - fadeStart, 0.001);
  let opacity = 1;
  if (absOffset >= config.maxVisibleOffset) {
    opacity = 0;
  } else if (absOffset > fadeStart) {
    opacity = Math.max(0, Math.min(1, 1 - (absOffset - fadeStart) / fadeRange));
  }

  const zIndex = Math.round(50 - absOffset * 10);
  const isVisible = absOffset <= config.maxVisibleOffset;

  return {
    x: x === 0 ? 0 : x,
    z: z === 0 ? 0 : z,
    rotationY,
    scale,
    opacity,
    zIndex,
    isVisible,
  };
}

interface BestSellingProductCardProps {
  product: BestSellingProduct;
  isFavorite: boolean;
  isAdded: boolean;
  onToggleFavorite: (product: BestSellingProduct) => void;
  onAddToCart: (product: BestSellingProduct) => void;
  onCardClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  tabIndex?: number;
}

function BestSellingProductCard({
  product,
  isFavorite,
  isAdded,
  onToggleFavorite,
  onAddToCart,
  onCardClick,
  tabIndex,
}: BestSellingProductCardProps): React.JSX.Element {
  return (
    <article className="group relative flex w-full flex-col select-none">
      <div className="relative aspect-[302/360] w-full overflow-hidden bg-[#F0F0F4]">
        <Link
          href={`/product/${product.slug}`}
          {...(onCardClick ? { onClick: onCardClick } : {})}
          {...(tabIndex !== undefined ? { tabIndex } : {})}
          draggable={false}
          className="block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-border-focus)]"
        >
          <img
            src={product.imageSrc}
            alt={product.imageAlt}
            width={604}
            height={720}
            draggable={false}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-editorial)] group-hover:scale-[1.03]"
          />
        </Link>

        <button
          type="button"
          data-favorite-btn="true"
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Remove ${product.name} from favourites`
              : `Add ${product.name} to favourites`
          }
          {...(tabIndex !== undefined ? { tabIndex } : {})}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onToggleFavorite(product)}
          className={cn(
            'group/fav absolute top-3 right-3 z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[var(--color-surface-elevated)]/90 backdrop-blur-[2px] transition-[transform,background-color,color,box-shadow] duration-[250ms] ease-[var(--ease-editorial)] hover:scale-110 hover:bg-[var(--color-surface-elevated)] hover:shadow-[0_4px_12px_rgba(38,21,14,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] active:scale-95 motion-reduce:transition-none',
            isFavorite
              ? 'text-[var(--color-accent-gold)]'
              : 'text-[var(--color-ink-primary)] hover:text-[var(--color-ink-brand)]',
          )}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="18"
            viewBox="0 0 22 20"
            fill={isFavorite ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-transform duration-[250ms] ease-[var(--ease-editorial)] group-hover/fav:scale-110 motion-reduce:transition-none"
          >
            <path d="M11 18.25C11 18.25 1.75 12.35 1.75 6.45C1.75 3.65 3.95 1.55 6.65 1.55C8.45 1.55 10.05 2.55 11 4.05C11.95 2.55 13.55 1.55 15.35 1.55C18.05 1.55 20.25 3.65 20.25 6.45C20.25 12.35 11 18.25 11 18.25Z" />
          </svg>
        </button>
      </div>

      <div className="pt-4 pb-1 text-left">
        <Link
          href={`/product/${product.slug}`}
          {...(onCardClick ? { onClick: onCardClick } : {})}
          tabIndex={-1}
          draggable={false}
          className="block focus-visible:outline-none"
        >
          <h3 className="line-clamp-1 font-sans text-[17px] leading-[1.35] font-normal text-[var(--color-ink-primary)] transition-colors duration-150 group-hover:text-[var(--color-ink-brand)]">
            {product.name}
          </h3>
          <p className="mt-2.5 font-sans text-[16px] leading-none font-normal text-[var(--color-ink-primary)] tabular-nums">
            <span>Tk. </span>
            {product.compareAtPriceBdt ? (
              <span className="mr-1.5 text-[var(--color-ink-secondary)] line-through">
                {product.compareAtPriceBdt}
              </span>
            ) : null}
            <span>{product.priceBdt}</span>
          </p>
        </Link>

        <button
          type="button"
          data-add-to-cart-btn="true"
          {...(tabIndex !== undefined ? { tabIndex } : {})}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onAddToCart(product)}
          className="mt-3.5 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-4 py-2.5 font-sans text-[14px] leading-none font-normal tracking-[0.02em] text-white transition-[opacity,transform,background-color,border-color,color] duration-300 ease-[var(--ease-editorial)] hover:bg-[var(--color-accent-gold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] active:scale-[0.98] active:bg-[#B88527] motion-reduce:transition-none lg:pointer-events-none lg:translate-y-3 lg:scale-[0.98] lg:opacity-0 lg:group-focus-within:pointer-events-auto lg:group-focus-within:translate-y-0 lg:group-focus-within:scale-100 lg:group-focus-within:opacity-100 lg:group-hover:pointer-events-auto lg:group-hover:translate-y-0 lg:group-hover:scale-100 lg:group-hover:opacity-100 lg:motion-reduce:translate-y-0 lg:motion-reduce:scale-100"
        >
          {isAdded ? 'Added to Cart' : 'Add to Cart'}
        </button>
      </div>
    </article>
  );
}

interface PointerDragState {
  pointerId: number;
  startX: number;
  startY: number;
  startPosition: number;
  lastX: number;
  lastTime: number;
  velocityPxPerMs: number;
  axis: 'pending' | 'horizontal' | 'cancelled';
}

export interface BestSellingSectionProps {
  products?: readonly BestSellingProduct[];
  autoplayIntervalMs?: number;
  onAddToCart?: (product: BestSellingProduct) => void;
  onToggleFavorite?: (product: BestSellingProduct) => void;
  className?: string;
}

/**
 * Storefront Best Selling Fragrances Section (Section 5, card & header matching
 * `ruvlora-design/best-selling.jpg` showcased in a GSAP 3D concave gallery-wall carousel).
 */
export function BestSellingSection({
  products = BEST_SELLING_PRODUCTS,
  autoplayIntervalMs = CONCAVE_CAROUSEL_CONFIG.autoplayIntervalMs,
  onAddToCart,
  onToggleFavorite,
  className,
}: BestSellingSectionProps): React.JSX.Element {
  const productCount = products.length;
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [favoriteIds, setFavoriteIds] = React.useState<Set<string>>(() => new Set());
  const [addedProductId, setAddedProductId] = React.useState<string | null>(null);
  const [actionStatusMessage, setActionStatusMessage] = React.useState('');
  const [isHovered, setIsHovered] = React.useState(false);
  const [isFocused, setIsFocused] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = React.useState(false);

  const sectionRef = React.useRef<HTMLElement>(null);
  const cardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const carouselStateRef = React.useRef({ position: 0 });
  const activeIndexRef = React.useRef(0);
  const dragStateRef = React.useRef<PointerDragState | null>(null);
  const dragMovedRef = React.useRef(false);
  const addedTimerRef = React.useRef<number | null>(null);
  const stepByRef = React.useRef<(delta: number) => void>(() => {});

  React.useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const handleToggleFavorite = React.useCallback(
    (product: BestSellingProduct) => {
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (next.has(product.id)) {
          next.delete(product.id);
          setActionStatusMessage(`Removed ${product.name} from favourites`);
        } else {
          next.add(product.id);
          setActionStatusMessage(`Added ${product.name} to favourites`);
        }
        return next;
      });
      onToggleFavorite?.(product);
    },
    [onToggleFavorite],
  );

  const handleAddToCart = React.useCallback(
    (product: BestSellingProduct) => {
      setAddedProductId(product.id);
      setActionStatusMessage(`Added ${product.name} to cart`);
      if (typeof window !== 'undefined') {
        if (addedTimerRef.current !== null) {
          window.clearTimeout(addedTimerRef.current);
        }
        addedTimerRef.current = window.setTimeout(() => {
          setAddedProductId((current) => (current === product.id ? null : current));
          addedTimerRef.current = null;
        }, 1600);
      }
      onAddToCart?.(product);
    },
    [onAddToCart],
  );

  const applyCardTransforms = React.useCallback(
    (virtualPosition: number) => {
      if (productCount <= 0) {
        return;
      }

      for (let index = 0; index < productCount; index += 1) {
        const cardEl = cardRefs.current[index];
        if (!cardEl) {
          continue;
        }

        const signedOffset = wrapSignedOffset(index, virtualPosition, productCount);
        const transform = computeConcaveCardTransform(signedOffset);

        gsap.set(cardEl, {
          x: transform.x,
          z: transform.z,
          rotationY: transform.rotationY,
          scale: transform.scale,
          opacity: transform.opacity,
          zIndex: transform.zIndex,
          force3D: true,
        });

        const interactive = transform.isVisible && transform.opacity > 0.15;
        cardEl.style.pointerEvents = interactive ? 'auto' : 'none';
        cardEl.setAttribute('aria-hidden', String(!transform.isVisible));
      }
    },
    [productCount],
  );

  React.useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const syncVisibility = (): void => {
      setIsDocumentHidden(document.visibilityState === 'hidden');
    };

    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, []);

  const { contextSafe } = useGSAP(
    () => {
      if (productCount === 0) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        applyCardTransforms(carouselStateRef.current.position);

        gsap.from('[data-bestseller-header="true"], [data-bestseller-stage="true"]', {
          y: MOTION_CONFIG.revealYOffset,
          opacity: 0,
          duration: MOTION_CONFIG.revealDuration,
          stagger: MOTION_CONFIG.revealStagger,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            once: true,
          },
        });
      });

      return () => mm.revert();
    },
    { dependencies: [productCount, applyCardTransforms], scope: sectionRef },
  );

  const animateToPosition = contextSafe((targetPosition: number, duration = 0.72) => {
    if (productCount <= 0) {
      return;
    }

    const normalizedIndex = normalizeCarouselIndex(Math.round(targetPosition), productCount);
    activeIndexRef.current = normalizedIndex;
    setActiveIndex(normalizedIndex);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      gsap.killTweensOf(carouselStateRef.current);
      carouselStateRef.current.position = normalizedIndex;
      applyCardTransforms(normalizedIndex);
      return;
    }

    gsap.to(carouselStateRef.current, {
      position: targetPosition,
      duration,
      ease: 'power3.out',
      overwrite: true,
      onUpdate: () => {
        applyCardTransforms(carouselStateRef.current.position);
      },
      onComplete: () => {
        const canonical = normalizeCarouselIndex(
          Math.round(carouselStateRef.current.position),
          productCount,
        );
        carouselStateRef.current.position = canonical;
        applyCardTransforms(canonical);
      },
    });
  });

  const goToIndex = React.useCallback(
    (targetIndex: number) => {
      if (productCount <= 0) {
        return;
      }
      const normalized = normalizeCarouselIndex(targetIndex, productCount);
      const currentPos = carouselStateRef.current.position;
      const shortestDelta = wrapSignedOffset(normalized, currentPos, productCount);
      animateToPosition(currentPos + shortestDelta);
    },
    [productCount, animateToPosition],
  );

  const stepBy = React.useCallback(
    (delta: number) => {
      if (productCount <= 0 || delta === 0) {
        return;
      }
      const baseIndex = Math.round(carouselStateRef.current.position);
      animateToPosition(baseIndex + delta);
    },
    [productCount, animateToPosition],
  );

  React.useEffect(() => {
    stepByRef.current = stepBy;
  }, [stepBy]);

  const isPaused = isHovered || isFocused || isDragging;

  React.useEffect(() => {
    if (
      typeof window === 'undefined' ||
      productCount <= 1 ||
      autoplayIntervalMs <= 0 ||
      isPaused ||
      isDocumentHidden
    ) {
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const timerId = window.setTimeout(() => {
      stepByRef.current(1);
    }, autoplayIntervalMs);

    return () => window.clearTimeout(timerId);
  }, [activeIndex, productCount, autoplayIntervalMs, isPaused, isDocumentHidden]);

  const handleStagePointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (productCount <= 1) {
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    if ((event.target as HTMLElement | null)?.closest('button')) {
      return;
    }

    dragMovedRef.current = false;
    gsap.killTweensOf(carouselStateRef.current);
    setIsDragging(true);

    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPosition: carouselStateRef.current.position,
      lastX: event.clientX,
      lastTime: performance.now(),
      velocityPxPerMs: 0,
      axis: 'pending',
    };
  };

  const handleStagePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId || drag.axis === 'cancelled') {
      return;
    }

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;

    if (drag.axis === 'pending') {
      if (Math.abs(deltaY) > 10 && Math.abs(deltaY) >= Math.abs(deltaX)) {
        drag.axis = 'cancelled';
        return;
      }
      if (Math.abs(deltaX) > DRAG_LOCK_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY)) {
        drag.axis = 'horizontal';
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore pointer capture errors in synthetic test environments
        }
      } else {
        return;
      }
    }

    if (Math.abs(deltaX) > DRAG_CLICK_SUPPRESS_PX) {
      dragMovedRef.current = true;
    }

    const now = performance.now();
    const dt = Math.max(now - drag.lastTime, 1);
    drag.velocityPxPerMs = (event.clientX - drag.lastX) / dt;
    drag.lastX = event.clientX;
    drag.lastTime = now;

    const nextPosition = drag.startPosition - deltaX / DRAG_PIXELS_PER_CARD;
    carouselStateRef.current.position = nextPosition;
    applyCardTransforms(nextPosition);
  };

  const finishStagePointerDrag = (event: React.PointerEvent<HTMLDivElement>): void => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    dragStateRef.current = null;
    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore pointer release errors
      }
    }

    if (drag.axis === 'cancelled') {
      return;
    }

    if (drag.axis === 'horizontal') {
      const momentumCards = Math.max(
        -1.5,
        Math.min(1.5, (drag.velocityPxPerMs * 180) / DRAG_PIXELS_PER_CARD),
      );
      const targetPosition = Math.round(carouselStateRef.current.position - momentumCards);
      animateToPosition(targetPosition, 0.65);
    }

    if (dragMovedRef.current && typeof window !== 'undefined') {
      window.setTimeout(() => {
        dragMovedRef.current = false;
      }, 0);
    }
  };

  const handleCardLinkClick = (event: React.MouseEvent<HTMLAnchorElement>): void => {
    if (dragMovedRef.current) {
      event.preventDefault();
    }
  };

  const handleSectionKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
    if (productCount <= 1) {
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepBy(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepBy(1);
    }
  };

  const handlePointerEnter = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType === 'touch') {
      return;
    }
    setIsHovered(true);
  };

  const handlePointerLeave = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType === 'touch') {
      return;
    }
    setIsHovered(false);
  };

  const handleFocusCapture = (): void => {
    setIsFocused(true);
  };

  const handleBlurCapture = (event: React.FocusEvent<HTMLElement>): void => {
    const nextFocused = event.relatedTarget as Node | null;
    if (!nextFocused || !event.currentTarget.contains(nextFocused)) {
      setIsFocused(false);
    }
  };

  const activeProduct = products[activeIndex];
  const formattedCounter = `${String(activeIndex + 1).padStart(2, '0')} / ${String(
    productCount,
  ).padStart(2, '0')}`;

  return (
    <section
      ref={sectionRef}
      aria-label="Best selling fragrances"
      onKeyDown={handleSectionKeyDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      className={cn(
        'w-full overflow-hidden bg-[var(--color-surface-background)] py-16 md:py-20 xl:py-[96px]',
        className,
      )}
    >
      {/* Centered Editorial Section Header */}
      <div
        data-bestseller-header="true"
        className="mx-auto flex w-full max-w-[1440px] items-center justify-center px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20"
      >
        <div className="flex items-center justify-center gap-3 text-center sm:gap-4 md:gap-6">
          <span
            aria-hidden="true"
            className="block h-px w-6 shrink-0 bg-[var(--color-accent-gold)] sm:w-8 md:w-[40px]"
          />
          <h2 className="font-serif text-[26px] leading-[1.15] font-normal tracking-[-0.01em] text-[var(--color-ink-brand)] min-[375px]:text-[30px] sm:text-[34px] md:text-[40px] xl:text-[44px]">
            Best Selling Fragrances
          </h2>
          <span
            aria-hidden="true"
            className="block h-px w-6 shrink-0 bg-[var(--color-accent-gold)] sm:w-8 md:w-[40px]"
          />
        </div>
      </div>

      {/* 3D Concave Gallery-Wall Carousel Stage */}
      <div
        data-bestseller-stage="true"
        aria-roledescription="carousel"
        aria-label="Best selling fragrances gallery"
        className="relative mt-10 w-full motion-reduce:hidden md:mt-12 xl:mt-14"
      >
        {/* Dedicated 3D Viewport so Edge Gradient Masks never overlap the controls row below */}
        <div data-bestseller-viewport="true" className="relative w-full overflow-hidden">
          <div
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={finishStagePointerDrag}
            onPointerCancel={finishStagePointerDrag}
            style={{ perspective: `${CONCAVE_CAROUSEL_CONFIG.perspectivePx}px` }}
            className={cn(
              'relative mx-auto h-[496px] w-full max-w-[1440px] touch-pan-y select-none [transform-style:preserve-3d] sm:h-[516px]',
              isDragging ? 'cursor-grabbing' : 'cursor-grab',
            )}
          >
            <div className="relative h-full w-full [transform-style:preserve-3d]">
              {products.map((product, index) => (
                <div
                  key={product.id}
                  ref={(el) => {
                    cardRefs.current[index] = el;
                  }}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${product.name} (${index + 1} of ${productCount})`}
                  data-concave-card="true"
                  data-card-index={index}
                  style={{ width: `${CONCAVE_CAROUSEL_CONFIG.cardWidthPx}px` }}
                  className="absolute top-0 left-1/2 -ml-[148px] origin-center will-change-transform"
                >
                  <BestSellingProductCard
                    product={product}
                    isFavorite={favoriteIds.has(product.id)}
                    isAdded={addedProductId === product.id}
                    onToggleFavorite={handleToggleFavorite}
                    onAddToCart={handleAddToCart}
                    onCardClick={handleCardLinkClick}
                    tabIndex={index === activeIndex ? 0 : -1}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Edge Gradient Masks isolated to the 3D card viewport */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-50 w-6 bg-gradient-to-r from-[var(--color-surface-background)] via-[var(--color-surface-background)]/75 to-transparent sm:w-14 md:w-20 lg:w-28"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-50 w-6 bg-gradient-to-l from-[var(--color-surface-background)] via-[var(--color-surface-background)]/75 to-transparent sm:w-14 md:w-20 lg:w-28"
          />
        </div>

        {/* Minimal Architectural Carousel Controls (inset inward on mobile) */}
        {productCount > 1 ? (
          <div className="mx-auto mt-6 flex w-full max-w-[360px] items-center justify-between gap-4 px-10 sm:mt-8 sm:max-w-[1440px] sm:px-12 md:px-12 lg:px-16 xl:px-20">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-concave-control="prev"
                aria-label="Previous best selling fragrance"
                onClick={() => stepBy(-1)}
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[4px] border border-[var(--color-border-navbar)] bg-[var(--color-surface-background)] text-[var(--color-ink-primary)] transition-[color,background-color,border-color,transform] duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-accent-gold)] hover:text-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] active:scale-95 motion-reduce:transition-none"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>

              <button
                type="button"
                data-concave-control="next"
                aria-label="Next best selling fragrance"
                onClick={() => stepBy(1)}
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[4px] border border-[var(--color-border-navbar)] bg-[var(--color-surface-background)] text-[var(--color-ink-primary)] transition-[color,background-color,border-color,transform] duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-accent-gold)] hover:text-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] active:scale-95 motion-reduce:transition-none"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Choose featured best selling fragrance"
              className="hidden items-center gap-0.5 sm:flex"
            >
              {products.map((product, index) => {
                const isActive = index === activeIndex;

                return (
                  <button
                    key={product.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Focus ${product.name}`}
                    onClick={() => goToIndex(index)}
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center px-1.5 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'block h-[2px] transition-all duration-200',
                        isActive
                          ? 'w-7 bg-[var(--color-accent-gold)]'
                          : 'w-4 bg-[var(--color-border-navbar)] hover:bg-[var(--color-ink-secondary)]',
                      )}
                    />
                  </button>
                );
              })}
            </div>

            <p className="font-sans text-[14px] leading-none font-normal text-[var(--color-ink-secondary)] tabular-nums">
              {formattedCounter}
            </p>
          </div>
        ) : null}
      </div>

      {/* Reduced-Motion Accessible Fallback: Flat 4-Column Gallery matching best-selling.jpg */}
      <div
        data-bestseller-reduced-grid="true"
        className="mx-auto mt-10 hidden w-full max-w-[1440px] px-3 motion-reduce:grid motion-reduce:grid-cols-2 motion-reduce:gap-6 sm:px-6 md:px-8 lg:px-12 lg:motion-reduce:grid-cols-4 xl:px-20"
      >
        {products.slice(0, 4).map((product) => (
          <BestSellingProductCard
            key={`reduced-${product.id}`}
            product={product}
            isFavorite={favoriteIds.has(product.id)}
            isAdded={addedProductId === product.id}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
          />
        ))}
      </div>

      {/* Bottom Centered Outline-to-Solid CTA Button */}
      <div className="mx-auto mt-8 flex w-full max-w-[1440px] justify-center px-3 sm:px-6 md:mt-10 md:px-8 lg:px-12 xl:px-20">
        <Link
          href="/shop?sort=best-selling"
          data-bestseller-cta="true"
          className="inline-flex min-h-[48px] items-center justify-center rounded-[4px] border-[1.5px] border-[var(--color-ink-brand)] bg-transparent px-8 py-3 font-sans text-[15px] leading-none font-normal tracking-[0.02em] text-[var(--color-ink-brand)] transition-[color,background-color,border-color,transform] duration-300 ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-brand)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-border-focus)] active:scale-[0.98] active:bg-[#1A0E09] motion-reduce:transition-none"
        >
          Explore All Fragrances
        </Link>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {activeProduct
          ? `Featured fragrance ${activeIndex + 1} of ${productCount}: ${activeProduct.name}, Tk. ${activeProduct.priceBdt}`
          : ''}
      </p>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {actionStatusMessage}
      </p>
    </section>
  );
}
