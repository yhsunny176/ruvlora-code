'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Check, MoreHorizontal, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OrderMenuItem {
  label: string;
  icon: LucideIcon;
  /** Opens in a new tab when set; otherwise `onSelect` runs. */
  href?: string | undefined;
  /** Admin page to open in the same tab (e.g. the edit page). */
  to?: string | undefined;
  onSelect?: (() => void) | undefined;
  danger?: boolean | undefined;
  /** Current choice (e.g. the order's status): shown with a tick and not selectable. */
  current?: boolean | undefined;
  /** Small colour dot before the label instead of the icon. */
  dotClassName?: string | undefined;
}

/**
 * "⋯" actions for one order. The menu renders in a portal with fixed positioning so the
 * table's scroll container never clips it.
 */
export function OrderRowMenu({
  label,
  items,
  className,
  trigger,
  triggerClassName,
  side = 'bottom',
  align = 'right',
  heading,
}: {
  /** Accessible name, e.g. "More actions for RL-…". */
  label: string;
  items: readonly OrderMenuItem[];
  className?: string | undefined;
  /** Button content; defaults to the "⋯" icon. */
  trigger?: React.ReactNode;
  /** Replaces the default icon-button classes when a custom trigger is used. */
  triggerClassName?: string | undefined;
  /** `top` opens the menu above the button (e.g. from the bottom bulk bar). */
  side?: 'top' | 'bottom' | undefined;
  /** Which button edge the menu lines up with. */
  align?: 'left' | 'right' | undefined;
  /** Optional small title at the top of the menu. */
  heading?: string | undefined;
}): React.JSX.Element {
  const [open, setOpen] = React.useState(false);
  const [position, setPosition] = React.useState<React.CSSProperties | null>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const menuId = React.useId();

  const close = React.useCallback((focusButton = false) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }, []);

  const toggle = (): void => {
    if (open) return close();
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      setPosition({
        ...(side === 'top'
          ? { bottom: window.innerHeight - rect.top + 4 }
          : { top: rect.bottom + 4 }),
        ...(align === 'left' ? { left: rect.left } : { right: window.innerWidth - rect.right }),
      });
    }
    setOpen(true);
  };

  React.useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus();
    const onPointer = (event: PointerEvent): void => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    const onScroll = (): void => close();
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open, close]);

  const onMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const entries = [
      ...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ??
        []),
    ];
    const index = entries.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      entries[(index + 1) % entries.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      entries[(index - 1 + entries.length) % entries.length]?.focus();
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      close(true);
    }
  };

  const itemClass = (danger?: boolean) =>
    cn(
      'flex w-full cursor-pointer items-center gap-2.5 rounded-sm px-3 py-2 text-left text-sm focus-visible:outline-none',
      danger
        ? 'text-status-danger-ink hover:bg-status-danger-bg focus-visible:bg-status-danger-bg'
        : 'text-espresso hover:bg-linen focus-visible:bg-linen',
    );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggle}
        className={cn(
          triggerClassName ??
            'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none',
          className,
        )}
      >
        {trigger ?? <MoreHorizontal className="h-4 w-4" aria-hidden="true" />}
      </button>
      {open && position
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={label}
              onKeyDown={onMenuKeyDown}
              style={position}
              className="border-strong bg-paper fixed z-50 min-w-44 rounded-md border p-1 shadow-lg"
            >
              {heading ? (
                <p className="text-muted px-3 pt-1.5 pb-1 text-xs font-medium">{heading}</p>
              ) : null}
              {items.map((item) => {
                const Icon = item.icon;
                const lead = item.dotClassName ? (
                  <span
                    className={cn('h-2 w-2 shrink-0 rounded-full', item.dotClassName)}
                    aria-hidden="true"
                  />
                ) : (
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                );
                return item.to ? (
                  <Link
                    key={item.label}
                    role="menuitem"
                    href={item.to}
                    onClick={() => close()}
                    className={itemClass(item.danger)}
                  >
                    {lead}
                    {item.label}
                  </Link>
                ) : item.href ? (
                  <a
                    key={item.label}
                    role="menuitem"
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => close()}
                    className={itemClass(item.danger)}
                  >
                    {lead}
                    {item.label}
                  </a>
                ) : (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    disabled={item.current}
                    aria-current={item.current ? 'true' : undefined}
                    onClick={() => {
                      close();
                      item.onSelect?.();
                    }}
                    className={cn(
                      itemClass(item.danger),
                      item.current && 'text-muted cursor-default hover:bg-transparent',
                    )}
                  >
                    {lead}
                    {item.label}
                    {item.current ? (
                      <Check className="ml-auto h-4 w-4 shrink-0" aria-label="Current" />
                    ) : null}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
