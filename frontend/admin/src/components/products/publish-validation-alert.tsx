'use client';

import * as React from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { useProductWorkspace } from '@/components/products/product-workspace-provider';

export function ProductWorkspaceFeedback(): React.JSX.Element | null {
  const { toastMessage, errorBanner, publishErrors, clearFeedback, goToTab } =
    useProductWorkspace();

  if (!toastMessage && !errorBanner && publishErrors.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="border-status-success-border bg-status-success-bg text-status-success-ink flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-sm"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toastMessage}</span>
          </span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={clearFeedback}
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {errorBanner || publishErrors.length > 0 ? (
        <div
          role="alert"
          className="border-status-danger-border bg-status-danger-bg text-status-danger-ink space-y-3 rounded-md border px-4 py-3 text-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 font-medium">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss warning"
              onClick={clearFeedback}
              className="cursor-pointer opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {publishErrors.length > 0 ? (
            <div className="grid grid-cols-1 gap-2.5 pt-1 md:grid-cols-2">
              {publishErrors.map((group) => (
                <div
                  key={group.tabId}
                  className="border-status-danger-border bg-paper text-espresso rounded-md border p-3 text-xs"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="font-semibold">{group.tabLabel}</span>
                    <button
                      type="button"
                      onClick={() => goToTab(group.tabId)}
                      className="text-btn-blue cursor-pointer font-medium hover:underline"
                    >
                      Fix in {group.tabLabel} →
                    </button>
                  </div>
                  <ul className="text-status-danger-ink list-disc space-y-0.5 pl-4">
                    {group.messages.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
