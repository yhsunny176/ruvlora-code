'use client';

import * as React from 'react';

/** How often an open order page asks for a new status. */
export const LIVE_STATUS_INTERVAL_MS = 10_000;

/** Statuses that never change again, so polling can stop. */
export function isFinalOrderStatus(status: string): boolean {
  return status === 'delivered' || status === 'cancelled' || status === 'returned';
}

/**
 * Runs `poll` once right away, then every `intervalMs` while the tab is visible, and again when the
 * customer comes back to the tab. Errors are ignored (the page keeps the last known status). The previous
 * request is aborted before a new one starts.
 */
export function usePollWhileVisible(
  poll: (signal: AbortSignal) => Promise<unknown>,
  enabled: boolean,
  intervalMs = LIVE_STATUS_INTERVAL_MS,
): void {
  const pollRef = React.useRef(poll);
  React.useEffect(() => {
    pollRef.current = poll;
  });

  React.useEffect(() => {
    if (!enabled) return;
    let controller: AbortController | null = null;
    const run = (): void => {
      if (document.visibilityState !== 'visible') return;
      controller?.abort();
      controller = new AbortController();
      pollRef.current(controller.signal).catch(() => undefined);
    };
    run();
    const id = window.setInterval(run, intervalMs);
    document.addEventListener('visibilitychange', run);
    window.addEventListener('focus', run);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('focus', run);
      controller?.abort();
    };
  }, [enabled, intervalMs]);
}
