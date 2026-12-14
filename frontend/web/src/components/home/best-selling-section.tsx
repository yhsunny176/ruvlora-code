'use client';

import * as React from 'react';
import { toast } from 'sonner';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ChevronLeft, ChevronRight } from '@deemlol/next-icons';
import { ProductCard, type StorefrontProduct } from '@/components/product/product-card';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';
import { buildCardCartItemInput, useCartStore } from '@/stores/cart-store';
import { trackAddToCart } from '@/lib/meta/funnel-events';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type BestSellingProduct = StorefrontProduct;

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
/** Card images bend on the same radius as the wall, so the gallery reads as one curve. */
const CARD_CURVE = {
  radiusPx: CONCAVE_CAROUSEL_CONFIG.radiusPx,
  widthPx: CONCAVE_CAROUSEL_CONFIG.cardWidthPx,
};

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

/**
 * The concave transform as inline CSS, so cards are server-rendered in place (no stacking in
 * the centre before GSAP hydrates). Same order and numbers GSAP writes, so the hand-off is
 * seamless.
 */
export function concaveCardInitialStyle(
  signedOffset: number,
  config: ConcaveCarouselConfig = CONCAVE_CAROUSEL_CONFIG,
): Pick<React.CSSProperties, 'transform' | 'opacity' | 'zIndex' | 'pointerEvents'> {
  const t = computeConcaveCardTransform(signedOffset, config);
  return {
    transform: `translate3d(${t.x}px, 0px, ${t.z}px) rotateY(${t.rotationY}deg) scale(${t.scale})`,
    opacity: t.opacity,
    zIndex: t.zIndex,
    pointerEvents: t.isVisible && t.opacity > 0.15 ? 'auto' : 'none',
  };
}

/**
 * The stage camera expressed in a card's own (untransformed) space, as CSS `perspective` and
 * `perspective-origin` for that card's image. Projecting the bent image onto the card plane from
 * the real eye, then the card through the same eye, equals projecting it directly, so cards stay
 * flat (no shared 3D context, whose plane splitting leaves hairline seams).
 */
export function cardCurveView(
  t: Pick<ConcaveCardTransform, 'x' | 'z' | 'rotationY' | 'scale'>,
  cardWidthPx: number,
  cardHeightPx: number,
  stageHeightPx: number,
  perspectivePx: number = CONCAVE_CAROUSEL_CONFIG.perspectivePx,
): { perspectivePx: number; originXPx: number; originYPx: number } {
  // Eye minus card centre, then undo rotateY and scale (card transform order: translate, rotate, scale).
  const a = (t.rotationY * Math.PI) / 180;
  const dx = -t.x;
  const dz = perspectivePx - t.z;
  const eyeX = (dx * Math.cos(a) - dz * Math.sin(a)) / t.scale;
  const eyeZ = (dx * Math.sin(a) + dz * Math.cos(a)) / t.scale;
  const eyeY = (stageHeightPx - cardHeightPx) / 2 / t.scale;
  return {
    perspectivePx: eyeZ,
    originXPx: eyeX + cardWidthPx / 2,
    originYPx: eyeY + cardHeightPx / 2,
  };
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
  /** Live catalog products; the page hides the section when there are none. */
  products: readonly BestSellingProduct[];
  title?: string;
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
  products,
  title = 'Best Selling Fragrances',
  autoplayIntervalMs = CONCAVE_CAROUSEL_CONFIG.autoplayIntervalMs,
  onAddToCart,
  onToggleFavorite,
  className,
}: BestSellingSectionProps): React.JSX.Element {
  const productCount = products.length;
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [favoriteIds, setFavoriteIds] = React.useState<Set<string>>(() => new Set());
  const [addedProductId, setAddedProductId] = React.useState<string | null>(null);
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
  const addItem = useCartStore((state) => state.addItem);

  React.useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const handleToggleFavorite = React.useCallback(
    (product: BestSellingProduct) => {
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
      onToggleFavorite?.(product);
    },
    [favoriteIds, onToggleFavorite],
  );

  const handleAddToCart = React.useCallback(
    (product: BestSellingProduct) => {
      const cartInput = buildCardCartItemInput(product);
      addItem(cartInput);
      trackAddToCart(cartInput);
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
      onAddToCart?.(product);
    },
    [addItem, onAddToCart],
  );

  // First-paint positions (carousel starts at position 0). Kept stable across renders so React
  // never rewrites the inline styles GSAP is animating.
  const initialCardStyles = React.useMemo(
    () =>
      Array.from({ length: productCount }, (_, index) => ({
        style: {
          width: `${CONCAVE_CAROUSEL_CONFIG.cardWidthPx}px`,
          ...concaveCardInitialStyle(wrapSignedOffset(index, 0, productCount)),
        },
        hidden:
          Math.abs(wrapSignedOffset(index, 0, productCount)) >
          CONCAVE_CAROUSEL_CONFIG.maxVisibleOffset,
      })),
    [productCount],
  );

  const applyCardTransforms = React.useCallback(
    (virtualPosition: number) => {
      if (productCount <= 0) {
        return;
      }

      // Layout reads only; nothing below changes layout.
      const firstCard = cardRefs.current.find(Boolean);
      const stageHeightPx = (firstCard?.offsetParent as HTMLElement | null)?.offsetHeight ?? 0;
      const cardHeightPx = firstCard?.offsetHeight ?? 0;

      for (let index = 0; index < productCount; index += 1) {
        const cardEl = cardRefs.current[index];
        if (!cardEl) {
          continue;
        }

        const signedOffset = wrapSignedOffset(index, virtualPosition, productCount);
        const transform = computeConcaveCardTransform(signedOffset);

        const viewEl = cardEl.querySelector<HTMLElement>('[data-curve-view]');
        if (viewEl && transform.isVisible) {
          const view = cardCurveView(
            transform,
            CONCAVE_CAROUSEL_CONFIG.cardWidthPx,
            cardHeightPx,
            stageHeightPx,
          );
          viewEl.style.perspective = `${view.perspectivePx}px`;
          viewEl.style.perspectiveOrigin = `${view.originXPx}px ${view.originYPx}px`;
        }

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
      className={cn('bg-surface w-full overflow-hidden py-16 md:py-20 xl:py-[96px]', className)}
    >
      {/* Centered Editorial Section Header */}
      <div
        data-bestseller-header="true"
        className="mx-auto flex w-full max-w-[1440px] items-center justify-center px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20"
      >
        <div className="flex items-center justify-center gap-3 text-center sm:gap-4 md:gap-6">
          <span
            aria-hidden="true"
            className="bg-accent-gold block h-px w-6 shrink-0 sm:w-8 md:w-[40px]"
          />
          <h2 className="text-brand font-serif text-[26px] leading-[1.15] font-normal tracking-[-0.01em] min-[375px]:text-[30px] sm:text-[34px] md:text-[40px] xl:text-[44px]">
            {title}
          </h2>
          <span
            aria-hidden="true"
            className="bg-accent-gold block h-px w-6 shrink-0 sm:w-8 md:w-[40px]"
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
                  aria-hidden={initialCardStyles[index]?.hidden ? true : undefined}
                  data-concave-card="true"
                  data-card-index={index}
                  style={initialCardStyles[index]?.style}
                  className="absolute top-0 left-1/2 -ml-[148px] origin-center will-change-transform"
                >
                  <ProductCard
                    product={product}
                    isFavorite={favoriteIds.has(product.id)}
                    isAdded={addedProductId === product.id}
                    onToggleFavorite={handleToggleFavorite}
                    onAddToCart={handleAddToCart}
                    onCardClick={handleCardLinkClick}
                    tabIndex={index === activeIndex ? 0 : -1}
                    curve={CARD_CURVE}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Edge Gradient Masks isolated to the 3D card viewport */}
          <div
            aria-hidden="true"
            className="from-surface via-surface/75 pointer-events-none absolute inset-y-0 left-0 z-50 w-6 bg-gradient-to-r to-transparent sm:w-14 md:w-20 lg:w-28"
          />
          <div
            aria-hidden="true"
            className="from-surface via-surface/75 pointer-events-none absolute inset-y-0 right-0 z-50 w-6 bg-gradient-to-l to-transparent sm:w-14 md:w-20 lg:w-28"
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
                className="border-navbar-border bg-surface text-primary ease-editorial hover:border-accent-gold hover:text-brand focus-visible:outline-focus inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[4px] border transition-[color,background-color,border-color,transform] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>

              <button
                type="button"
                data-concave-control="next"
                aria-label="Next best selling fragrance"
                onClick={() => stepBy(1)}
                className="border-navbar-border bg-surface text-primary ease-editorial hover:border-accent-gold hover:text-brand focus-visible:outline-focus inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[4px] border transition-[color,background-color,border-color,transform] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none"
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
                    className="focus-visible:outline-focus inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center px-1.5 py-2 focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'block h-[2px] transition-all duration-200',
                        isActive ? 'bg-accent-gold w-7' : 'bg-navbar-border hover:bg-secondary w-4',
                      )}
                    />
                  </button>
                );
              })}
            </div>

            <p className="text-secondary font-sans text-[14px] leading-none font-normal tabular-nums">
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
          <ProductCard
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
          className="border-brand text-brand ease-editorial hover:bg-brand focus-visible:outline-focus inline-flex min-h-[48px] items-center justify-center rounded-[4px] border-[1.5px] bg-transparent px-8 py-3 font-sans text-[15px] leading-none font-normal tracking-[0.02em] transition-[color,background-color,border-color,transform] duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 active:scale-[0.98] active:bg-[#1A0E09] motion-reduce:transition-none"
        >
          Explore All Fragrances
        </Link>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {activeProduct
          ? `Featured fragrance ${activeIndex + 1} of ${productCount}: ${activeProduct.name}, ৳${activeProduct.priceBdt}`
          : ''}
      </p>
    </section>
  );
}
