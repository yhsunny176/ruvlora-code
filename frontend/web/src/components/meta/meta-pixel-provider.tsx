'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { trackMetaEvent } from '@/lib/meta/pixel-client';

/** Fires one deduplicated PageView per path. Renders nothing; the Pixel loads on first event. */
export function MetaPixelProvider(): null {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    // The ref survives Strict Mode's double effect run, so dev does not fire twice.
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    trackMetaEvent('PageView');
  }, [pathname]);

  return null;
}
