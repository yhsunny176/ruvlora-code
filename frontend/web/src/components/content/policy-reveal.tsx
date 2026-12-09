'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Standard fade-up for `[data-policy-reveal]` blocks; body text is never hidden. */
export function PolicyReveal({ children }: { children: React.ReactNode }): React.JSX.Element {
  const ref = React.useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        for (const block of gsap.utils.toArray<HTMLElement>('[data-policy-reveal]')) {
          gsap.from(block, {
            y: MOTION_CONFIG.revealYOffset,
            opacity: 0,
            duration: MOTION_CONFIG.revealDuration,
            ease: MOTION_CONFIG.revealEase,
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: block, start: 'top 90%', once: true },
          });
        }
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return <div ref={ref}>{children}</div>;
}
