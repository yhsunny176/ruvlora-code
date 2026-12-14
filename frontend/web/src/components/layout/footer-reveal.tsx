'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** The footer element plus its scroll reveal of `[data-footer-column]` and `[data-footer-bottom]`. */
export function FooterReveal({
  className,
  children,
}: {
  className?: string | undefined;
  children: React.ReactNode;
}): React.JSX.Element {
  const footerRef = React.useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!footerRef.current) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-footer-column="true"]', {
          y: MOTION_CONFIG.revealYOffset,
          opacity: 0,
          duration: MOTION_CONFIG.revealDuration,
          stagger: MOTION_CONFIG.revealStagger,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 90%',
            once: true,
          },
        });

        gsap.from('[data-footer-bottom="true"]', {
          y: 10,
          opacity: 0,
          duration: 0.5,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '[data-footer-bottom="true"]',
            start: 'top 96%',
            once: true,
          },
        });
      });

      return () => mm.revert();
    },
    { scope: footerRef },
  );

  return (
    <footer
      ref={footerRef}
      aria-label="Storefront footer"
      data-storefront-footer="true"
      className={cn('bg-footer-surface text-on-dark w-full', className)}
    >
      {children}
    </footer>
  );
}
