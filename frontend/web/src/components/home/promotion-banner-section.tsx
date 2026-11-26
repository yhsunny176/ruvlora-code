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
export const PROMOTION_BANNER_ZOOM_FROM = 1.16;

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
 * Displays a split editorial banner pairing an architectural portrait with a warm bronze-umber
 * copy panel, driven by a restrained GSAP ScrollTrigger zoom-out reveal and copy fade-lift.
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

  useGSAP(
    () => {
      if (!sectionRef.current || !bannerRef.current) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const imageEl = sectionRef.current?.querySelector<HTMLElement>('[data-promo-image="true"]');

        if (imageEl) {
          gsap.fromTo(
            imageEl,
            { scale: PROMOTION_BANNER_ZOOM_FROM },
            {
              scale: 1,
              ease: 'none',
              transformOrigin: 'center center',
              scrollTrigger: {
                trigger: bannerRef.current,
                start: 'top 88%',
                end: 'bottom 38%',
                scrub: 0.8,
                invalidateOnRefresh: true,
              },
            },
          );
        }

        const copyItems = gsap.utils.toArray<HTMLElement>(
          '[data-promo-copy-item="true"]',
          sectionRef.current,
        );

        if (copyItems.length > 0) {
          gsap.from(copyItems, {
            y: 16,
            opacity: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: bannerRef.current,
              start: 'top 82%',
              once: true,
              invalidateOnRefresh: true,
            },
          });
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
        'w-full overflow-x-clip bg-[var(--color-surface-background)] py-[80px]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-20">
        <div
          ref={bannerRef}
          data-promo-banner="true"
          className="grid min-h-[459px] w-full grid-cols-[845fr_435fr] overflow-hidden bg-[var(--color-surface-promo)]"
        >
          <div
            data-promo-media-frame="true"
            className="relative h-[459px] w-full overflow-hidden bg-[#2C1E10]"
          >
            <img
              data-promo-image="true"
              src={imageSrc}
              alt={imageAlt}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-center will-change-transform"
            />
          </div>

          <div
            data-promo-panel="true"
            className="flex flex-col justify-between bg-[var(--color-surface-promo)] px-[48px] pt-[52px] pb-[48px] text-[var(--color-ink-on-dark)]"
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
