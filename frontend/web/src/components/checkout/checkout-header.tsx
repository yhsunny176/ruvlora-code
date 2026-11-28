import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

/**
 * Focused distraction-free header for `/checkout` and `/order-success/[orderNumber]`.
 * Preserves the exact storefront container rhythm (`max-w-[1440px]`) and porcelain/hairline tokens.
 */
export function CheckoutHeader(): React.JSX.Element {
  return (
    <header className="bg-surface border-hairline w-full border-b">
      <div className="mx-auto grid h-[64px] w-full max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:h-[72px] sm:px-6 md:h-[76px] md:px-8 lg:px-12 xl:px-20">
        {/* Left: Back to Shop */}
        <div className="flex items-center justify-start">
          <Link
            href="/shop"
            className="text-secondary hover:text-brand ease-editorial focus-visible:outline-focus -ml-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] px-2 font-sans text-[13px] font-medium whitespace-nowrap transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:text-[14px]"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Back to Shop</span>
            <span className="sm:hidden">Shop</span>
          </Link>
        </div>

        {/* Center: Official Ruvlora Crest */}
        <div className="flex items-center justify-center">
          <Link
            href="/"
            aria-label="Ruvlora home"
            className="focus-visible:outline-focus inline-flex min-h-[44px] items-center justify-center rounded-[4px] px-2 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={192}
              height={41}
              className="h-[26px] w-auto min-[375px]:h-[30px] sm:h-[34px] md:h-[36px]"
            />
          </Link>
        </div>

        {/* Right: Secure COD Indicator */}
        <div className="flex items-center justify-end">
          <span className="text-secondary inline-flex items-center gap-1.5 font-sans text-[12px] font-medium sm:text-[13px]">
            <ShieldCheck aria-hidden="true" className="text-accent-gold h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Secure COD Checkout</span>
            <span className="sm:hidden">Secure COD</span>
          </span>
        </div>
      </div>
    </header>
  );
}
