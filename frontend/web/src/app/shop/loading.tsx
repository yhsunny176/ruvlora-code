import * as React from 'react';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { ProductCardSkeleton, Skeleton, SkeletonRegion } from '@/components/ui/skeleton';

const SKELETON_CARDS = 8;

/** Skeleton shown while `/shop` loads its first page of products. */
export default function ShopLoading(): React.JSX.Element {
  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader hideMobileSearch />
      <MenuNavBar activeId="all-perfumes" />
      <SkeletonRegion
        label="Loading fragrance catalog"
        data-shop-skeleton="true"
        className="mx-auto w-full max-w-[1440px] flex-1 px-3 pt-4 pb-16 sm:px-6 sm:pt-6 md:px-8 lg:px-12 lg:pt-7 lg:pb-20 xl:px-20"
      >
        <div className="border-hairline mb-4 border-b pb-3.5 sm:mb-5 lg:mb-7 lg:pb-5">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="mt-3 h-8 w-72 max-w-full" />
        </div>
        <div className="flex items-start gap-8 xl:gap-10">
          <Skeleton className="hidden h-[560px] w-[244px] shrink-0 rounded-[4px] lg:block" />
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: SKELETON_CARDS }, (_, index) => (
              <ProductCardSkeleton key={index} variant="shop" />
            ))}
          </div>
        </div>
      </SkeletonRegion>
    </div>
  );
}
