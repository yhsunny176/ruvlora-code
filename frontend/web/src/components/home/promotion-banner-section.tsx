'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export const PROMOTION_BANNER_HEADING = 'Scent for Everyone';
export const PROMOTION_BANNER_DESCRIPTION =
  "Perfumes for him, for her and for everyone. Explore Middle Eastern, niche and designer fragrances, all 100% authentic and made to last. There's a note for every mood and every moment. Whether it's your daily signature or a scent for special occasions, you'll find it here. Delivered across Bangladesh.";
export const PROMOTION_BANNER_CTA_LABEL = 'Shop Your Fragrance';
export const PROMOTION_BANNER_CTA_HREF = '/shop';
export const PROMOTION_BANNER_IMAGE_SRC = '/banner/couple-holding-perfumes.webp';
export const PROMOTION_BANNER_IMAGE_ALT =
  'Couple holding luxury perfume bottles in a warm sunlit room';
export const PROMOTION_BANNER_ZOOM_FROM = 1.12;

export interface PromotionBannerSectionProps {
  heading?: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
  imageSrc?: string;
  imageAlt?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Storefront Promotion Banner Section (Section 12 — ruvlora-design/promotion-banner-section.jpg).
 * Starts with the portrait covering the full screen width and smoothly zooms out on scroll
 * to fit into the left card slot, revealing the warm bronze-umber editorial copy panel.
 */
export function PromotionBannerSection({
  heading = PROMOTION_BANNER_HEADING,
  description = PROMOTION_BANNER_DESCRIPTION,
  ctaLabel = PROMOTION_BANNER_CTA_LABEL,
  ctaHref = PROMOTION_BANNER_CTA_HREF,
  imageSrc = PROMOTION_BANNER_IMAGE_SRC,
  imageAlt = PROMOTION_BANNER_IMAGE_ALT,
  ariaLabel = 'Scent for Everyone promotion',
  className,
}: PromotionBannerSectionProps): React.JSX.Element {
  const sectionRef = React.useRef<HTMLElement>(null);
  const bannerRef = React.useRef<HTMLDivElement>(null);
  const mediaSlotRef = React.useRef<HTMLDivElement>(null);
  const mediaFrameRef = React.useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const sectionEl = sectionRef.current;
      const bannerEl = bannerRef.current;
      const mediaSlotEl = mediaSlotRef.current;
      const mediaFrameEl = mediaFrameRef.current;

      if (!sectionEl || !bannerEl || !mediaSlotEl || !mediaFrameEl) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const imageEl = sectionEl.querySelector<HTMLElement>('[data-promo-image="true"]');
        const copyItems = gsap.utils.toArray<HTMLElement>(
          '[data-promo-copy-item="true"]',
          sectionEl,
        );

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionEl,
            start: 'top 92%',
            end: 'center 52%',
            scrub: 0.75,
            invalidateOnRefresh: true,
          },
        });

        tl.fromTo(
          mediaFrameEl,
          {
            x: () =>
              sectionEl.getBoundingClientRect().left - mediaSlotEl.getBoundingClientRect().left,
            y: () =>
              sectionEl.getBoundingClientRect().top - mediaSlotEl.getBoundingClientRect().top,
            width: () => sectionEl.getBoundingClientRect().width,
            height: () => sectionEl.getBoundingClientRect().height,
          },
          {
            x: 0,
            y: 0,
            width: () => mediaSlotEl.getBoundingClientRect().width,
            height: () => mediaSlotEl.getBoundingClientRect().height,
            ease: 'none',
            duration: 1,
          },
          0,
        );

        if (imageEl) {
          tl.fromTo(
            imageEl,
            { scale: PROMOTION_BANNER_ZOOM_FROM },
            { scale: 1, ease: 'none', transformOrigin: 'center center', duration: 1 },
            0,
          );
        }

        if (copyItems.length > 0) {
          tl.from(
            copyItems,
            {
              y: 20,
              opacity: 0,
              stagger: 0.08,
              ease: 'power2.out',
              duration: 0.45,
            },
            0.45,
          );
        }
      });

      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel}
      data-promotion-banner-section="true"
      className={cn(
        'relative w-full overflow-hidden bg-[var(--color-surface-background)] py-[80px]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-20">
        <div
          ref={bannerRef}
          data-promo-banner="true"
          className="relative grid min-h-[459px] w-full grid-cols-[845fr_435fr] bg-[var(--color-surface-promo)]"
        >
          <div
            ref={mediaSlotRef}
            data-promo-media-slot="true"
            className="relative h-[459px] w-full"
          >
            <div
              ref={mediaFrameRef}
              data-promo-media-frame="true"
              className="absolute inset-0 z-20 overflow-hidden bg-[#2C1E10] will-change-[transform,width,height]"
            >
              <img
                data-promo-image="true"
                src={imageSrc}
                alt={imageAlt}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-[center_20%] will-change-transform"
              />
            </div>
          </div>

          <div
            data-promo-panel="true"
            className="relative z-10 flex flex-col justify-between bg-[var(--color-surface-promo)] px-[48px] pt-[52px] pb-[48px] text-[var(--color-ink-on-dark)]"
          >
            <div>
              <h2
                data-promo-copy-item="true"
                className="font-serif text-[44px] leading-[1.15] font-normal tracking-[-0.01em] text-[var(--color-ink-on-dark)]"
              >
                {heading}
              </h2>
              <p
                data-promo-copy-item="true"
                className="mt-[28px] font-sans text-[15px] leading-[1.6] font-normal text-[var(--color-ink-on-dark-muted)]"
              >
                {description}
              </p>
            </div>

            <div className="mt-8">
              <Link
                href={ctaHref}
                data-promo-copy-item="true"
                data-promo-cta="true"
                className="inline-flex items-center font-sans text-[16px] leading-none font-medium text-[var(--color-ink-on-dark)] underline decoration-[1.5px] underline-offset-[5px] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] hover:decoration-[var(--color-accent-gold)] active:scale-[0.98] motion-reduce:transition-none"
              >
                {ctaLabel}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
