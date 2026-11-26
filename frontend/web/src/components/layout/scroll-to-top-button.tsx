'use client';

import * as React from 'react';
import { useSmoothScroll } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

export interface ScrollToTopButtonProps {
  threshold?: number;
  className?: string;
}

/**
 * Editorial quiet-luxury floating Scroll-to-Top action integrated with Lenis.
 * Appears smoothly after scrolling past `threshold` px and meets WCAG >= 44px touch targets.
 */
export function ScrollToTopButton({
  threshold = 420,
  className,
}: ScrollToTopButtonProps): React.JSX.Element {
  const { scrollToTop } = useSmoothScroll();
  const [isVisible, setIsVisible] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const updateVisibility = (): void => {
      setIsVisible(window.scrollY >= threshold);
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    return () => window.removeEventListener('scroll', updateVisibility);
  }, [threshold]);

  return (
    <button
      type="button"
      data-scroll-to-top-btn="true"
      aria-label="Scroll to top"
      aria-hidden={!isVisible}
      tabIndex={isVisible ? 0 : -1}
      onClick={scrollToTop}
      className={cn(
        'group fixed right-4 bottom-5 z-40 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--color-accent-gold)]/55 bg-[var(--color-surface-elevated)]/95 text-[var(--color-ink-brand)] shadow-[0_8px_24px_rgba(38,21,14,0.12)] backdrop-blur-sm transition-[opacity,transform,background-color,border-color,color,box-shadow] duration-300 ease-[var(--ease-editorial)] hover:border-[var(--color-ink-brand)] hover:bg-[var(--color-ink-brand)] hover:text-white hover:shadow-[0_10px_28px_rgba(38,21,14,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] active:scale-95 motion-reduce:transition-none sm:right-6 sm:bottom-6 sm:h-12 sm:w-12 lg:right-8 lg:bottom-8',
        isVisible
          ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
          : 'pointer-events-none translate-y-3 scale-95 opacity-0',
        className,
      )}
    >
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="transition-transform duration-300 ease-[var(--ease-editorial)] group-hover:-translate-y-0.5 motion-reduce:transition-none"
      >
        <path d="M12 19V5" />
        <path d="m5 12 7-7 7 7" />
      </svg>
    </button>
  );
}
