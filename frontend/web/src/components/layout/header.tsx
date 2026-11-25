'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn, formatCartItemsLabel } from '@/lib/utils';

export const DEFAULT_SEARCH_PLACEHOLDER = 'Try Searching \u201Cliquid brun\u201D';

export interface StorefrontHeaderProps {
  /** Number of items currently in the customer's shopping bag (defaults to 3 per reference design) */
  cartItemCount?: number;
  /** Initial search input query */
  defaultSearchQuery?: string;
  /** Search placeholder matching menu.jpg */
  searchPlaceholder?: string;
  /** Callback when the search form is submitted */
  onSearchSubmit?: (query: string) => void;
  /** Callback when the shopping bag button is clicked */
  onCartClick?: () => void;
  /** Callback when the wishlist button is clicked */
  onWishlistClick?: () => void;
  /** Callback when the account/profile button is clicked */
  onAccountClick?: () => void;
  className?: string;
}

/**
 *Magnifying glass icon matching the exact stroke and geometry in `ruvlora-design/menu.jpg`.
 */
function SearchIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="10.5" cy="10.5" r="7" />
      <path d="M15.8 15.8L21 21" />
    </svg>
  );
}

/**
 * Folded-top trapezoid shopping bag with inner U-handle matching `ruvlora-design/menu.jpg`.
 */
function ShoppingBagIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="22"
      viewBox="0 0 20 22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M4.2 1.75H15.8L18.25 5.35V18.2C18.25 19.45 17.25 20.35 16 20.35H4C2.75 20.35 1.75 19.45 1.75 18.2V5.35L4.2 1.75Z" />
      <path d="M2 5.45H18" />
      <path d="M6.85 9.65C6.85 11.45 8.26 12.85 10 12.85C11.74 12.85 13.15 11.45 13.15 9.65" />
    </svg>
  );
}

/**
 * Heart outline icon matching `ruvlora-design/menu.jpg`.
 */
function WishlistHeartIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="20"
      viewBox="0 0 22 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M11 18.25C11 18.25 1.75 12.35 1.75 6.45C1.75 3.65 3.95 1.55 6.65 1.55C8.45 1.55 10.05 2.55 11 4.05C11.95 2.55 13.55 1.55 15.35 1.55C18.05 1.55 20.25 3.65 20.25 6.45C20.25 12.35 11 18.25 11 18.25Z" />
    </svg>
  );
}

/**
 * User profile outline icon matching `ruvlora-design/menu.jpg`.
 */
function UserProfileIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="20"
      viewBox="0 0 18 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="9" cy="5.5" r="3.75" />
      <path d="M1.75 18.25V16.65C1.75 14.3 3.65 12.4 6 12.4H12C14.35 12.4 16.25 14.3 16.25 16.65V18.25" />
    </svg>
  );
}

export function StorefrontHeader({
  cartItemCount = 3,
  defaultSearchQuery = '',
  searchPlaceholder = DEFAULT_SEARCH_PLACEHOLDER,
  onSearchSubmit,
  onCartClick,
  onWishlistClick,
  onAccountClick,
  className,
}: StorefrontHeaderProps): React.JSX.Element {
  const [searchQuery, setSearchQuery] = React.useState(defaultSearchQuery);
  const [mobileSearchOpen, setMobileSearchOpen] = React.useState(false);

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (onSearchSubmit) {
      onSearchSubmit(trimmed);
      return;
    }
    if (typeof window !== 'undefined' && trimmed.length > 0) {
      window.location.assign(`/shop?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const itemsLabel = formatCartItemsLabel(cartItemCount);

  return (
    <header
      className={cn(
        'w-full border-b border-[var(--color-border-hairline)] bg-[var(--color-surface-background)] text-[var(--color-ink-primary)]',
        className,
      )}
    >
      <div className="mx-auto flex h-[64px] w-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:h-[72px] sm:gap-4 sm:px-6 md:grid md:h-[91px] md:grid-cols-[1fr_auto_1fr] md:items-center md:px-8 lg:px-12 xl:px-20">
        {/* Left: Ruvlora Crest & Wordmark */}
        <div className="flex items-center justify-start">
          <Link
            href="/"
            aria-label="Ruvlora home"
            className="inline-flex shrink-0 items-center rounded-[2px] py-1 transition-opacity duration-150 hover:opacity-90"
          >
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={192}
              height={41}
              className="h-[26px] w-auto min-[375px]:h-[30px] sm:h-[36px] md:h-[36px] lg:h-[41px]"
            />
          </Link>
        </div>

        {/* Center: Search Input Box (384px × 42px on xl/1440px desktop per menu.jpg) */}
        <div className="hidden md:flex md:justify-center">
          <form
            role="search"
            aria-label="Search fragrances"
            onSubmit={handleFormSubmit}
            className="relative flex h-[42px] w-[260px] items-center lg:w-[360px] xl:w-[384px]"
          >
            <SearchIcon className="pointer-events-none absolute left-[18px] h-5 w-5 text-[var(--color-ink-muted)]" />
            <input
              type="search"
              name="q"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Search fragrances"
              className="h-full w-full rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-background)] pr-3.5 pl-[46px] text-[15px] font-normal text-[var(--color-ink-primary)] transition-colors duration-150 placeholder:text-[var(--color-ink-placeholder)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-elevated)] focus:outline-none"
            />
          </form>
        </div>

        {/* Right: Customer Utility Actions (3 Items + Bag, Wishlist, Account) */}
        <nav
          aria-label="Customer actions"
          className="flex items-center justify-end gap-0.5 min-[375px]:gap-1.5 sm:gap-4 md:gap-5 lg:gap-[26px]"
        >
          {/* Mobile Search Toggle Button (visible below md breakpoint) */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-expanded={mobileSearchOpen}
            aria-controls="storefront-mobile-search"
            aria-label="Toggle search bar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] text-[var(--color-ink-primary)] transition-colors duration-150 hover:bg-[var(--color-surface-subtle)] md:hidden"
          >
            <SearchIcon className="h-5 w-5" />
          </button>

          {/* Shopping Bag Trigger with Item Count ("3 Items" + Bag Icon) */}
          <button
            type="button"
            onClick={onCartClick}
            aria-label={`Shopping bag, ${itemsLabel}`}
            className="group inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[4px] px-1.5 py-1.5 text-[15px] font-normal text-[var(--color-ink-primary)] transition-opacity duration-150 hover:opacity-75 sm:gap-2.5 sm:px-0 md:min-h-0 lg:gap-3.5"
          >
            <span className="hidden leading-none tracking-[-0.01em] tabular-nums min-[380px]:inline">
              {itemsLabel}
            </span>
            <span
              aria-hidden="true"
              className="text-[13px] leading-none font-medium tabular-nums min-[380px]:hidden"
            >
              {cartItemCount}
            </span>
            <ShoppingBagIcon className="h-[22px] w-[20px] shrink-0 text-[var(--color-ink-primary)]" />
          </button>

          {/* Wishlist Trigger */}
          <button
            type="button"
            onClick={onWishlistClick}
            aria-label="Wishlist"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[4px] text-[var(--color-ink-primary)] transition-opacity duration-150 hover:opacity-75 md:h-auto md:w-auto md:py-1.5"
          >
            <WishlistHeartIcon className="h-[20px] w-[22px] shrink-0" />
          </button>

          {/* Account Trigger */}
          <button
            type="button"
            onClick={onAccountClick}
            aria-label="Customer account"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[4px] text-[var(--color-ink-primary)] transition-opacity duration-150 hover:opacity-75 md:h-auto md:w-auto md:py-1.5"
          >
            <UserProfileIcon className="h-[20px] w-[18px] shrink-0" />
          </button>
        </nav>
      </div>

      {/* Collapsible Mobile Search Bar (320px–767px viewports) */}
      {mobileSearchOpen ? (
        <div
          id="storefront-mobile-search"
          className="border-t border-[var(--color-border-hairline)] bg-[var(--color-surface-background)] px-3 py-3 sm:px-6 md:hidden"
        >
          <form
            role="search"
            aria-label="Search fragrances on mobile"
            onSubmit={handleFormSubmit}
            className="relative flex h-[42px] w-full items-center"
          >
            <SearchIcon className="pointer-events-none absolute left-[18px] h-5 w-5 text-[var(--color-ink-muted)]" />
            <input
              type="search"
              name="q"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Search fragrances"
              className="h-full w-full rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-background)] pr-3.5 pl-[46px] text-[15px] font-normal text-[var(--color-ink-primary)] placeholder:text-[var(--color-ink-placeholder)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-elevated)] focus:outline-none"
            />
          </form>
        </div>
      ) : null}
    </header>
  );
}
