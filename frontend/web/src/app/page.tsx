import * as React from 'react';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { HeroBanner } from '@/components/home/hero-banner';
import { StorefrontFooter } from '@/components/layout/footer';

export default function StorefrontHomePage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--color-surface-background)]">
      <StorefrontHeader cartItemCount={3} />
      <MenuNavBar activeId="home" />
      <main className="w-full flex-1">
        <HeroBanner />
      </main>
      <StorefrontFooter />
    </div>
  );
}
