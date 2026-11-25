import * as React from 'react';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { StorefrontFooter } from '@/components/layout/footer';

export default function StorefrontHomePage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--color-surface-background)]">
      <StorefrontHeader cartItemCount={3} />
      <MenuNavBar activeId="home" />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-8 sm:px-6 sm:py-10 md:px-8 lg:px-12 lg:py-12 xl:px-20">
        <h1 className="sr-only">Ruvlora Fragrance Storefront</h1>
      </main>
      <StorefrontFooter />
    </div>
  );
}
