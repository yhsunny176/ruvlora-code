'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ChevronLeft, ChevronRight } from '@deemlol/next-icons';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP);

export const HERO_SWIPE_THRESHOLD_PX = 48;
export const HERO_AUTOPLAY_INTERVAL_MS = 6000;

export interface HeroBannerSlide {
  readonly id: string;
  readonly titleLines: readonly string[];
  readonly subtitle: string;
  readonly ctaLabel: string;
  readonly ctaHref: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly imagePositionClass?: string;
}

export const HERO_BANNER_SLIDES: readonly HeroBannerSlide[] = [
  {
    id: 'signature-collection',
    titleLines: ['The Real Signature', 'Starts Here'],
    subtitle: 'ICONIC SCENTS FROM LEADING HOUSES, GUARANTEED GENUINE.',
    ctaLabel: 'Shop Now',
    ctaHref: '/shop',
    imageSrc: '/banner/banner-ruvlora.webp',
    imageAlt:
      'Curated collection of authentic luxury perfume bottles displayed on sandstone pedestals in warm sunlight',
    imagePositionClass: 'object-[66%_58%] sm:object-[62%_60%] md:object-[58%_60%] lg:object-center',
  },
  {
    id: 'timeless-scents',
    titleLines: ['A Scent That', 'Speaks Before You'],
    subtitle: 'DISCOVER AUTHENTIC DESIGNER & NICHE FRAGRANCES CURATED FOR EVERY MOMENT.',
    ctaLabel: 'Explore New Arrivals',
    ctaHref: '/shop?sort=newest',
    imageSrc: '/banner/banner-02.webp',
    imageAlt:
      'Curated selection of authentic luxury perfume bottles displayed on a dark marble pedestal',
    imagePositionClass: 'object-[70%_52%] sm:object-[64%_54%] md:object-[58%_54%] lg:object-center',
  },
  {
    id: 'curated-houses',
    titleLines: ['Find Your Next', 'Unforgettable Scent'],
    subtitle: 'TRUSTED FRAGRANCE HOUSES, GENUINE BOTTLES & NATIONWIDE CASH ON DELIVERY.',
    ctaLabel: 'Browse All Brands',
    ctaHref: '/shop?view=brands',
    imageSrc: '/banner/banner-03.webp',
    imageAlt: 'Ruvlora curated collection of authentic designer and niche perfume bottles',
    imagePositionClass: 'object-[70%_52%] sm:object-[64%_54%] md:object-[58%_54%] lg:object-center',
  },
] as const;

export interface HeroBannerProps {
  /** Override banner slides (defaults to HERO_BANNER_SLIDES) */
  slides?: readonly HeroBannerSlide[];
  /** Optional starting slide index */
  initialIndex?: number;
  /** Auto-advance interval in milliseconds (set to 0 to disable) */
  autoPlayIntervalMs?: number;
  className?: string;
}

/**
 * Determines whether the hero banner should schedule the next automatic slide advance.
 */
export function shouldAutoPlayHero(
  slideCount: number,
  intervalMs: number,
  isPaused: boolean,
  prefersReducedMotion: boolean,
  isDocumentHidden: boolean,
): boolean {
  return (
    slideCount > 1 && intervalMs > 0 && !isPaused && !prefersReducedMotion && !isDocumentHidden
  );
}

/**
 * Wraps any slide index into `[0, total - 1]`. Returns `0` when `total <= 0`.
 */
export function normalizeSlideIndex(index: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return ((index % total) + total) % total;
}

/**
 * Resolves horizontal swipe intent (`1` next, `-1` prev, `0` none) while preserving vertical scroll.
 */
export function resolveSwipeDirection(
  deltaX: number,
  deltaY: number,
  thresholdPx: number = HERO_SWIPE_THRESHOLD_PX,
): -1 | 0 | 1 {
  if (Math.abs(deltaX) <= Math.abs(deltaY)) {
    return 0;
  }
  if (deltaX <= -thresholdPx) {
    return 1;
  }
  if (deltaX >= thresholdPx) {
    return -1;
  }
  return 0;
}

interface PointerGestureState {
  pointerId: number;
  startX: number;
  startY: number;
  axis: 'pending' | 'horizontal' | 'cancelled';
}

/**
 * Storefront Hero Banner Carousel (Section 3, matching `ruvlora-design/banner-section.jpg`).
 * Supports mobile touch swipe, desktop pointer drag, keyboard arrows, and hover-revealed desktop buttons,
 * with Instrument Serif headlines and restrained GSAP slide/copy transitions.
 */
export function HeroBanner({
  slides = HERO_BANNER_SLIDES,
  initialIndex = 0,
  autoPlayIntervalMs = HERO_AUTOPLAY_INTERVAL_MS,
  className,
}: HeroBannerProps): React.JSX.Element {
  const slideCount = slides.length;
  const safeInitialIndex = normalizeSlideIndex(initialIndex, slideCount);
  const [activeIndex, setActiveIndex] = React.useState(safeInitialIndex);
  const [isHovered, setIsHovered] = React.useState(false);
  const [isFocused, setIsFocused] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = React.useState(false);

  const sectionRef = React.useRef<HTMLElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const activeIndexRef = React.useRef(safeInitialIndex);
  const gestureRef = React.useRef<PointerGestureState | null>(null);
  const goToSlideRef = React.useRef<(targetIndex: number) => void>(() => {});

  React.useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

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
      if (trackRef.current) {
        gsap.set(trackRef.current, { xPercent: -safeInitialIndex * 100, x: 0 });
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from(`[data-slide-index="${safeInitialIndex}"] [data-hero-copy="true"]`, {
          y: MOTION_CONFIG.revealYOffset,
          opacity: 0,
          duration: MOTION_CONFIG.revealDuration,
          stagger: MOTION_CONFIG.revealStagger,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
        });
      });

      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  const snapTrackToActive = contextSafe(() => {
    if (!trackRef.current) {
      return;
    }

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    gsap.to(trackRef.current, {
      xPercent: -activeIndexRef.current * 100,
      x: 0,
      duration: reduceMotion ? 0 : 0.35,
      ease: MOTION_CONFIG.revealEase,
      overwrite: 'auto',
    });
  });

  const goToSlide = contextSafe((targetIndex: number) => {
    if (slideCount <= 0) {
      return;
    }

    const prevIndex = activeIndexRef.current;
    const nextIndex = normalizeSlideIndex(targetIndex, slideCount);
    activeIndexRef.current = nextIndex;
    setActiveIndex(nextIndex);

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (trackRef.current) {
      gsap.to(trackRef.current, {
        xPercent: -nextIndex * 100,
        x: 0,
        duration: reduceMotion ? 0 : MOTION_CONFIG.revealDuration,
        ease: MOTION_CONFIG.revealEase,
        overwrite: 'auto',
      });
    }

    if (!reduceMotion && nextIndex !== prevIndex) {
      gsap.fromTo(
        `[data-slide-index="${nextIndex}"] [data-hero-copy="true"]`,
        { y: 14, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          stagger: MOTION_CONFIG.revealStagger,
          ease: MOTION_CONFIG.revealEase,
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      );
    }
  });

  const handlePointerDown = (event: React.PointerEvent<HTMLElement>): void => {
    if (slideCount <= 1) {
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    const targetEl = event.target as HTMLElement | null;
    if (targetEl?.closest('a, button')) {
      return;
    }

    setIsDragging(true);
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      axis: 'pending',
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>): void => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId || gesture.axis === 'cancelled') {
      return;
    }

    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;

    if (gesture.axis === 'pending') {
      if (Math.abs(deltaY) > 10 && Math.abs(deltaY) >= Math.abs(deltaX)) {
        gesture.axis = 'cancelled';
        return;
      }
      if (Math.abs(deltaX) > 8 && Math.abs(deltaX) > Math.abs(deltaY)) {
        gesture.axis = 'horizontal';
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic test environments
        }
      } else {
        return;
      }
    }

    if (gesture.axis === 'horizontal' && trackRef.current) {
      gsap.set(trackRef.current, {
        xPercent: -activeIndexRef.current * 100,
        x: deltaX * 0.85,
      });
    }
  };

  const finishPointerGesture = (event: React.PointerEvent<HTMLElement>): void => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }
    gestureRef.current = null;
    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore release errors
      }
    }

    if (gesture.axis === 'cancelled') {
      return;
    }

    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    const direction = resolveSwipeDirection(deltaX, deltaY);

    if (direction !== 0) {
      goToSlide(activeIndexRef.current + direction);
      return;
    }

    if (gesture.axis === 'horizontal') {
      snapTrackToActive();
    }
  };

  React.useEffect(() => {
    goToSlideRef.current = goToSlide;
  });

  const isPaused = isHovered || isFocused || isDragging;

  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (
      !shouldAutoPlayHero(
        slideCount,
        autoPlayIntervalMs,
        isPaused,
        prefersReducedMotion,
        isDocumentHidden,
      )
    ) {
      return;
    }

    const timerId = window.setTimeout(() => {
      goToSlideRef.current(activeIndex + 1);
    }, autoPlayIntervalMs);

    return () => window.clearTimeout(timerId);
  }, [activeIndex, slideCount, autoPlayIntervalMs, isPaused, isDocumentHidden]);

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

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
    if (slideCount <= 1) {
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToSlide(activeIndexRef.current - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToSlide(activeIndexRef.current + 1);
    }
  };

  const activeSlide = slides[activeIndex];

  return (
    <section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label="Featured fragrance collections"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointerGesture}
      onPointerCancel={finishPointerGesture}
      className={cn(
        'group relative h-[380px] w-full touch-pan-y overflow-hidden bg-[#1D1510] select-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white/80 min-[375px]:h-[410px] min-[1440px]:h-[800px] sm:h-[460px] md:h-[520px] lg:h-[600px] xl:h-[720px]',
        className,
      )}
    >
      {/* Horizontal Carousel Slide Track */}
      <div ref={trackRef} className="absolute inset-0 flex h-full w-full will-change-transform">
        {slides.map((slide, index) => {
          const isActive = index === activeIndex;
          const HeadingTag = index === 0 ? 'h1' : 'h2';

          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`Slide ${index + 1} of ${slideCount}`}
              aria-hidden={!isActive}
              data-slide-index={index}
              className="relative h-full w-full shrink-0 basis-full"
            >
              <img
                src={slide.imageSrc}
                alt={slide.imageAlt}
                width={2752}
                height={1536}
                draggable={false}
                loading={index === 0 ? 'eager' : 'lazy'}
                fetchPriority={index === 0 ? 'high' : 'auto'}
                decoding="async"
                className={cn(
                  'pointer-events-none absolute inset-0 h-full w-full object-cover',
                  slide.imagePositionClass ?? 'object-center',
                )}
              />

              {/* Subtle left-side scrim to protect serif legibility on narrower screens */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#17100B]/75 via-[#17100B]/40 to-[#17100B]/15 sm:from-[#17100B]/50 sm:via-[#17100B]/20 sm:to-transparent lg:from-[#17100B]/28 lg:via-[#17100B]/10 lg:to-transparent"
              />

              <div className="relative z-10 mx-auto flex h-full w-full max-w-[1440px] flex-col justify-between px-3 pt-7 pb-[68px] min-[375px]:pt-8 sm:justify-end sm:px-6 sm:pt-8 sm:pb-[80px] md:px-8 lg:px-12 xl:px-20">
                <div>
                  <HeadingTag
                    data-hero-copy="true"
                    className="font-serif text-[34px] leading-[1.08] font-normal tracking-[-0.01em] text-white min-[375px]:text-[40px] min-[375px]:leading-[1.1] sm:text-[48px] sm:leading-[1.12] md:text-[56px] lg:text-[66px] lg:leading-[1.15] xl:text-[76px] xl:leading-[1.18]"
                  >
                    {slide.titleLines.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </HeadingTag>

                  <p
                    data-hero-copy="true"
                    className="mt-3 max-w-[290px] font-sans text-[11.5px] leading-[1.5] font-normal tracking-[0.04em] text-white/90 uppercase min-[375px]:mt-4 min-[375px]:max-w-[320px] min-[375px]:text-[12px] sm:max-w-[420px] sm:text-[13px] md:mt-5 md:max-w-[460px] md:text-[14px] xl:mt-[28px] xl:max-w-[490px] xl:text-[15px] xl:leading-[1.45]"
                  >
                    {slide.subtitle}
                  </p>
                </div>

                <div data-hero-copy="true" className="mt-10 sm:mt-6 md:mt-8 lg:mt-10 xl:mt-[48px]">
                  <Link
                    href={slide.ctaHref}
                    tabIndex={isActive ? 0 : -1}
                    className="inline-flex h-[44px] max-w-full min-w-[124px] items-center justify-center rounded-[4px] bg-[var(--color-accent-gold)] px-5 font-sans text-[13.5px] font-normal tracking-[0.01em] text-white transition-[color,background-color,transform] duration-300 ease-[var(--ease-editorial)] hover:bg-[#B88527] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1D1510] focus-visible:outline-none active:scale-[0.98] active:bg-[#A67620] motion-reduce:transition-none sm:h-[46px] sm:min-w-[138px] sm:px-6 sm:text-[14px] md:h-[50px] md:min-w-[150px] md:px-7 md:text-[15px] lg:h-[54px] lg:min-w-[162px] lg:px-8 lg:text-[16px] xl:h-[59px] xl:min-w-[173px] xl:px-10 xl:text-[18px]"
                  >
                    {slide.ctaLabel}
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Hover-Only Prev/Next Controls (Hidden by default until banner hover or focus) */}
      {slideCount > 1 ? (
        <>
          <button
            type="button"
            data-carousel-control="prev"
            aria-label="Previous banner slide"
            onClick={() => goToSlide(activeIndex - 1)}
            className="pointer-events-none absolute top-1/2 left-2.5 z-20 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[4px] border border-white/25 bg-[#1B130E]/55 text-white opacity-0 backdrop-blur-sm transition-[opacity,background-color,border-color,transform] duration-[250ms] ease-[var(--ease-editorial)] group-hover:pointer-events-auto group-hover:opacity-100 hover:border-[var(--color-accent-gold)] hover:bg-[var(--color-accent-gold)] focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none active:scale-95 motion-reduce:transition-none md:inline-flex lg:left-3 xl:left-5"
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>

          <button
            type="button"
            data-carousel-control="next"
            aria-label="Next banner slide"
            onClick={() => goToSlide(activeIndex + 1)}
            className="pointer-events-none absolute top-1/2 right-2.5 z-20 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[4px] border border-white/25 bg-[#1B130E]/55 text-white opacity-0 backdrop-blur-sm transition-[opacity,background-color,border-color,transform] duration-[250ms] ease-[var(--ease-editorial)] group-hover:pointer-events-auto group-hover:opacity-100 hover:border-[var(--color-accent-gold)] hover:bg-[var(--color-accent-gold)] focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none active:scale-95 motion-reduce:transition-none md:inline-flex lg:right-3 xl:right-5"
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>

          {/* Subtle Bottom Hairline Pagination Indicators */}
          <div
            role="tablist"
            aria-label="Choose banner slide"
            className="absolute inset-x-0 bottom-2 z-20 flex items-center justify-center gap-1 sm:bottom-3 md:bottom-4"
          >
            {slides.map((slide, index) => {
              const isActive = index === activeIndex;

              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Go to slide ${index + 1}`}
                  onClick={() => goToSlide(index)}
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center px-2 py-2 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'block h-[3px] transition-all duration-200',
                      isActive
                        ? 'w-8 bg-[var(--color-accent-gold)]'
                        : 'w-6 bg-white/45 hover:bg-white/75',
                    )}
                  />
                </button>
              );
            })}
          </div>
        </>
      ) : null}

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {activeSlide
          ? `Slide ${activeIndex + 1} of ${slideCount}: ${activeSlide.titleLines.join(' ')}`
          : ''}
      </p>
    </section>
  );
}
