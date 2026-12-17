'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import type * as React from 'react';
import './globals.css';

export default function AdminGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element {
  // Server errors (with a digest) are already sent by onRequestError in instrumentation.ts.
  useEffect(() => {
    if (!error.digest) Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-canvas text-espresso flex min-h-screen items-center justify-center bg-[#f8f5f0] px-4 py-12 font-sans text-[#26150e] antialiased">
        <main className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#c6b9a3] bg-[#fcfbf8] shadow-[0_2px_8px_rgba(38,21,14,0.06)]">
          <div className="flex items-center justify-between border-b border-[#ded5c5] bg-[#f1ece2] px-5 py-3.5">
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={126}
              height={27}
              className="h-6 w-auto"
            />
            <span className="rounded-[4px] border border-[#e09c98] bg-[#fae6e4] px-2 py-0.5 font-mono text-xs font-semibold text-[#8f1d18]">
              FAULT
            </span>
          </div>

          <div className="space-y-4 p-6">
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#26150e]">
                Operations desk unavailable
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5e4d44]">
                A rendering error occurred in the workspace shell. Retry the request or reload the
                Operations Desk.
              </p>
            </div>

            {error.digest ? (
              <div className="rounded-[4px] border border-[#ded5c5] bg-[#f8f5f0] px-3 py-2 font-mono text-xs text-[#7c6a5e]">
                Ref: {error.digest}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => reset()}
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-[6px] border border-[#7d470c] bg-[#9a5b13] px-3.5 text-sm font-medium text-[#fcfbf8] transition-colors duration-150 hover:bg-[#7d470c]"
              >
                Retry
              </button>
              <a
                href="/"
                className="inline-flex h-9 items-center justify-center rounded-[6px] border border-[#c6b9a3] bg-[#fcfbf8] px-3.5 text-sm font-medium text-[#26150e] transition-colors duration-150 hover:bg-[#f1ece2]"
              >
                Reload Operations Desk
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
