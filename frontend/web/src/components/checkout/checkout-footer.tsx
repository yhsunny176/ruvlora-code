import * as React from 'react';
import Link from 'next/link';
import { Phone } from 'lucide-react';

const CHECKOUT_SUPPORT_PHONE = {
  display: '+8801751832763',
  href: 'tel:+8801751832763',
} as const;

/**
 * Compact checkout footer keeping support contact and policy links accessible
 * without pulling the shopper out of the checkout task.
 */
export function CheckoutFooter(): React.JSX.Element {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-surface border-hairline w-full border-t">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-3 py-6 sm:px-6 md:flex-row md:items-center md:justify-between md:px-8 lg:px-12 xl:px-20">
        <p className="text-secondary font-sans text-[13px] leading-[1.5]">
          © {currentYear} Ruvlora. All Rights Reserved.
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-sans text-[13px]">
          <a
            href={CHECKOUT_SUPPORT_PHONE.href}
            className="text-brand hover:text-accent-gold ease-editorial focus-visible:outline-focus inline-flex min-h-[40px] items-center gap-1.5 font-medium tabular-nums transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none md:min-h-0"
          >
            <Phone aria-hidden="true" className="text-accent-gold h-3.5 w-3.5 shrink-0" />
            <span>Need help? {CHECKOUT_SUPPORT_PHONE.display}</span>
          </a>

          <nav
            aria-label="Checkout policies"
            className="flex flex-wrap items-center gap-x-4 gap-y-1"
          >
            <Link
              href="/refund-returns"
              className="text-secondary hover:text-brand ease-editorial focus-visible:outline-focus inline-flex min-h-[40px] items-center transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none md:min-h-0"
            >
              Refund &amp; Returns
            </Link>
            <Link
              href="/privacy-policy"
              className="text-secondary hover:text-brand ease-editorial focus-visible:outline-focus inline-flex min-h-[40px] items-center transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none md:min-h-0"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-and-conditions"
              className="text-secondary hover:text-brand ease-editorial focus-visible:outline-focus inline-flex min-h-[40px] items-center transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none md:min-h-0"
            >
              Terms &amp; Conditions
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
