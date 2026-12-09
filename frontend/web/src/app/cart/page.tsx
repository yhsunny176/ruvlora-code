import type { Metadata } from 'next';
import { CartPageClient } from '@/components/cart/cart-page-client';
import { StorefrontFooter } from '@/components/layout/footer';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { fetchBrandsMenu } from '@/lib/brands-menu';
import { fetchMenuNavItems } from '@/lib/site-content';
import { fetchCartRecommendationPool } from '@/lib/cart-recommendations';

export const metadata: Metadata = {
  title: 'Your Cart',
  description:
    'Review your selected fragrances, estimate Bangladesh delivery charges, and proceed to Cash on Delivery checkout.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function CartPage(): Promise<React.JSX.Element> {
  const [recommendationPool, brandsMenu] = await Promise.all([
    fetchCartRecommendationPool(),
    fetchBrandsMenu(),
  ]);

  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar items={await fetchMenuNavItems()} brandsMenu={brandsMenu} />
      <main className="w-full flex-1">
        <CartPageClient recommendationPool={recommendationPool} />
      </main>
      <StorefrontFooter />
    </div>
  );
}
