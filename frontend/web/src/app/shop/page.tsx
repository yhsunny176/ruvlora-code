import * as React from 'react';
import type { Metadata } from 'next';
import { createLoader, type SearchParams } from 'nuqs/server';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { fetchBrandsMenu } from '@/lib/brands-menu';
import { fetchMenuNavItems } from '@/lib/site-content';
import { StorefrontFooter } from '@/components/layout/footer';
import { ShopCatalogClient } from '@/components/shop/shop-catalog-client';
import { fetchCatalogProducts, fetchPublishedBrands } from '@/lib/catalog-api';
import { shopSearchParamsParsers } from '@/lib/search-params';
import { toCatalogListQuery, toShopBrandOptions } from '@/lib/shop-query';

export const metadata: Metadata = {
  title: 'Shop All Perfumes',
  description:
    'Browse 100% authentic Middle Eastern, Designer, and Niche perfumes in Bangladesh with Cash on Delivery in BDT.',
};

const loadShopSearchParams = createLoader(shopSearchParamsParsers);

interface ShopPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function ShopPage({
  searchParams,
}: ShopPageProps): Promise<React.JSX.Element> {
  const state = await loadShopSearchParams(searchParams);
  const [catalog, brandsResult, brandsMenu] = await Promise.all([
    fetchCatalogProducts(toCatalogListQuery(state)),
    fetchPublishedBrands(),
    fetchBrandsMenu(),
  ]);
  // A brand-list failure only hides the Brands filter; the product grid reports its own errors.
  const brands = brandsResult.ok ? toShopBrandOptions(brandsResult.data) : [];

  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader hideMobileSearch />
      <MenuNavBar
        items={await fetchMenuNavItems()}
        activeId="all-perfumes"
        brandsMenu={brandsMenu}
      />
      <main className="w-full flex-1">
        <ShopCatalogClient catalog={catalog} brands={brands} />
      </main>
      <StorefrontFooter />
    </div>
  );
}
