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
export const PROMOTION_BANNER_ZOOM_FROM = 1.08;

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
 * Opens with full-screen portrait immersion and pulls back via GPU transforms into the
 * 845 × 459 left card slot, drawing an architectural gold seam and unveiling the editorial panel.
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

  const headingWords = React.useMemo(() => {
    const trimmed = heading.trim();
    return trimmed.length > 0 ? trimmed.split(/\s+/) : [];
  }, [heading]);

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
        const veilEl = sectionEl.querySelector<HTMLElement>('[data-promo-veil="true"]');
        const seamEl = sectionEl.querySelector<HTMLElement>('[data-promo-seam="true"]');
        const headingWordEls = gsap.utils.toArray<HTMLElement>(
          '[data-promo-heading-word="true"]',
          sectionEl,
        );
        const copyItems = gsap.utils.toArray<HTMLElement>(
          '[data-promo-copy-item="true"]',
          sectionEl,
        );
        const ctaEl = sectionEl.querySelector<HTMLElement>('[data-promo-cta="true"]');
        const ctaLineEl = sectionEl.querySelector<HTMLElement>('[data-promo-cta-line="true"]');

        const getFullBleedMetrics = () => {
          const sectionRect = sectionEl.getBoundingClientRect();
          const slotRect = mediaSlotEl.getBoundingClientRect();
          const scale = Math.max(
            sectionRect.width / Math.max(slotRect.width, 1),
            sectionRect.height / Math.max(slotRect.height, 1),
          );
          const x = sectionRect.left + sectionRect.width / 2 - (slotRect.left + slotRect.width / 2);
          const extraHeight = Math.max(0, slotRect.height * scale - sectionRect.height);
          const y =
            sectionRect.top +
            sectionRect.height / 2 -
            (slotRect.top + slotRect.height / 2) +
            extraHeight * 0.3;
          return { scale, x, y };
        };

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionEl,
            start: 'top 95%',
            end: 'center 50%',
            scrub: 0.9,
            invalidateOnRefresh: true,
          },
        });

        tl.fromTo(
          mediaFrameEl,
          {
            x: () => getFullBleedMetrics().x,
            y: () => getFullBleedMetrics().y,
            scale: () => getFullBleedMetrics().scale,
            transformOrigin: 'center center',
          },
          {
            x: 0,
            y: 0,
            scale: 1,
            ease: 'power2.inOut',
            duration: 0.78,
          },
          0,
        );

        if (imageEl) {
          tl.fromTo(
            imageEl,
            { scale: PROMOTION_BANNER_ZOOM_FROM, filter: 'brightness(0.88)' },
            {
              scale: 1,
              filter: 'brightness(1)',
              ease: 'power2.out',
              transformOrigin: 'center center',
              duration: 0.78,
            },
            0,
          );
        }

        if (veilEl) {
          tl.fromTo(
            veilEl,
            { opacity: 1 },
            { opacity: 0, ease: 'power2.out', duration: 0.65 },
            0.05,
          );
        }

        if (seamEl) {
          tl.fromTo(
            seamEl,
            { scaleY: 0, opacity: 0, transformOrigin: 'top center' },
            { scaleY: 1, opacity: 1, ease: 'power2.out', duration: 0.42 },
            0.44,
          );
        }

        if (headingWordEls.length > 0) {
          tl.from(
            headingWordEls,
            {
              yPercent: 115,
              stagger: 0.055,
              ease: 'power3.out',
              duration: 0.44,
            },
            0.48,
          );
        }

        if (copyItems.length > 0) {
          tl.from(
            copyItems,
            {
              y: 18,
              opacity: 0,
              ease: 'power2.out',
              duration: 0.38,
            },
            0.6,
          );
        }

        if (ctaEl) {
          tl.from(
            ctaEl,
            {
              y: 14,
              opacity: 0,
              ease: 'power2.out',
              duration: 0.32,
            },
            0.68,
          );
        }

        if (ctaLineEl) {
          tl.fromTo(
            ctaLineEl,
            { scaleX: 0, transformOrigin: 'left center' },
            { scaleX: 1, ease: 'power2.out', duration: 0.3 },
            0.74,
          );
        }
      });

      return () => mm.revert();
    },
    { dependencies: [heading], scope: sectionRef },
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
              className="absolute inset-0 z-20 overflow-hidden bg-[#2C1E10] will-change-transform"
            >
              <img
                data-promo-image="true"
                src={imageSrc}
                alt={imageAlt}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-[center_20%] will-change-transform"
              />
              <div
                aria-hidden="true"
                data-promo-veil="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#26150E]/45 via-transparent to-[#4A320C]/20 opacity-0"
              />
            </div>
          </div>

          <div
            data-promo-panel="true"
            className="relative z-10 flex flex-col justify-between bg-[var(--color-surface-promo)] px-[48px] pt-[52px] pb-[48px] text-[var(--color-ink-on-dark)]"
          >
            <span
              aria-hidden="true"
              data-promo-seam="true"
              className="pointer-events-none absolute top-0 left-0 h-full w-px bg-[var(--color-accent-gold)]/35"
            />

            <div>
              <h2 className="font-serif text-[44px] leading-[1.15] font-normal tracking-[-0.01em] text-[var(--color-ink-on-dark)]">
                {headingWords.map((word, index) => (
                  <React.Fragment key={`${word}-${index}`}>
                    <span
                      data-promo-heading-mask="true"
                      className="inline-block overflow-hidden align-bottom"
                    >
                      <span
                        data-promo-heading-word="true"
                        className="inline-block will-change-transform"
                      >
                        {word}
                      </span>
                    </span>
                    {index < headingWords.length - 1 ? ' ' : null}
                  </React.Fragment>
                ))}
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
                data-promo-cta="true"
                className="group/cta relative inline-flex items-center pb-[6px] font-sans text-[16px] leading-none font-medium text-[var(--color-ink-on-dark)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] active:scale-[0.98] motion-reduce:transition-none"
              >
                <span>{ctaLabel}</span>
                <span
                  aria-hidden="true"
                  data-promo-cta-line="true"
                  className="pointer-events-none absolute right-0 bottom-0 left-0 h-[1.5px] bg-current transition-colors duration-[250ms] ease-[var(--ease-editorial)] motion-reduce:transition-none"
                />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
