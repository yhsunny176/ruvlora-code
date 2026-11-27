'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, ShoppingBag, ShoppingCart, X } from 'lucide-react';
import { Drawer } from 'vaul';
import { CartItemRow } from '@/components/cart/cart-item';
import { formatCartItemsLabel } from '@/lib/utils';
import {
  selectCartItemCount,
  selectCartSubtotalBdt,
  useCartStore,
  type CartItem,
} from '@/stores/cart-store';

export interface CartDrawerPanelProps {
  items: readonly CartItem[];
  isDesktop?: boolean;
  onClose: () => void;
  onIncrement: (id: string) => void;
  onDecrement: (id: string) => void;
  onRemove: (id: string) => void;
}

/**
 * Pure inner Cart Sidebar panel layout adapted from `ruvlora-design/cart-sidebar.jpg`
 * to Ruvlora's fragrance store pattern (BDT totals, COD note, espresso + gold CTAs).
 */
export function CartDrawerPanel({
  items,
  isDesktop = true,
  onClose,
  onIncrement,
  onDecrement,
  onRemove,
}: CartDrawerPanelProps): React.JSX.Element {
  const itemCount = selectCartItemCount(items);
  const subtotalBdt = selectCartSubtotalBdt(items);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {!isDesktop ? (
        <div
          aria-hidden="true"
          className="bg-hairline mx-auto mt-3 mb-1 h-1 w-10 shrink-0 rounded-full"
        />
      ) : null}

      {/* Header */}
      <div className="border-hairline flex shrink-0 items-center justify-between border-b px-5 py-4 sm:px-6">
        <h2 className="text-brand font-sans text-[18px] leading-none font-semibold">Cart</h2>

        <button
          type="button"
          data-cart-close-btn="true"
          onClick={onClose}
          aria-label="Close cart"
          className="text-primary hover:text-brand ease-editorial focus-visible:outline-focus -mr-2 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>

      {/* Body */}
      {items.length === 0 ? (
        <div
          data-cart-empty-state="true"
          className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center"
        >
          <div className="bg-surface-subtle text-brand flex h-16 w-16 items-center justify-center rounded-full">
            <ShoppingBag aria-hidden="true" className="h-7 w-7 stroke-[1.5]" />
          </div>
          <p className="text-brand mt-5 font-serif text-[26px] leading-[1.15] font-normal">
            Your cart is empty
          </p>
          <p className="text-secondary mt-2 max-w-[260px] font-sans text-[13.5px] leading-[1.5]">
            Explore authentic Middle Eastern, designer, and niche fragrances to start your order.
          </p>
          <Link
            href="/shop"
            onClick={onClose}
            className="bg-brand hover:bg-accent-gold ease-editorial focus-visible:outline-focus mt-6 inline-flex h-[44px] items-center justify-center rounded-[4px] px-6 font-sans text-[13px] font-medium tracking-[0.04em] text-white uppercase transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
          >
            Explore Fragrances
          </Link>
        </div>
      ) : (
        <>
          <div
            data-lenis-prevent="true"
            className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6"
          >
            <ul className="flex flex-col gap-3.5">
              {items.map((item) => (
                <li key={item.id}>
                  <CartItemRow
                    item={item}
                    onIncrement={onIncrement}
                    onDecrement={onDecrement}
                    onRemove={onRemove}
                    onNavigate={onClose}
                  />
                </li>
              ))}
            </ul>
          </div>

          {/* Pinned Footer */}
          <div className="border-hairline bg-surface shrink-0 border-t px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
            <div className="flex items-baseline justify-between gap-3">
              <span
                data-cart-summary-count="true"
                className="text-secondary font-sans text-[14px] tabular-nums"
              >
                {formatCartItemsLabel(itemCount)} in cart
              </span>
              <span
                data-cart-subtotal="true"
                className="text-brand font-sans text-[16px] font-semibold tabular-nums sm:text-[17px]"
              >
                Subtotal : ৳ {subtotalBdt.toLocaleString('en-US')}
              </span>
            </div>

            <p className="text-secondary mt-1.5 font-sans text-[12px]">
              Cash on Delivery · Delivery charge calculated at checkout
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link
                href="/cart"
                data-cart-view-link="true"
                onClick={onClose}
                className="border-brand text-brand hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[46px] items-center justify-center gap-2 rounded-[4px] border bg-transparent px-3 font-sans text-[12.5px] font-medium tracking-[0.04em] uppercase transition-colors duration-[250ms] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:text-[13px]"
              >
                <ShoppingCart aria-hidden="true" className="h-4 w-4 shrink-0" />
                View Cart
              </Link>

              <Link
                href="/checkout"
                data-cart-checkout-link="true"
                onClick={onClose}
                className="bg-accent-gold hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[46px] items-center justify-center gap-2 rounded-[4px] px-3 font-sans text-[12.5px] font-medium tracking-[0.04em] text-white uppercase transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:text-[13px]"
              >
                <span>Checkout</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Global responsive sliding Cart Sidebar powered by `vaul` and `useCartStore`.
 * Slides from the right on desktop (`md+`) and bottom on mobile (`< md`),
 * auto-opening whenever an item is added to the cart.
 */
export function CartDrawer(): React.JSX.Element {
  const items = useCartStore((state) => state.items);
  const isOpen = useCartStore((state) => state.isOpen);
  const setOpen = useCartStore((state) => state.setOpen);
  const closeCart = useCartStore((state) => state.closeCart);
  const incrementQuantity = useCartStore((state) => state.incrementQuantity);
  const decrementQuantity = useCartStore((state) => state.decrementQuantity);
  const removeItem = useCartStore((state) => state.removeItem);

  const [isDesktop, setIsDesktop] = React.useState(true);

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(min-width: 768px)');
    const update = (): void => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return (
    <Drawer.Root open={isOpen} onOpenChange={setOpen} direction={isDesktop ? 'right' : 'bottom'}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-[#17100B]/45 backdrop-blur-[1px]" />
        <Drawer.Content
          data-lenis-prevent="true"
          data-cart-drawer="true"
          className={
            isDesktop
              ? 'bg-surface border-hairline fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-[440px] flex-col border-l shadow-[-12px_0_32px_rgba(38,21,14,0.12)] focus:outline-none'
              : 'bg-surface border-hairline fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-[16px] border-t shadow-[0_-12px_32px_rgba(38,21,14,0.16)] focus:outline-none'
          }
        >
          <Drawer.Title className="sr-only">Shopping Cart</Drawer.Title>
          <Drawer.Description className="sr-only">
            Review fragrance items in your cart, adjust quantities, or proceed to Cash on Delivery
            checkout.
          </Drawer.Description>

          <CartDrawerPanel
            items={items}
            isDesktop={isDesktop}
            onClose={closeCart}
            onIncrement={incrementQuantity}
            onDecrement={decrementQuantity}
            onRemove={removeItem}
          />
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
