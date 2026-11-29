import * as React from 'react';

const SKELETON_CARDS = 8;

/** Skeleton shown while `/shop` loads its first page of products. */
export default function ShopLoading(): React.JSX.Element {
  return (
    <div className="bg-surface flex min-h-screen flex-col">
      <div
        role="status"
        aria-label="Loading fragrance catalog"
        data-shop-skeleton="true"
        className="mx-auto w-full max-w-[1440px] px-3 pt-4 pb-16 sm:px-6 sm:pt-6 md:px-8 lg:px-12 lg:pt-7 lg:pb-20 xl:px-20"
      >
        <div className="border-hairline mb-4 border-b pb-3.5 sm:mb-5 lg:mb-7 lg:pb-5">
          <div className="bg-surface-subtle h-3 w-40 animate-pulse rounded-[2px] motion-reduce:animate-none" />
          <div className="bg-surface-subtle mt-3 h-8 w-72 max-w-full animate-pulse rounded-[2px] motion-reduce:animate-none" />
        </div>
        <div className="flex items-start gap-8 xl:gap-10">
          <div className="bg-surface-subtle hidden h-[560px] w-[244px] shrink-0 animate-pulse rounded-[4px] motion-reduce:animate-none lg:block" />
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: SKELETON_CARDS }, (_, index) => (
              <div key={index} className="flex flex-col gap-2.5">
                <div className="bg-surface-subtle aspect-[4/5] w-full animate-pulse rounded-[2px] motion-reduce:animate-none sm:aspect-[302/320]" />
                <div className="bg-surface-subtle h-4 w-4/5 animate-pulse rounded-[2px] motion-reduce:animate-none" />
                <div className="bg-surface-subtle h-3 w-1/2 animate-pulse rounded-[2px] motion-reduce:animate-none" />
                <div className="bg-surface-subtle h-10 w-full animate-pulse rounded-[4px] motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        </div>
        <span className="sr-only">Loading fragrance catalog…</span>
      </div>
    </div>
  );
}
