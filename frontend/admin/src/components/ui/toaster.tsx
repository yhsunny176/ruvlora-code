'use client';

import { Toaster as SonnerToaster } from 'sonner';

/** App-wide toast outlet. Trigger toasts with `toast` from `sonner`. */
export function Toaster(): React.JSX.Element {
  return (
    <SonnerToaster
      position="top-right"
      closeButton
      duration={5000}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full items-start gap-3 rounded-lg border px-4 py-3 font-sans text-sm shadow-popover',
          default: 'border-ledger bg-elevated text-espresso',
          success: 'border-status-success-border bg-status-success-bg text-status-success-ink',
          error: 'border-status-danger-border bg-status-danger-bg text-status-danger-ink',
          warning: 'border-status-warning-border bg-status-warning-bg text-status-warning-ink',
          info: 'border-status-info-border bg-status-info-bg text-status-info-ink',
          title: 'font-semibold',
          description: 'mt-0.5 opacity-90',
          icon: 'mt-0.5 shrink-0',
          actionButton:
            'ml-auto shrink-0 cursor-pointer rounded-md bg-espresso px-2.5 py-1 text-xs font-semibold text-paper',
          closeButton:
            'absolute top-0 right-0 flex h-5 w-5 translate-x-1/3 -translate-y-1/3 cursor-pointer items-center justify-center rounded-full border border-ledger bg-elevated text-walnut hover:text-espresso',
        },
      }}
    />
  );
}
