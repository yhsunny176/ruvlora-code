'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Heart } from 'lucide-react';
import { toast } from 'sonner';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import { ShopProductCard } from '@/components/shop/shop-product-card';
import { fetchCatalogProducts } from '@/lib/catalog-api';
import type { CatalogListItem } from '@/lib/catalog-mappers';
import { trackAddToCart } from '@/lib/meta/funnel-events';
import { useWishlist } from '@/lib/use-wishlist';
import { buildCardCartItemInput, useCartStore } from '@/stores/cart-store';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: readonly CatalogListItem[] };

/** Saved products in wishlist order; ones no longer on sale (unpublished) simply drop out. */
export function orderByWishlist(
  items: readonly CatalogListItem[],
  productIds: readonly string[],
): CatalogListItem[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return productIds.flatMap((id) => byId.get(id) ?? []);
}

function WishlistGridSkeleton({ count }: { count: number }): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-4"
    >
      {Array.from({ length: Math.min(Math.max(count, 2), 8) }, (_, i) => (
        <div key={i} className="space-y-3">
          <div className="bg-surface-subtle aspect-[302/360] w-full animate-pulse rounded-[4px] motion-reduce:animate-none" />
          <div className="bg-surface-subtle h-4 w-3/4 animate-pulse rounded motion-reduce:animate-none" />
          <div className="bg-surface-subtle h-4 w-1/3 animate-pulse rounded motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

/** `/wishlist`: the shop grid of saved fragrances, with remove and move-to-bag. */
export function WishlistPageClient(): React.JSX.Element {
  const wishlist = useWishlist();
  const { user, isLoading: authLoading } = useStorefrontAuth();
  const addItem = useCartStore((state) => state.addItem);
  const [load, setLoad] = React.useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = React.useState(0);

  // Fetch again only when a saved id is missing from what is loaded; a removal filters locally.
  const idsKey = [...wishlist.productIds].sort().join(',');
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const fetchKey = loadedKey !== null && coversAll(loadedKey, idsKey) ? loadedKey : idsKey;

  React.useEffect(() => {
    if (!wishlist.ready || fetchKey === '') return;
    const controller = new AbortController();
    setLoad((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }));
    void fetchCatalogProducts(
      { ids: fetchKey.split(','), limit: 50 },
      { apiBaseUrl: '/api/v1', signal: controller.signal },
    ).then((result) => {
      if (controller.signal.aborted) return;
      if (result.ok) {
        setLoad({ status: 'ready', items: result.data.items });
        setLoadedKey(fetchKey);
      } else {
        setLoad({ status: 'error' });
      }
    });
    return () => controller.abort();
  }, [wishlist.ready, attempt, fetchKey]);

  const handleMoveToBag = (product: CatalogListItem): void => {
    if (!product.inStock) return;
    const cartInput = buildCardCartItemInput(product);
    addItem(cartInput);
    trackAddToCart(cartInput);
    void wishlist.toggle(product, { quiet: true });
    toast.success(`Moved ${product.name} to your bag`);
  };

  const items = load.status === 'ready' ? orderByWishlist(load.items, wishlist.productIds) : [];
  const isEmpty = wishlist.ready && wishlist.count === 0;

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 pt-8 pb-20 sm:px-6 sm:pt-10 md:px-8 lg:px-12 xl:px-20">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-brand font-serif text-[30px] leading-[1.15] font-normal sm:text-[36px]">
          Your Wishlist
        </h1>
        {wishlist.ready && wishlist.count > 0 ? (
          <p className="text-secondary font-sans text-[14px]" aria-live="polite">
            {wishlist.count === 1 ? '1 saved fragrance' : `${wishlist.count} saved fragrances`}
          </p>
        ) : null}
      </div>

      {!authLoading && !user && wishlist.ready && !isEmpty ? (
        <p
          data-wishlist-guest-note="true"
          className="text-secondary mt-3 font-sans text-[13.5px] leading-[1.6]"
        >
          Saved on this device.{' '}
          <Link
            href="/login?next=/wishlist"
            className="text-brand hover:text-accent-gold font-medium underline underline-offset-4"
          >
            Sign in
          </Link>{' '}
          to keep your wishlist on every device.
        </p>
      ) : null}

      {isEmpty ? (
        <section
          data-wishlist-empty-state="true"
          aria-label="Empty wishlist"
          className="border-hairline mt-6 border-t py-10 text-center sm:mt-7 sm:py-12"
        >
          <div className="bg-surface-subtle text-brand mx-auto flex h-14 w-14 items-center justify-center rounded-full sm:h-16 sm:w-16">
            <Heart aria-hidden="true" className="h-6 w-6 stroke-[1.5] sm:h-7 sm:w-7" />
          </div>
          <h2 className="text-brand mt-4 font-serif text-[28px] leading-[1.15] font-normal sm:mt-5 sm:text-[34px]">
            Your wishlist is empty
          </h2>
          <p className="text-secondary mx-auto mt-2.5 max-w-[440px] font-sans text-[14px] leading-[1.6] sm:text-[14.5px]">
            Tap the heart on any fragrance to save it here for later.
          </p>
          <div className="mt-6 flex justify-center sm:mt-7">
            <Link
              href="/shop"
              className="bg-accent-gold text-brand hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[48px] items-center justify-center gap-2 rounded-[4px] px-7 font-sans text-[13.5px] font-semibold tracking-[0.05em] uppercase transition-colors duration-[250ms] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              <span>Explore All Fragrances</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </section>
      ) : !wishlist.ready || load.status === 'loading' ? (
        <>
          <p className="sr-only" role="status">
            Loading your wishlist
          </p>
          <WishlistGridSkeleton count={wishlist.count} />
        </>
      ) : load.status === 'error' ? (
        <div
          role="alert"
          data-wishlist-error="true"
          className="border-hairline mt-6 border-t py-10 text-center"
        >
          <p className="text-brand font-sans text-[15px]">We couldn’t load your wishlist.</p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="border-hairline text-brand hover:border-brand focus-visible:outline-focus mt-4 inline-flex min-h-[40px] items-center justify-center rounded-[4px] border px-5 font-sans text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <p data-wishlist-unavailable="true" className="text-secondary mt-8 font-sans text-[14px]">
          The fragrances you saved are not available right now.
        </p>
      ) : (
        <ul
          data-wishlist-grid="true"
          className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-4"
        >
          {items.map((product) => (
            <li key={product.id} data-wishlist-card="true">
              <ShopProductCard
                product={product}
                isFavorite
                onToggleFavorite={(p) => void wishlist.toggle(p)}
                onAddToCart={handleMoveToBag}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** True when every id in `next` was already loaded (a removal or reorder). */
function coversAll(loadedKey: string, nextKey: string): boolean {
  if (nextKey === '') return true;
  const loaded = new Set(loadedKey.split(','));
  return nextKey.split(',').every((id) => loaded.has(id));
}
