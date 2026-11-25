import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface StorefrontFooterProps {
  className?: string;
}

export function StorefrontFooter({ className }: StorefrontFooterProps): React.JSX.Element {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      aria-label="Storefront footer"
      className={cn(
        'w-full border-t border-[var(--color-border-hairline)] bg-[var(--color-surface-background)] text-[var(--color-ink-primary)]',
        className,
      )}
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-6 px-3 py-6 text-sm sm:px-6 sm:py-8 md:flex-row md:items-center md:px-8 lg:px-12 xl:px-20">
        <div className="space-y-1.5">
          <Link href="/" aria-label="Ruvlora home" className="inline-block">
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={148}
              height={32}
              className="h-7 w-auto"
            />
          </Link>
          <p className="text-xs text-[var(--color-ink-secondary)]">
            Authentic multi-brand fragrances · Cash on Delivery across Bangladesh (Inside Dhaka ৳80
            · Sub-Dhaka ৳120 · Outside Dhaka ৳150)
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 text-xs text-[var(--color-ink-secondary)] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-2">
          <a
            href="tel:+8801700000000"
            className="inline-flex min-h-[44px] items-center font-medium text-[var(--color-ink-primary)] hover:underline sm:min-h-0"
          >
            Customer Care: +880 1700-000000
          </a>
          <span className="font-medium text-[var(--color-ink-primary)]">Currency: BDT (৳)</span>
          <span>© {currentYear} Ruvlora. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
