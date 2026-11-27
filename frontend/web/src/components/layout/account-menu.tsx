'use client';

import * as React from 'react';
import Link from 'next/link';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import { cn } from '@/lib/utils';

export const PROFILE_PATH = '/profile';

export interface AccountMenuProps {
  /** Opens the dropdown on first render (used for static rendering tests). */
  defaultOpen?: boolean;
  className?: string;
}

/**
 * User profile outline icon matching `ruvlora-design/menu.jpg`.
 */
export function UserProfileIcon({ className }: { className?: string }): React.JSX.Element {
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

export function getFirstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0];
  return first && first.length > 0 ? first : 'Account';
}

const triggerBaseClass =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-[4px] text-[var(--color-ink-primary)] transition-opacity duration-150 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] md:h-auto md:min-w-0 md:py-1.5';

const menuItemClass =
  'flex min-h-11 w-full cursor-pointer items-center rounded-[4px] px-3 text-left text-sm text-[var(--color-ink-primary)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-border-focus)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none';

/**
 * Storefront header account control.
 * Guests get a direct `/login` link; signed-in customers get a disclosure menu with their
 * name, a shortcut to `/profile`, and Sign Out.
 */
export function AccountMenu({
  defaultOpen = false,
  className,
}: AccountMenuProps): React.JSX.Element {
  const { user, signOut } = useStorefrontAuth();
  const [open, setOpen] = React.useState(defaultOpen);
  const [isSigningOut, setIsSigningOut] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuId = React.useId();

  React.useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handlePointerDown = (event: PointerEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) {
    return (
      <Link href="/login" aria-label="Customer account" className={cn(triggerBaseClass, className)}>
        <UserProfileIcon className="h-[20px] w-[18px] shrink-0" />
      </Link>
    );
  }

  const firstName = getFirstName(user.fullName);

  const handleSignOut = async (): Promise<void> => {
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
      setOpen(false);
      if (typeof window !== 'undefined') {
        window.location.assign('/');
      }
    }
  };

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Customer account: ${user.fullName}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(triggerBaseClass, 'cursor-pointer px-1 md:px-0')}
      >
        <UserProfileIcon className="h-[20px] w-[18px] shrink-0" />
        <span className="hidden max-w-[9rem] truncate text-[15px] leading-none tracking-[-0.01em] lg:inline">
          {firstName}
        </span>
      </button>

      {open ? (
        <div
          id={menuId}
          className="absolute top-[calc(100%+10px)] right-0 z-50 w-[min(16rem,calc(100vw-1.5rem))] rounded-[6px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-elevated)] p-1.5 shadow-[0_14px_34px_-18px_rgba(38,21,14,0.22)]"
        >
          <div className="min-w-0 border-b border-[var(--color-border-hairline)] px-3 pt-2 pb-2.5">
            <p className="truncate text-sm font-medium text-[var(--color-ink-brand)]">
              {user.fullName}
            </p>
            <p className="truncate text-xs text-[var(--color-ink-secondary)]">{user.email}</p>
          </div>
          <ul className="pt-1.5">
            <li>
              <Link href={PROFILE_PATH} onClick={() => setOpen(false)} className={menuItemClass}>
                My Profile
              </Link>
            </li>
            <li>
              <button
                type="button"
                disabled={isSigningOut}
                onClick={() => void handleSignOut()}
                className={menuItemClass}
              >
                {isSigningOut ? 'Signing out...' : 'Sign out'}
              </button>
            </li>
          </ul>
        </div>
      ) : null}
    </div>
  );
}
