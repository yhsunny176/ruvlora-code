import type * as React from 'react';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { StorefrontFooter } from '@/components/layout/footer';
import { fetchBrandsMenu } from '@/lib/brands-menu';
import { fetchMenuNavItems } from '@/lib/site-content';

/** Storefront chrome + heading for signed-in account pages (same layout as My Profile). */
export async function AccountPageShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}): Promise<React.JSX.Element> {
  const [brandsMenu, menuItems] = await Promise.all([fetchBrandsMenu(), fetchMenuNavItems()]);
  return (
    <div className="bg-surface text-primary flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar items={menuItems} activeId="" brandsMenu={brandsMenu} />
      <main className="font-manrope bg-surface-subtle w-full min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 md:px-8 lg:px-12 lg:py-10 xl:px-20">
        <div className="mx-auto w-full max-w-[1040px] min-w-0 [--font-sans:var(--font-manrope)] [--font-serif:var(--font-manrope)]">
          <header className="border-hairline mb-6 border-b pb-5">
            <p className="text-secondary text-xs font-medium tracking-[0.14em] uppercase">
              Customer Account
            </p>
            <h1 className="text-brand mt-1.5 text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] sm:text-[32px]">
              {title}
            </h1>
            <p className="text-secondary mt-1.5 text-sm">{subtitle}</p>
          </header>
          {children}
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
