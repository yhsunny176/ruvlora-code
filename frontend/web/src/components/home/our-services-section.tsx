'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type ServiceIconId = 'source' | 'delivery' | 'brands' | 'cod';

export interface ServicePillarItem {
  id: ServiceIconId;
  title: string;
  description: string;
}

export const OUR_SERVICES_PILLARS: readonly ServicePillarItem[] = [
  {
    id: 'source',
    title: 'Straight From The Source',
    description: '100% Genuine Fragrances, From Trusted Suppliers.',
  },
  {
    id: 'delivery',
    title: 'Delivered To Your Doorstep',
    description: 'Anywhere Across Bangladesh, All 64 Districts.',
  },
  {
    id: 'brands',
    title: 'Top Brands, One Place',
    description: 'Designer, Niche & Arabian Perfumes In One Store.',
  },
  {
    id: 'cod',
    title: 'Cash On Delivery',
    description: 'Pay When It Reaches You.',
  },
];

export interface OurServicesSectionProps {
  pillars?: readonly ServicePillarItem[];
  ariaLabel?: string;
  className?: string;
}

function ServicePillarIcon({ icon }: { icon: ServiceIconId }): React.JSX.Element {
  switch (icon) {
    case 'source':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.65}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[18px] w-[18px] xl:h-5 xl:w-5"
        >
          <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
        </svg>
      );
    case 'delivery':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.65}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[18px] w-[18px] xl:h-5 xl:w-5"
        >
          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
          <path d="M15 18H9" />
          <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
          <circle cx="17" cy="18" r="2" />
          <circle cx="7" cy="18" r="2" />
        </svg>
      );
    case 'brands':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.65}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[18px] w-[18px] xl:h-5 xl:w-5"
        >
          <path d="M6 7h12l1 12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L6 7Z" />
          <path d="M9 10a3 3 0 0 0 6 0" />
          <path d="M6 7l1.5-3h9L18 7" />
        </svg>
      );
    case 'cod':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.65}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[18px] w-[18px] xl:h-5 xl:w-5"
        >
          <rect x="2.5" y="6" width="19" height="12" rx="2" />
          <circle cx="12" cy="12" r="2.75" />
          <path d="M6 10v4" />
          <path d="M18 10v4" />
        </svg>
      );
  }
}

/**
 * Storefront Our Services Section (Section 10 — ruvlora-design/our-services.jpg).
 * Displays four trust pillars across responsive breakpoints (1 col mobile, 2 cols tablet,
 * 4 cols desktop) with double-ring gold icon badges, adaptive dividers, and a restrained
 * one-time GSAP ScrollTrigger staggered entrance.
 */
export function OurServicesSection({
  pillars = OUR_SERVICES_PILLARS,
  ariaLabel = 'Our services',
  className,
}: OurServicesSectionProps): React.JSX.Element {
  const sectionRef = React.useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!sectionRef.current || pillars.length === 0) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const pillarElements = gsap.utils.toArray<HTMLElement>(
          '[data-service-pillar="true"]',
          sectionRef.current,
        );
        const dividerElements = gsap.utils.toArray<HTMLElement>(
          '[data-service-divider="true"]',
          sectionRef.current,
        );

        if (pillarElements.length > 0) {
          gsap.from(pillarElements, {
            y: 16,
            opacity: 0,
            duration: 0.6,
            stagger: 0.07,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 85%',
              once: true,
              invalidateOnRefresh: true,
            },
          });
        }

        if (dividerElements.length > 0) {
          gsap.from(dividerElements, {
            scaleY: 0,
            opacity: 0,
            transformOrigin: 'center center',
            duration: 0.5,
            stagger: 0.07,
            delay: 0.12,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 85%',
              once: true,
              invalidateOnRefresh: true,
            },
          });
        }
      });

      return () => mm.revert();
    },
    { dependencies: [pillars], scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel}
      data-our-services-section="true"
      className={cn(
        'w-full overflow-x-clip bg-[var(--color-surface-services)] py-9 sm:py-10 md:py-11 lg:py-12 xl:py-[52px]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        <ul
          role="list"
          className="grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-y-8 lg:grid-cols-4 lg:items-center lg:gap-y-0"
        >
          {pillars.map((pillar, index) => {
            const isEvenIndex = index % 2 === 0;
            const hasNextPillar = index < pillars.length - 1;

            return (
              <li
                key={pillar.id}
                data-service-pillar="true"
                className={cn(
                  'relative flex items-center gap-4 sm:gap-5 lg:gap-3.5 xl:gap-[24px]',
                  hasNextPillar &&
                    'border-b border-[var(--color-accent-gold)]/30 pb-6 sm:border-b-0 sm:pb-0',
                  isEvenIndex && hasNextPillar && 'sm:pr-6 md:pr-8',
                  !isEvenIndex && 'sm:pl-6 md:pl-8',
                  index === 0 && 'lg:pr-4 lg:pl-0 xl:pr-6',
                  index > 0 && hasNextPillar && 'lg:px-4 xl:px-6',
                  index > 0 && !hasNextPillar && 'lg:pr-0 lg:pl-4 xl:pr-0 xl:pl-6',
                )}
              >
                <div
                  data-service-badge="true"
                  className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[var(--color-accent-gold)] sm:h-[60px] sm:w-[60px] lg:h-[54px] lg:w-[54px] xl:h-[68px] xl:w-[68px]"
                >
                  <div className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-[var(--color-accent-gold)] text-white sm:h-[38px] sm:w-[38px] lg:h-[34px] lg:w-[34px] xl:h-[42px] xl:w-[42px]">
                    <ServicePillarIcon icon={pillar.id} />
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="font-sans text-[15px] leading-[1.35] font-semibold text-[var(--color-ink-brand)] lg:text-[13.5px] xl:text-[15px]">
                    {pillar.title}
                  </h3>
                  <p className="mt-1.5 font-sans text-[13.5px] leading-[1.55] font-normal text-[var(--color-ink-secondary)] sm:text-[14px] lg:mt-1.5 lg:text-[12.5px] lg:leading-[1.5] xl:mt-2 xl:text-[14px] xl:leading-[1.6]">
                    {pillar.description}
                  </p>
                </div>
                {hasNextPillar ? (
                  <span
                    aria-hidden="true"
                    data-service-divider="true"
                    className={cn(
                      'pointer-events-none absolute top-1/2 right-0 h-[64px] w-px -translate-y-1/2 bg-[var(--color-accent-gold)] xl:h-[72px]',
                      isEvenIndex ? 'hidden sm:block' : 'hidden lg:block',
                    )}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
