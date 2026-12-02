import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Storefront skeleton primitives. Server-safe (no hooks, no client JS): the pulse is a CSS
 * opacity animation on the compositor, and stops under `prefers-reduced-motion`.
 */

const PULSE = 'animate-pulse motion-reduce:animate-none';

/** One placeholder block. Decorative: wrap a group in `SkeletonRegion` for screen readers. */
export function Skeleton({ className }: { className?: string | undefined }): React.JSX.Element {
  return (
    <div aria-hidden="true" className={cn('bg-surface-subtle rounded-[2px]', PULSE, className)} />
  );
}

/** Announces one "Loading …" status for a group of skeletons. */
export function SkeletonRegion({
  label,
  className,
  children,
  ...rest
}: {
  label: string;
  className?: string | undefined;
  children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'role' | 'aria-label'>): React.JSX.Element {
  return (
    <div role="status" aria-label={label} aria-busy="true" className={className} {...rest}>
      {children}
      <span className="sr-only">{label}…</span>
    </div>
  );
}

/**
 * Covers an image frame until the photo has loaded, then fades out and stops pulsing.
 * Place it after the `<img>` inside a `relative` frame. Hidden without JavaScript
 * (`data-img-skeleton`, see the root layout) so photos never stay covered.
 */
export function ImageSkeletonOverlay({ ready }: { ready: boolean }): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      data-img-skeleton=""
      data-ready={ready ? 'true' : 'false'}
      className={cn(
        'bg-surface-subtle pointer-events-none absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none',
        ready ? 'opacity-0' : PULSE,
      )}
    />
  );
}

export type ProductCardSkeletonVariant = 'home' | 'shop';

/** Mirrors `ProductCard` (home, 302:360) or `ShopProductCard` (4:5, 302:320 from sm). */
export function ProductCardSkeleton({
  variant = 'home',
  className,
}: {
  variant?: ProductCardSkeletonVariant | undefined;
  className?: string | undefined;
}): React.JSX.Element {
  return (
    <div aria-hidden="true" className={cn('flex flex-col gap-2.5', className)}>
      <Skeleton
        className={cn(
          'w-full',
          variant === 'shop' ? 'aspect-[4/5] sm:aspect-[302/320]' : 'aspect-[302/360]',
        )}
      />
      <Skeleton className="mt-1 h-3 w-1/3" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="mt-1 h-10 w-full rounded-[4px]" />
    </div>
  );
}

/** Centered editorial section heading used by the landing-page shelves. */
export function SectionHeadingSkeleton({
  className,
}: {
  className?: string | undefined;
}): React.JSX.Element {
  return (
    <div aria-hidden="true" className={cn('flex items-center justify-center gap-4', className)}>
      <span className="bg-accent-gold/40 block h-px w-6 sm:w-8 md:w-[40px]" />
      <Skeleton className="h-8 w-56 max-w-[60vw] sm:h-10 sm:w-72" />
      <span className="bg-accent-gold/40 block h-px w-6 sm:w-8 md:w-[40px]" />
    </div>
  );
}
