'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface ModalProps {
  title: string;
  description?: React.ReactNode;
  onClose: () => void;
  /** While true, Esc, the backdrop and the close button do nothing (e.g. during an upload). */
  locked?: boolean | undefined;
  footer?: React.ReactNode;
  className?: string | undefined;
  children: React.ReactNode;
}

/**
 * Centered dialog (full screen below 640px) rendered in a portal. Traps focus, closes on Esc,
 * locks page scroll and returns focus to the element that opened it.
 */
export function Modal({
  title,
  description,
  onClose,
  locked = false,
  footer,
  className,
  children,
}: ModalProps): React.JSX.Element {
  const titleId = React.useId();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const lockedRef = React.useRef(locked);
  lockedRef.current = locked;
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  React.useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        if (!lockedRef.current) onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  const dialog = (
    <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-4">
      <div
        className="bg-espresso/50 fixed inset-0"
        aria-hidden="true"
        onClick={() => {
          if (!locked) onClose();
        }}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'border-strong bg-paper shadow-popover relative z-10 flex h-full w-full flex-col overflow-hidden sm:h-auto sm:max-h-[90vh] sm:max-w-2xl sm:rounded-lg sm:border',
          className,
        )}
      >
        <div className="border-ledger bg-linen flex items-start justify-between gap-3 border-b px-5 py-3.5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-espresso truncate text-base font-semibold">
              {title}
            </h2>
            {description ? <div className="text-walnut mt-0.5 text-xs">{description}</div> : null}
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close"
            disabled={locked}
            onClick={onClose}
            className="text-walnut hover:bg-paper hover:text-espresso focus-visible:ring-focus-ring inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer ? (
          <div className="border-ledger flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3.5">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}
