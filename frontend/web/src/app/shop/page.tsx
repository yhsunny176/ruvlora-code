import * as React from 'react';
import type { Metadata } from 'next';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { StorefrontFooter } from '@/components/layout/footer';
import { ShopCatalogClient } from '@/components/shop/shop-catalog-client';

export const metadata: Metadata = {
  title: 'Shop All Perfumes',
  description:
    'Browse 100% authentic Middle Eastern, Designer, and Niche perfumes in Bangladesh with Cash on Delivery in BDT.',
};

function ShopCatalogFallback(): React.JSX.Element {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 pt-7 pb-20 sm:px-6 md:px-8 lg:px-12 xl:px-20">
      <div className="border-hairline mb-7 border-b pb-5">
        <p className="text-secondary font-sans text-[13px]">Home &gt; Shop &gt; All Products</p>
        <h1 className="text-brand mt-2 font-serif text-[28px] font-normal sm:text-[32px]">
          Our Collection of Perfumes “For You”
        </h1>
      </div>
      <p className="text-secondary font-sans text-[14px]">Loading fragrance catalog...</p>
    </div>
  );
}

export default function ShopPage(): React.JSX.Element {
  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader cartItemCount={3} hideMobileSearch />
      <MenuNavBar activeId="all-perfumes" />
      <main className="w-full flex-1">
        <React.Suspense fallback={<ShopCatalogFallback />}>
          <ShopCatalogClient />
        </React.Suspense>
      </main>
      <StorefrontFooter />
    </div>
  );
}
