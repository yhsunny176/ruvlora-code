import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));
import {
  ImageSkeletonOverlay,
  ProductCardSkeleton,
  Skeleton,
  SkeletonRegion,
} from '@/components/ui/skeleton';
import { ProductCard } from '@/components/product/product-card';
import { ShopProductCard } from '@/components/shop/shop-product-card';
import HomeLoading from '@/app/(home)/loading';
import ProductLoading from '@/app/product/[slug]/loading';
import ShopLoading from '@/app/shop/loading';
import { ProfileForm } from '@/components/auth/profile-form';
import { AccountSessionCard } from '@/components/auth/account-session-card';
import {
  StorefrontAuthContext,
  type StorefrontAuthContextValue,
} from '@/components/providers/auth-provider';

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe('skeleton primitives', () => {
  it('are decorative, pulse, and respect reduced motion', () => {
    const html = renderToStaticMarkup(<Skeleton className="h-4" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('animate-pulse');
    expect(html).toContain('motion-reduce:animate-none');
    expect(html).toContain('bg-surface-subtle');
  });

  it('announces one loading status per region', () => {
    const html = renderToStaticMarkup(
      <SkeletonRegion label="Loading products">
        <Skeleton />
      </SkeletonRegion>,
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('Loading products…');
  });

  it('image overlay pulses until ready, then fades out without animating', () => {
    const waiting = renderToStaticMarkup(<ImageSkeletonOverlay ready={false} />);
    expect(waiting).toContain('data-ready="false"');
    expect(waiting).toContain('animate-pulse');
    const ready = renderToStaticMarkup(<ImageSkeletonOverlay ready />);
    expect(ready).toContain('data-ready="true"');
    expect(ready).toContain('opacity-0');
    expect(ready).not.toContain('animate-pulse');
  });

  it('card skeletons use the same image frame ratio as the real cards', () => {
    expect(renderToStaticMarkup(<ProductCardSkeleton />)).toContain('aspect-[302/360]');
    expect(renderToStaticMarkup(<ProductCardSkeleton variant="shop" />)).toContain(
      'sm:aspect-[302/320]',
    );
  });
});

describe('product cards cover their photo until it loads', () => {
  const product = {
    id: 'p1',
    name: 'Rayhaan Lion',
    slug: 'rayhaan-lion',
    brand: 'Rayhaan',
    priceBdt: 3500,
    imageSrc: '/products/a.webp',
    imageAlt: 'Rayhaan Lion bottle',
  };

  it('home ProductCard', () => {
    const html = renderToStaticMarkup(
      <ProductCard
        product={product}
        isFavorite={false}
        isAdded={false}
        onToggleFavorite={() => {}}
        onAddToCart={() => {}}
      />,
    );
    expect(html).toContain('data-img-skeleton');
    expect(html).toContain('data-ready="false"');
  });

  it('ShopProductCard', () => {
    const html = renderToStaticMarkup(
      <ShopProductCard
        product={{ ...product, concentration: 'EDP', defaultSizeMl: 100 }}
        isFavorite={false}
        onToggleFavorite={() => {}}
        onAddToCart={() => {}}
      />,
    );
    expect(html).toContain('data-img-skeleton');
  });
});

describe('route loading screens', () => {
  it('home: real header, hero block and product shelves', () => {
    const html = renderToStaticMarkup(<HomeLoading />);
    expect(html).toContain('role="status"');
    expect(html).toContain('Loading the Ruvlora storefront');
    expect(html).toContain('<header');
    expect(html).toContain('sm:aspect-[1920/720]');
    expect(count(html, 'aspect-[302/360]')).toBeGreaterThanOrEqual(4);
  });

  it('product: gallery, purchase column and similar shelf', () => {
    const html = renderToStaticMarkup(<ProductLoading />);
    expect(html).toContain('Loading fragrance details');
    expect(html).toContain('<header');
    expect(html).toContain('aspect-square');
    expect(count(html, 'aspect-[302/360]')).toBe(4);
  });

  it('shop: keeps the header and shows shop-card skeletons', () => {
    const html = renderToStaticMarkup(<ShopLoading />);
    expect(html).toContain('data-shop-skeleton="true"');
    expect(html).toContain('<header');
    expect(count(html, 'sm:aspect-[302/320]')).toBe(8);
  });
});

describe('session-dependent screens wait with a skeleton', () => {
  const withLoadingAuth = (node: React.ReactNode, isLoading: boolean) => {
    const value: StorefrontAuthContextValue = {
      user: null,
      isLoading,
      isApiConfigured: true,
      setUser: () => {},
      refreshUser: async () => null,
      signOut: async () => {},
      signOutAllDevices: async () => {},
    };
    return renderToStaticMarkup(
      <StorefrontAuthContext.Provider value={value}>{node}</StorefrontAuthContext.Provider>,
    );
  };

  it('profile form shows a skeleton, not empty fields or a sign-in prompt', () => {
    const loading = withLoadingAuth(<ProfileForm />, true);
    expect(loading).toContain('Loading your profile');
    expect(loading).not.toContain('<form');
    expect(loading).not.toContain('Sign in to manage');
    expect(withLoadingAuth(<ProfileForm />, false)).toContain('Sign in to manage');
  });

  it('account card shows a skeleton instead of the signed-out state', () => {
    const loading = withLoadingAuth(<AccountSessionCard />, true);
    expect(loading).toContain('Loading your account');
    expect(loading).not.toContain('href="/login"');
    expect(withLoadingAuth(<AccountSessionCard />, false)).toContain('href="/login"');
  });
});
