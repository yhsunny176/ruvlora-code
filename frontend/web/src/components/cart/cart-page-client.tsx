'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight, ShoppingBag, Undo2, X } from 'lucide-react';
import { CartLedgerRow } from '@/components/cart/cart-ledger-row';
import { CartSummaryFolio } from '@/components/cart/cart-summary-folio';
import { ShopProductCard } from '@/components/shop/shop-product-card';
import {
  FALLBACK_CHECKOUT_ZONES,
  fetchCheckoutDeliveryZones,
  type CheckoutDeliveryZone,
  type DeliveryZoneSlug,
} from '@/lib/checkout-client';
import { SHOP_CATALOG_PRODUCTS, type ShopProduct } from '@/lib/shop-catalog';
import { cn, formatCartItemsLabel } from '@/lib/utils';
import {
  buildCardCartItemInput,
  selectCartItemCount,
  selectCartSavingsBdt,
  selectCartSubtotalBdt,
  useCartStore,
  type CartItem,
} from '@/stores/cart-store';

const EMPTY_DISCOVERY_LINKS = [
  { label: 'Best Sellers', href: '/shop?sort=best-selling' },
  { label: "Men's", href: '/shop?gender=male' },
  { label: "Women's", href: '/shop?gender=female' },
  { label: 'New Arrivals', href: '/shop?sort=newest' },
] as const;

function CartPageSkeleton(): React.JSX.Element {
  return (
    <div
      aria-busy="true"
      aria-label="Loading your shopping bag"
      className="mx-auto w-full max-w-[1440px] px-3 pt-6 pb-16 sm:px-6 sm:pt-8 md:px-8 lg:px-12 lg:pt-10 xl:px-20"
    >
      <div className="bg-surface-subtle h-4 w-40 animate-pulse rounded-[2px]" />
      <div className="bg-surface-subtle mt-4 h-10 w-52 animate-pulse rounded-[2px]" />
      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)] lg:gap-10 xl:gap-14">
        <div className="border-hairline space-y-4 border-t pt-4">
          <div className="bg-surface-subtle h-32 animate-pulse rounded-[4px]" />
          <div className="bg-surface-subtle h-32 animate-pulse rounded-[4px]" />
        </div>
        <div className="bg-surface-subtle border-hairline h-[420px] animate-pulse rounded-[4px] border" />
      </div>
    </div>
  );
}

/**
 * Interactive View Cart page client orchestrating the hairline-ruled bottle ledger,
 * sticky warm-stone COD delivery estimator folio, non-destructive undo removal,
 * empty state, and curated "You May Also Like" fragrance recommendations.
 */
export function CartPageClient(): React.JSX.Element {
  const items = useCartStore((state) => state.items);
  const addItem = useCartStore((state) => state.addItem);
  const removeItem = useCartStore((state) => state.removeItem);
  const incrementQuantity = useCartStore((state) => state.incrementQuantity);
  const decrementQuantity = useCartStore((state) => state.decrementQuantity);
  const clearCart = useCartStore((state) => state.clearCart);
  const closeCart = useCartStore((state) => state.closeCart);

  const [hasMounted, setHasMounted] = React.useState(false);
  const [zones, setZones] =
    React.useState<readonly CheckoutDeliveryZone[]>(FALLBACK_CHECKOUT_ZONES);
  const [selectedZoneSlug, setSelectedZoneSlug] = React.useState<DeliveryZoneSlug>('inside-dhaka');
  const [lastRemovedItem, setLastRemovedItem] = React.useState<CartItem | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = React.useState(false);
  const [favoriteIds, setFavoriteIds] = React.useState<Set<string>>(() => new Set());
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    setHasMounted(true);
    closeCart();
  }, [closeCart]);

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchCheckoutDeliveryZones(controller.signal).then((fetchedZones) => {
      if (!controller.signal.aborted && fetchedZones.length >= 2) {
        setZones(fetchedZones);
      }
    });
    return () => controller.abort();
  }, []);

  const itemCount = selectCartItemCount(items);
  const subtotalBdt = selectCartSubtotalBdt(items);
  const savingsBdt = selectCartSavingsBdt(items);
  const activeZone = zones.find((zone) => zone.slug === selectedZoneSlug) ?? zones[0]!;
  const estimatedTotalBdt = subtotalBdt + activeZone.charge;

  const recommendedProducts = React.useMemo(() => {
    const inCartIds = new Set(items.map((item) => item.productId));
    const sorted = [...SHOP_CATALOG_PRODUCTS].sort((a, b) => b.popularityScore - a.popularityScore);
    const filtered = sorted.filter((product) => !inCartIds.has(product.id));
    return (filtered.length >= 4 ? filtered : sorted).slice(0, 4);
  }, [items]);

  const handleRemoveItem = (item: CartItem): void => {
    setLastRemovedItem(item);
    setConfirmClearOpen(false);
    setStatusMessage(null);
    removeItem(item.id);
  };

  const handleUndoRemove = (): void => {
    if (!lastRemovedItem) {
      return;
    }
    const restored = lastRemovedItem;
    addItem(
      {
        id: restored.id,
        productId: restored.productId,
        variantId: restored.variantId,
        slug: restored.slug,
        name: restored.name,
        brand: restored.brand,
        concentration: restored.concentration,
        sizeMl: restored.sizeMl,
        formatLabel: restored.formatLabel,
        priceBdt: restored.priceBdt,
        compareAtPriceBdt: restored.compareAtPriceBdt,
        imageSrc: restored.imageSrc,
        imageAlt: restored.imageAlt,
        quantity: restored.quantity,
        maxStock: restored.maxStock,
      },
      { openSidebar: false },
    );
    setLastRemovedItem(null);
    setStatusMessage(`Restored ${restored.name} (${restored.sizeMl} ml) to your bag.`);
  };

  const handleConfirmClear = (): void => {
    clearCart();
    setConfirmClearOpen(false);
    setLastRemovedItem(null);
    setStatusMessage('Cleared all items from your bag.');
  };

  const handleToggleFavorite = (product: ShopProduct): void => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(product.id)) {
        next.delete(product.id);
      } else {
        next.add(product.id);
      }
      return next;
    });
  };

  const handleAddRecommendationToCart = (product: ShopProduct): void => {
    addItem(buildCardCartItemInput(product), { openSidebar: false });
    setLastRemovedItem(null);
    setConfirmClearOpen(false);
    setStatusMessage(`Added ${product.name} (${product.defaultSizeMl} ml) to your bag.`);
  };

  if (!hasMounted) {
    return <CartPageSkeleton />;
  }

  return (
    <div
      data-cart-page-root="true"
      className={cn(
        'mx-auto w-full max-w-[1440px] px-3 pt-5 sm:px-6 sm:pt-7 md:px-8 lg:px-12 lg:pt-9 xl:px-20',
        items.length > 0 ? 'pb-28 lg:pb-0' : '',
      )}
    >
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="text-secondary flex items-center gap-1.5 font-sans text-[12.5px] sm:text-[13px]"
      >
        <Link
          href="/"
          className="hover:text-brand focus-visible:outline-focus rounded-[2px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Home
        </Link>
        <ChevronRight aria-hidden="true" className="text-muted h-3.5 w-3.5 shrink-0" />
        <span aria-current="page" className="text-brand font-medium">
          Shopping Cart
        </span>
      </nav>

      {/* Page Heading & Inline Clear Control */}
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 sm:mt-5">
        <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
          <h1 className="text-brand font-serif text-[32px] leading-[1.1] font-normal tracking-[-0.01em] sm:text-[38px] lg:text-[42px]">
            Your Bag
          </h1>
          <span
            data-cart-page-count="true"
            className="text-secondary font-sans text-[14px] tabular-nums sm:text-[15px]"
          >
            {formatCartItemsLabel(itemCount)}
          </span>
        </div>

        {items.length > 0 ? (
          <div className="flex items-center gap-2">
            {confirmClearOpen ? (
              <div
                role="group"
                aria-label="Confirm clearing bag"
                className="border-hairline bg-surface-subtle flex items-center gap-2 rounded-[4px] border px-3 py-1.5"
              >
                <span className="text-brand font-sans text-[12.5px] font-medium">
                  Clear all items?
                </span>
                <button
                  type="button"
                  data-cart-clear-confirm="true"
                  onClick={handleConfirmClear}
                  className="bg-badge-discount hover:bg-brand focus-visible:outline-focus cursor-pointer rounded-[3px] px-2.5 py-1 font-sans text-[12px] font-medium text-white transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(false)}
                  className="text-secondary hover:text-brand focus-visible:outline-focus cursor-pointer rounded-[3px] px-2 py-1 font-sans text-[12px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-cart-clear-trigger="true"
                onClick={() => setConfirmClearOpen(true)}
                className="text-secondary hover:text-brand focus-visible:outline-focus min-h-[36px] cursor-pointer rounded-[2px] px-1 font-sans text-[13px] font-medium underline underline-offset-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Clear bag
              </button>
            )}
          </div>
        ) : null}
      </div>

      {/* Non-Destructive Undo Notice */}
      {lastRemovedItem ? (
        <div
          role="status"
          aria-live="polite"
          data-cart-undo-banner="true"
          className="border-hairline bg-surface-subtle mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border px-4 py-3"
        >
          <p className="text-primary font-sans text-[13.5px]">
            Removed{' '}
            <span className="text-brand font-medium">
              {lastRemovedItem.name} ({lastRemovedItem.sizeMl} ml)
            </span>{' '}
            from your bag.
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-cart-undo-btn="true"
              onClick={handleUndoRemove}
              className="border-brand text-brand hover:bg-brand focus-visible:outline-focus inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-3 font-sans text-[12.5px] font-medium transition-colors duration-150 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <Undo2 aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>

            <button
              type="button"
              aria-label="Dismiss removal notice"
              onClick={() => setLastRemovedItem(null)}
              className="text-muted hover:text-brand focus-visible:outline-focus inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Inline Status Feedback (Add from recommendations / Restore / Clear) */}
      {statusMessage && !lastRemovedItem ? (
        <div
          role="status"
          aria-live="polite"
          data-cart-status-banner="true"
          className="border-hairline bg-surface-subtle mt-5 flex items-center justify-between gap-3 rounded-[4px] border px-4 py-2.5"
        >
          <p className="text-brand font-sans text-[13.5px] font-medium">{statusMessage}</p>
          <button
            type="button"
            aria-label="Dismiss status message"
            onClick={() => setStatusMessage(null)}
            className="text-muted hover:text-brand focus-visible:outline-focus inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[4px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Main Content: Populated Two-Column Ledger OR Empty Bag State */}
      {items.length > 0 ? (
        <div
          data-cart-bag-section="true"
          className="mt-6 grid grid-cols-1 items-start gap-8 sm:mt-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)] lg:gap-10 xl:gap-14"
        >
          {/* Left: Hairline-Ruled Fragrance Bag Ledger */}
          <section aria-label="Items in your bag" className="min-w-0">
            {/* Desktop Column Header Row */}
            <div className="border-hairline text-secondary hidden border-y py-3 font-sans text-[12px] font-medium tracking-[0.06em] uppercase md:grid md:grid-cols-[minmax(0,1fr)_116px_136px_124px] md:gap-4 lg:grid-cols-[minmax(0,1fr)_112px_132px_120px] xl:grid-cols-[minmax(0,1fr)_124px_144px_132px]">
              <span>Fragrance</span>
              <span className="text-right">Unit Price</span>
              <span className="text-center">Quantity</span>
              <span className="text-right">Total</span>
            </div>

            <div className="border-hairline border-t md:border-t-0">
              <ul>
                {items.map((item) => (
                  <li key={item.id}>
                    <CartLedgerRow
                      item={item}
                      onIncrement={incrementQuantity}
                      onDecrement={decrementQuantity}
                      onRemove={handleRemoveItem}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Right: Sticky Warm-Stone Summary Folio */}
          <CartSummaryFolio
            itemCount={itemCount}
            subtotalBdt={subtotalBdt}
            savingsBdt={savingsBdt}
            zones={zones}
            selectedZoneSlug={selectedZoneSlug}
            onSelectZone={setSelectedZoneSlug}
          />
        </div>
      ) : (
        <section
          data-cart-bag-section="true"
          data-cart-empty-state="true"
          aria-label="Empty shopping bag"
          className="border-hairline mt-6 border-t py-10 text-center sm:mt-7 sm:py-12"
        >
          <div className="bg-surface-subtle text-brand mx-auto flex h-14 w-14 items-center justify-center rounded-full sm:h-16 sm:w-16">
            <ShoppingBag aria-hidden="true" className="h-6 w-6 stroke-[1.5] sm:h-7 sm:w-7" />
          </div>

          <h2 className="text-brand mt-4 font-serif text-[28px] leading-[1.15] font-normal sm:mt-5 sm:text-[34px]">
            Your bag is currently empty
          </h2>

          <p className="text-secondary mx-auto mt-2.5 max-w-[440px] font-sans text-[14px] leading-[1.6] sm:text-[14.5px]">
            Explore 100% authentic Middle Eastern, designer, and niche fragrances delivered across
            Bangladesh with Cash on Delivery in BDT.
          </p>

          <div className="mt-6 flex justify-center sm:mt-7">
            <Link
              href="/shop"
              data-cart-empty-cta="true"
              className="bg-accent-gold text-brand hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[48px] items-center justify-center gap-2 rounded-[4px] px-7 font-sans text-[13.5px] font-semibold tracking-[0.05em] uppercase transition-colors duration-[250ms] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              <span>Explore All Fragrances</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {EMPTY_DISCOVERY_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="border-hairline text-brand hover:border-brand hover:bg-surface-subtle focus-visible:outline-focus inline-flex min-h-[40px] items-center justify-center rounded-[4px] border px-4 font-sans text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Curated "You May Also Like" Fragrance Strip */}
      <section
        data-cart-recommendations="true"
        aria-labelledby="cart-recommendations-heading"
        className={cn(
          'border-hairline border-t pt-10 pb-14 sm:pt-12 sm:pb-16',
          items.length > 0 ? 'mt-12 sm:mt-16' : 'mt-0',
        )}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2
            id="cart-recommendations-heading"
            className="text-brand font-serif text-[26px] leading-[1.15] font-normal sm:text-[30px]"
          >
            You May Also Like
          </h2>

          <Link
            href="/shop"
            className="text-brand hover:text-accent-gold focus-visible:outline-focus font-sans text-[13.5px] font-medium underline underline-offset-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            View All Fragrances
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
          {recommendedProducts.map((product) => (
            <div key={product.id} data-cart-recommendation-card="true">
              <ShopProductCard
                product={product}
                isFavorite={favoriteIds.has(product.id)}
                onToggleFavorite={handleToggleFavorite}
                onAddToCart={handleAddRecommendationToCart}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Mobile Sticky Bottom Checkout Bar */}
      {items.length > 0 ? (
        <div
          data-cart-mobile-sticky-bar="true"
          className="border-hairline bg-surface/95 fixed inset-x-0 bottom-0 z-30 border-t px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xs sm:px-6 lg:hidden"
        >
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
            <div className="min-w-0 tabular-nums">
              <p className="text-secondary truncate font-sans text-[11.5px] leading-tight">
                Est. Total ({activeZone.name})
              </p>
              <p className="text-brand font-sans text-[17px] leading-tight font-semibold">
                ৳ {estimatedTotalBdt.toLocaleString('en-US')}
              </p>
            </div>

            <Link
              href="/checkout"
              className="bg-accent-gold text-brand hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[44px] shrink-0 items-center justify-center gap-2 rounded-[4px] px-5 font-sans text-[13px] font-semibold tracking-[0.04em] uppercase transition-colors duration-[250ms] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              <span>Checkout</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
