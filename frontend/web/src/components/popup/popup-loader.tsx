'use client';

import dynamic from 'next/dynamic';
import * as React from 'react';
import type { Popup } from '@/lib/popup-eligibility';

const PopupAd = dynamic(() => import('./popup-ad'), { ssr: false });

/** Loads the popup code only once the browser is idle, so it never competes with LCP. */
export function PopupLoader({ popups }: { popups: Popup[] }): React.JSX.Element | null {
  const [idle, setIdle] = React.useState(false);

  React.useEffect(() => {
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => setIdle(true), { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(() => setIdle(true), 2000); // Safari has no requestIdleCallback
    return () => clearTimeout(timer);
  }, []);

  return idle ? <PopupAd popups={popups} /> : null;
}
