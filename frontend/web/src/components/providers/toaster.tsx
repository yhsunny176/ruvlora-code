'use client';

import { Toaster as SonnerToaster } from 'sonner';

/** App-wide toast outlet. Trigger toasts with `toast` from `sonner`. */
export function Toaster(): React.JSX.Element {
  return (
    <SonnerToaster
      position="top-center"
      closeButton
      duration={5000}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full items-start gap-3 rounded border border-hairline bg-surface-elevated px-4 py-3 font-sans text-sm text-primary shadow-lg',
          title: 'font-semibold text-brand',
          description: 'mt-0.5 text-secondary',
          icon: 'mt-0.5 shrink-0',
          success: '[&_[data-icon]]:text-status-confirmed',
          error: '[&_[data-icon]]:text-badge-discount',
          warning: '[&_[data-icon]]:text-accent-gold',
          info: '[&_[data-icon]]:text-brand',
          actionButton:
            'ml-auto shrink-0 rounded bg-brand px-3 py-1 text-xs font-semibold text-on-dark',
          closeButton:
            'absolute top-0 right-0 flex h-5 w-5 translate-x-1/3 -translate-y-1/3 cursor-pointer items-center justify-center rounded-full border border-hairline bg-surface-elevated text-secondary hover:text-brand',
        },
      }}
    />
  );
}
