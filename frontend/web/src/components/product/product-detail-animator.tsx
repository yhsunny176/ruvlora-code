'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export interface ProductDetailAnimatorProps {
  children: React.ReactNode;
}

/**
 * Restrained client GSAP animator wrapping `/product/[slug]`.
 * Leaves RSC children server-rendered and never animates the above-the-fold LCP image.
 */
export function ProductDetailAnimator({ children }: ProductDetailAnimatorProps): React.JSX.Element {
  const containerRef = React.useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const pyramidTiers = gsap.utils.toArray<HTMLElement>('[data-pdp-pyramid-tier]');
        if (pyramidTiers.length > 0) {
          gsap.from(pyramidTiers, {
            y: MOTION_CONFIG.revealYOffset,
            opacity: 0,
            duration: MOTION_CONFIG.revealDuration,
            stagger: 0.08,
            ease: MOTION_CONFIG.revealEase,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: '[data-note-pyramid]',
              start: 'top 84%',
              once: true,
            },
          });
        }

        const revealBlocks = gsap.utils.toArray<HTMLElement>('[data-pdp-reveal]');
        for (const block of revealBlocks) {
          gsap.from(block, {
            y: MOTION_CONFIG.revealYOffset,
            opacity: 0,
            duration: MOTION_CONFIG.revealDuration,
            ease: MOTION_CONFIG.revealEase,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: block,
              start: 'top 86%',
              once: true,
            },
          });
        }

        const similarCards = gsap.utils.toArray<HTMLElement>('[data-pdp-similar-card]');
        if (similarCards.length > 0) {
          ScrollTrigger.batch(similarCards, {
            batchMax: 4,
            start: 'top 88%',
            once: true,
            onEnter: (batch) => {
              gsap.from(batch, {
                y: 14,
                opacity: 0,
                duration: 0.5,
                stagger: 0.06,
                ease: MOTION_CONFIG.revealEase,
                clearProps: 'transform,opacity',
              });
            },
          });
        }
      });

      return () => mm.revert();
    },
    { scope: containerRef },
  );

  return <div ref={containerRef}>{children}</div>;
}
