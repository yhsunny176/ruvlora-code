'use client';

import * as React from 'react';

export interface ImageReadyBindings {
  ref: (img: HTMLImageElement | null) => void;
  onLoad: () => void;
  onError: () => void;
}

/**
 * Tracks whether the `<img>` for `src` has finished (loaded or failed), so a skeleton can
 * cover it until then. Covers images that finished before hydration (cache, eager LCP) via
 * `img.complete`, and resets when `src` changes (gallery thumbnails).
 */
export function useImageReady(src: string): { ready: boolean; bind: ImageReadyBindings } {
  const [doneSrc, setDoneSrc] = React.useState<string | null>(null);
  const markDone = React.useCallback(() => setDoneSrc(src), [src]);

  const ref = React.useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete) setDoneSrc(src);
    },
    [src],
  );

  return {
    ready: doneSrc === src,
    bind: { ref, onLoad: markDone, onError: markDone },
  };
}
