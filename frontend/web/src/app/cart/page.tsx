import type { Metadata } from 'next';
import { CartPageClient } from '@/components/cart/cart-page-client';
import { StorefrontFooter } from '@/components/layout/footer';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';

export const metadata: Metadata = {
  title: 'Your Cart',
  description:
    'Review your selected fragrances, estimate Bangladesh delivery charges, and proceed to Cash on Delivery checkout.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function CartPage(): React.JSX.Element {
  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar />
      <main className="w-full flex-1">
        <CartPageClient />
      </main>
      <StorefrontFooter />
    </div>
  );
}
