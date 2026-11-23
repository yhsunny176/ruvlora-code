'use client';

import * as React from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Restrained quiet-luxury motion constants for Ruvlora Storefront.
 * See DESIGN.md §5 and ADR-002 for usage rules and guardrails.
 */
export const MOTION_CONFIG = {
  /** Subtle section/element reveal duration in seconds (keep between 0.5s and 0.75s) */
  revealDuration: 0.6,
  /** Gentle upward translation in pixels (avoid dramatic >24px travel) */
  revealYOffset: 16,
  /** Editorial deceleration curve — never use bounce or elastic easings */
  revealEase: 'power2.out',
  /** Light stagger between sibling cards or list items in seconds */
  revealStagger: 0.07,
  /** Lenis smooth scroll configuration — desktop wheel inertia, native touch on mobile */
  lenis: {
    duration: 1.05,
    lerp: 0.1,
    smoothWheel: true,
    syncTouch: false,
    wheelMultiplier: 1,
  },
} as const;

export interface SmoothScrollProviderProps {
  children: React.ReactNode;
}

/**
 * Global Lenis smooth-scroll provider synchronized with the GSAP ticker and ScrollTrigger.
 * Automatically disables smooth scroll inertia when `prefers-reduced-motion: reduce` is active.
 */
export function SmoothScrollProvider({ children }: SmoothScrollProviderProps): React.JSX.Element {
  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    const lenis = new Lenis({
      duration: MOTION_CONFIG.lenis.duration,
      lerp: MOTION_CONFIG.lenis.lerp,
      smoothWheel: MOTION_CONFIG.lenis.smoothWheel,
      syncTouch: MOTION_CONFIG.lenis.syncTouch,
      wheelMultiplier: MOTION_CONFIG.lenis.wheelMultiplier,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const updateTicker = (time: number): void => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateTicker);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateTicker);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
