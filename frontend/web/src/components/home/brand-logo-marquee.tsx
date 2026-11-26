'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Duration (seconds) for one complete marquee track translation across all brand cells. */
export const MARQUEE_LOOP_DURATION_SECONDS = 32;

/** Number of aria-hidden clone tracks rendered after the primary accessible track. */
export const MARQUEE_CLONE_TRACK_COUNT = 2;

/** Maximum extra timeScale momentum added briefly while actively scrolling past the marquee. */
export const MARQUEE_SCROLL_BOOST_MAX = 1.35;

export interface BrandMarqueeItem {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly logoSrc: string;
  readonly href: string;
}

export const BRAND_MARQUEE_ITEMS: readonly BrandMarqueeItem[] = [
  {
    id: 'al-haramain',
    name: 'Al Haramain',
    slug: 'al-haramain',
    logoSrc: '/brand-logos/al-haramain-perfumes-logo.svg',
    href: '/shop?brand=al-haramain',
  },
  {
    id: 'french-avenue',
    name: 'French Avenue',
    slug: 'french-avenue',
    logoSrc: '/brand-logos/french-avenue-perfumes-logo.svg',
    href: '/shop?brand=french-avenue',
  },
  {
    id: 'afnan',
    name: 'Afnan',
    slug: 'afnan',
    logoSrc: '/brand-logos/afnan-perfumes-logo.svg',
    href: '/shop?brand=afnan',
  },
  {
    id: 'ahmed-al-maghribi',
    name: 'Ahmed Al Maghribi',
    slug: 'ahmed-al-maghribi',
    logoSrc: '/brand-logos/ahmed-perfumes-logo.svg',
    href: '/shop?brand=ahmed-al-maghribi',
  },
  {
    id: 'rayhaan',
    name: 'Rayhaan',
    slug: 'rayhaan',
    logoSrc: '/brand-logos/rayhaan-perfumes-logo.svg',
    href: '/shop?brand=rayhaan',
  },
  {
    id: 'rasasi',
    name: 'Rasasi',
    slug: 'rasasi',
    logoSrc: '/brand-logos/rasasi-perfumes-logo.svg',
    href: '/shop?brand=rasasi',
  },
  {
    id: 'lattafa',
    name: 'Lattafa',
    slug: 'lattafa',
    logoSrc: '/brand-logos/lattafa-perfumes-logo.svg',
    href: '/shop?brand=lattafa',
  },
  {
    id: 'khadlaj',
    name: 'Khadlaj',
    slug: 'khadlaj',
    logoSrc: '/brand-logos/khadla-perfumes-logo.svg',
    href: '/shop?brand=khadlaj',
  },
  {
    id: 'armaf',
    name: 'Armaf',
    slug: 'armaf',
    logoSrc: '/brand-logos/armaf-perfumes-logo.svg',
    href: '/shop?brand=armaf',
  },
] as const;

export interface BrandLogoMarqueeProps {
  /** Override partner fragrance houses (defaults to BRAND_MARQUEE_ITEMS) */
  brands?: readonly BrandMarqueeItem[];
  /** Loop duration in seconds for one track cycle */
  durationSeconds?: number;
  className?: string;
}

interface BrandLogoTrackProps {
  brands: readonly BrandMarqueeItem[];
  isClone: boolean;
}

function BrandLogoTrack({ brands, isClone }: BrandLogoTrackProps): React.JSX.Element {
  return (
    <ul
      data-marquee-track="true"
      data-marquee-primary={isClone ? undefined : 'true'}
      data-marquee-clone={isClone ? 'true' : undefined}
      aria-hidden={isClone ? true : undefined}
      className={cn(
        'flex h-full shrink-0 items-center will-change-transform',
        isClone
          ? 'motion-reduce:hidden'
          : 'motion-reduce:px-3 motion-reduce:sm:px-6 motion-reduce:md:px-8',
      )}
    >
      {brands.map((brand) => {
        const maskUrl = `url(${brand.logoSrc})`;
        const maskStyle: React.CSSProperties = {
          maskImage: maskUrl,
          WebkitMaskImage: maskUrl,
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskPosition: 'center',
          WebkitMaskPosition: 'center',
          maskSize: 'contain',
          WebkitMaskSize: 'contain',
        };

        return (
          <li
            key={`${isClone ? 'clone' : 'primary'}-${brand.id}`}
            className="h-full w-[124px] shrink-0 motion-reduce:snap-start sm:w-[145px] md:w-[159px] lg:w-[176px] xl:w-[193px]"
          >
            <Link
              href={brand.href}
              tabIndex={isClone ? -1 : undefined}
              aria-hidden={isClone ? true : undefined}
              aria-label={isClone ? undefined : `Shop ${brand.name} perfumes`}
              className="group flex h-full min-h-[44px] w-full min-w-[44px] items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none focus-visible:ring-inset"
            >
              <span
                aria-hidden="true"
                style={maskStyle}
                className="block h-full w-full bg-[var(--color-accent-gold)] transition-colors duration-150 group-hover:bg-[#E0AF4F] group-focus-visible:bg-[#E0AF4F]"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Storefront Brand Logo Marquee (Section 4, matching `ruvlora-design/marquee-section.jpg`).
 * Displays partner perfume house marks in `#CE9933` gold on a `#26150E` espresso band,
 * activating smoothly via GSAP ScrollTrigger when scrolled into view with subtle scroll-velocity
 * momentum, hover/focus deceleration, and a reduced-motion horizontal scroll fallback.
 */
export function BrandLogoMarquee({
  brands = BRAND_MARQUEE_ITEMS,
  durationSeconds = MARQUEE_LOOP_DURATION_SECONDS,
  className,
}: BrandLogoMarqueeProps): React.JSX.Element {
  const sectionRef = React.useRef<HTMLElement>(null);
  const loopTweenRef = React.useRef<gsap.core.Tween | null>(null);
  const velocityResetTweenRef = React.useRef<gsap.core.Tween | null>(null);
  const isInViewRef = React.useRef(false);
  const isPausedByUserRef = React.useRef(false);

  const { contextSafe } = useGSAP(
    () => {
      if (brands.length === 0 || !sectionRef.current) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(
        {
          isMobile: '(max-width: 767px) and (prefers-reduced-motion: no-preference)',
          isDesktop: '(min-width: 768px) and (prefers-reduced-motion: no-preference)',
        },
        (context) => {
          const isMobile = Boolean(context.conditions?.isMobile);
          const isDesktop = Boolean(context.conditions?.isDesktop);
          const triggerEl = sectionRef.current;
          if ((!isMobile && !isDesktop) || !triggerEl) {
            return;
          }

          const tween = gsap.to('[data-marquee-track="true"]', {
            xPercent: -100,
            duration: isMobile ? Math.round(durationSeconds * 0.8) : durationSeconds,
            ease: 'none',
            repeat: -1,
            paused: true,
          });
          tween.timeScale(0);
          loopTweenRef.current = tween;

          const revealTween = gsap.from('[data-marquee-rail="true"]', {
            opacity: 0,
            y: 10,
            duration: 0.65,
            ease: MOTION_CONFIG.revealEase,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: triggerEl,
              start: 'top 95%',
              once: true,
            },
          });

          const activateMarquee = (): void => {
            isInViewRef.current = true;
            if (isPausedByUserRef.current) {
              return;
            }
            tween.play();
            gsap.to(tween, {
              timeScale: 1,
              duration: 0.75,
              ease: MOTION_CONFIG.revealEase,
              overwrite: 'auto',
            });
          };

          const deactivateMarquee = (): void => {
            isInViewRef.current = false;
            velocityResetTweenRef.current?.kill();
            velocityResetTweenRef.current = null;
            gsap.to(tween, {
              timeScale: 0,
              duration: 0.45,
              ease: MOTION_CONFIG.revealEase,
              overwrite: 'auto',
              onComplete: () => {
                if (!isInViewRef.current) {
                  tween.pause();
                }
              },
            });
          };

          const visibilityTrigger = ScrollTrigger.create({
            trigger: triggerEl,
            start: 'top 95%',
            end: 'bottom top',
            onEnter: activateMarquee,
            onEnterBack: activateMarquee,
            onLeave: deactivateMarquee,
            onLeaveBack: deactivateMarquee,
            onUpdate: (self) => {
              if (!isInViewRef.current || isPausedByUserRef.current) {
                return;
              }
              const boost = gsap.utils.clamp(
                0,
                MARQUEE_SCROLL_BOOST_MAX,
                Math.abs(self.getVelocity()) / 1800,
              );
              if (boost <= 0.04) {
                return;
              }

              velocityResetTweenRef.current?.kill();
              gsap.to(tween, {
                timeScale: 1 + boost,
                duration: 0.18,
                ease: 'power1.out',
                overwrite: 'auto',
              });
              velocityResetTweenRef.current = gsap.to(tween, {
                timeScale: 1,
                duration: 0.65,
                delay: 0.18,
                ease: MOTION_CONFIG.revealEase,
                overwrite: false,
              });
            },
          });

          return () => {
            isInViewRef.current = false;
            velocityResetTweenRef.current?.kill();
            velocityResetTweenRef.current = null;
            visibilityTrigger.kill();
            revealTween.scrollTrigger?.kill();
            revealTween.kill();
            if (loopTweenRef.current === tween) {
              loopTweenRef.current = null;
            }
            tween.kill();
          };
        },
      );

      return () => mm.revert();
    },
    { dependencies: [brands.length, durationSeconds], scope: sectionRef },
  );

  const pauseMarquee = contextSafe(() => {
    isPausedByUserRef.current = true;
    velocityResetTweenRef.current?.kill();
    velocityResetTweenRef.current = null;
    const tween = loopTweenRef.current;
    if (!tween) {
      return;
    }

    gsap.to(tween, {
      timeScale: 0,
      duration: 0.45,
      ease: MOTION_CONFIG.revealEase,
      overwrite: 'auto',
    });
  });

  const resumeMarquee = contextSafe(() => {
    isPausedByUserRef.current = false;
    const tween = loopTweenRef.current;
    if (!tween || !isInViewRef.current) {
      return;
    }

    tween.play();
    gsap.to(tween, {
      timeScale: 1,
      duration: 0.55,
      ease: MOTION_CONFIG.revealEase,
      overwrite: 'auto',
    });
  });

  const handlePointerEnter = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType === 'touch') {
      return;
    }
    pauseMarquee();
  };

  const handlePointerLeave = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType === 'touch') {
      return;
    }
    resumeMarquee();
  };

  const handleFocusCapture = (): void => {
    pauseMarquee();
  };

  const handleBlurCapture = (event: React.FocusEvent<HTMLElement>): void => {
    const nextFocused = event.relatedTarget as Node | null;
    if (!nextFocused || !event.currentTarget.contains(nextFocused)) {
      resumeMarquee();
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Featured fragrance houses"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      className={cn(
        'relative h-[72px] w-full touch-pan-y scrollbar-none overflow-hidden bg-[var(--color-ink-brand)] select-none motion-reduce:touch-pan-x motion-reduce:snap-x motion-reduce:snap-mandatory motion-reduce:overflow-x-auto sm:h-[84px] md:h-[92px] lg:h-[102px] xl:h-[112px]',
        className,
      )}
    >
      {/* Mobile & tablet edge masks (hidden on xl+ desktop and reduced-motion scroll mode) */}
      <div
        aria-hidden="true"
        data-marquee-edge="left"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-gradient-to-r from-[var(--color-ink-brand)] to-transparent motion-reduce:hidden sm:w-8 md:w-10 xl:hidden"
      />
      <div
        aria-hidden="true"
        data-marquee-edge="right"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-5 bg-gradient-to-l from-[var(--color-ink-brand)] to-transparent motion-reduce:hidden sm:w-8 md:w-10 xl:hidden"
      />

      <div data-marquee-rail="true" className="flex h-full w-max items-center">
        <BrandLogoTrack brands={brands} isClone={false} />
        {Array.from({ length: MARQUEE_CLONE_TRACK_COUNT }).map((_, cloneIndex) => (
          <BrandLogoTrack key={`marquee-clone-${cloneIndex}`} brands={brands} isClone />
        ))}
      </div>
    </section>
  );
}
