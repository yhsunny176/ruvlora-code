import * as React from 'react';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { ProductCardSkeleton, Skeleton, SkeletonRegion } from '@/components/ui/skeleton';

/** Product page skeleton: shown at once when a card is clicked, while the product loads. */
export default function ProductLoading(): React.JSX.Element {
  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar activeId="all-perfumes" />
      <SkeletonRegion label="Loading fragrance details" className="w-full flex-1">
        <section className="mx-auto w-full max-w-[1440px] px-3 pt-6 pb-14 sm:px-6 sm:pt-8 sm:pb-16 md:px-8 lg:px-12 lg:pt-10 lg:pb-20 xl:px-20">
          <Skeleton className="h-3.5 w-56 max-w-full" />

          <div className="mt-6 grid grid-cols-1 gap-10 sm:mt-8 lg:grid-cols-12 lg:items-start lg:gap-14 xl:gap-16">
            {/* Gallery: main frame + thumbnails */}
            <div className="lg:col-span-6">
              <Skeleton className="aspect-square w-full" />
              <div className="mt-3 grid grid-cols-4 gap-3 sm:gap-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="aspect-square w-full" />
                ))}
              </div>
            </div>

            {/* Brand, name, price, sizes, actions, notes */}
            <div className="flex flex-col lg:col-span-6">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="mt-3 h-9 w-4/5 sm:h-11" />
              <Skeleton className="mt-2 h-4 w-40" />
              <Skeleton className="mt-6 h-7 w-36" />
              <div className="border-hairline mt-7 border-t pt-6">
                <Skeleton className="h-3.5 w-24" />
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {Array.from({ length: 3 }, (_, i) => (
                    <Skeleton key={i} className="h-11 w-24 rounded-[4px]" />
                  ))}
                </div>
              </div>
              <div className="mt-7 grid grid-cols-2 gap-3">
                <Skeleton className="h-12 rounded-[4px]" />
                <Skeleton className="h-12 rounded-[4px]" />
              </div>
              <Skeleton className="mt-9 h-56 w-full rounded-[4px]" />
            </div>
          </div>
        </section>

        <section className="border-hairline border-t pt-14 pb-20 sm:pt-16 sm:pb-24">
          <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
            <Skeleton className="h-8 w-72 max-w-full" />
            <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          </div>
        </section>
      </SkeletonRegion>
    </div>
  );
}
