import * as React from 'react';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import {
  ProductCardSkeleton,
  SectionHeadingSkeleton,
  Skeleton,
  SkeletonRegion,
} from '@/components/ui/skeleton';

const SHELF_CARDS = 4;

/**
 * Landing page skeleton (lives in the `(home)` group so it never shows for other routes).
 * The header and nav are the real ones, so only the content area changes on arrival.
 */
export default function HomeLoading(): React.JSX.Element {
  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar activeId="home" />
      <SkeletonRegion label="Loading the Ruvlora storefront" className="w-full flex-1">
        {/* Same frame as HeroBanner, so the page doesn't jump when it arrives. */}
        <Skeleton className="aspect-[1792/2400] max-h-[640px] w-full rounded-none sm:aspect-[1920/720] sm:max-h-none" />

        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-6 overflow-hidden px-3 py-6 sm:px-6 md:px-8 lg:px-12 xl:px-20">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-8 w-24 shrink-0 sm:w-28" />
          ))}
        </div>

        <section className="mx-auto w-full max-w-[1440px] px-3 py-14 sm:px-6 md:px-8 md:py-16 lg:px-12 xl:px-20 xl:py-20">
          <SectionHeadingSkeleton />
          <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-6 md:mt-12 lg:grid-cols-4 xl:mt-14 xl:gap-[24px]">
            {Array.from({ length: SHELF_CARDS }, (_, i) => (
              <ProductCardSkeleton key={i} className={i >= 1 ? 'hidden sm:flex' : undefined} />
            ))}
          </div>
        </section>
      </SkeletonRegion>
    </div>
  );
}
