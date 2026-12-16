import type { Metadata } from 'next';
import { StorefrontFooter } from '@/components/layout/footer';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { WishlistPageClient } from '@/components/wishlist/wishlist-page-client';
import { fetchBrandsMenu } from '@/lib/brands-menu';
import { fetchMenuNavItems } from '@/lib/site-content';

export const metadata: Metadata = {
  title: 'Your Wishlist',
  description: 'Fragrances you saved for later, ready to move to your bag.',
  robots: { index: false, follow: false },
};

export default async function WishlistPage(): Promise<React.JSX.Element> {
  const [brandsMenu, menuItems] = await Promise.all([fetchBrandsMenu(), fetchMenuNavItems()]);

  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar items={menuItems} brandsMenu={brandsMenu} />
      <main className="w-full flex-1">
        <WishlistPageClient />
      </main>
      <StorefrontFooter />
    </div>
  );
}
