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

        const performance =
          containerRef.current?.querySelector<HTMLElement>('[data-pdp-performance]');
        if (performance) {
          const q = gsap.utils.selector(performance);
          const tl = gsap.timeline({
            defaults: { ease: MOTION_CONFIG.revealEase },
            scrollTrigger: { trigger: performance, start: 'top 78%', once: true },
          });
          tl.from(q('article'), {
            y: MOTION_CONFIG.revealYOffset,
            opacity: 0,
            duration: MOTION_CONFIG.revealDuration,
            stagger: MOTION_CONFIG.revealStagger,
            clearProps: 'transform,opacity',
          });
          tl.addLabel('draw', '-=0.25');
          // Line draws left to right (pathLength=1). Tweened as an attribute: the CSS path rounds px to 0/1 and snaps.
          tl.from(
            q('[data-pdp-longevity-line]'),
            { attr: { 'stroke-dashoffset': 1 }, duration: 1.4, ease: 'power1.inOut' },
            'draw',
          );
          tl.from(q('[data-pdp-longevity-area]'), { opacity: 0, duration: 1.1 }, 'draw+=0.2');
          tl.from(
            q('[data-pdp-longevity-peak]'),
            { scale: 0, transformOrigin: '50% 50%', duration: 0.35 },
            'draw+=0.45',
          );
          tl.from(
            q('[data-pdp-longevity-phase]'),
            { opacity: 0, y: 6, duration: 0.4, stagger: 0.3 },
            'draw+=0.2',
          );
          tl.from(
            q('[data-pdp-meter-fill]'),
            { scaleX: 0, duration: 0.45, stagger: 0.14, clearProps: 'transform' },
            'draw+=0.15',
          );
          // Rings render largest-first; reverse so they ripple outward from the wearer.
          tl.from(
            q('[data-pdp-projection-ring]').reverse(),
            { scale: 0, opacity: 0, svgOrigin: '160 124', duration: 0.7, stagger: 0.16 },
            'draw+=0.15',
          );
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
