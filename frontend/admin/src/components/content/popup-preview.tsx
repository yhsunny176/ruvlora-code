'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import type { PopupFormValues } from '@/lib/admin-popups-client';
import { cn } from '@/lib/utils';

// Storefront look (frontend/web globals.css); the admin theme has no gold or serif tokens.
// shortcut: hand-copied storefront values, keep in step with the R3.6b popup component.
const STOREFRONT = {
  brand: '#26150e',
  gold: '#ce9933',
};

export type PopupPreviewDevice = 'desktop' | 'mobile';

export interface PopupPreviewProps {
  values: PopupFormValues;
  device: PopupPreviewDevice;
}

/** What shoppers see: the image, in its chosen ratio, centred on any screen; the button under it. */
export function PopupPreview({ values, device }: PopupPreviewProps): React.JSX.Element {
  const mobile = device === 'mobile';
  const image = values.imageUrl;
  const [w, h] = values.aspectRatio.split(':');
  const link = values.ctaLink.trim();
  const cta = values.ctaLabel.trim() || 'Shop Now';

  return (
    <div
      aria-label={`${mobile ? 'Mobile' : 'Desktop'} preview`}
      role="img"
      className={cn(
        'border-strong relative mx-auto overflow-hidden rounded-lg border bg-[#f4f1ec]',
        mobile ? 'aspect-[9/16] w-full max-w-[260px]' : 'aspect-[16/10] w-full',
      )}
      // Size container: the popup box below scales with both frame dimensions.
      style={{ containerType: 'size' }}
    >
      {/* Page behind the popup */}
      <div className="absolute inset-0 space-y-2 p-3 opacity-60" aria-hidden="true">
        <div className="h-3 w-1/3 rounded-sm bg-black/10" />
        <div className="h-24 rounded-sm bg-black/10" />
        <div className="grid grid-cols-3 gap-2">
          <div className="h-16 rounded-sm bg-black/10" />
          <div className="h-16 rounded-sm bg-black/10" />
          <div className="h-16 rounded-sm bg-black/10" />
        </div>
      </div>
      <div className="absolute inset-0 bg-black/45" aria-hidden="true" />

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3">
        <div
          className="relative"
          style={{
            aspectRatio: `${w} / ${h}`,
            width: `min(85cqw, calc(68cqh * ${w} / ${h}))`,
          }}
        >
          {image ? (
            <img src={image} alt="" className="h-full w-full rounded-lg object-cover shadow-xl" />
          ) : (
            <div className="text-muted flex h-full w-full items-center justify-center rounded-lg bg-white text-[10px]">
              No image yet
            </div>
          )}
          <span
            className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/90"
            style={{ color: STOREFRONT.brand }}
            aria-hidden="true"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        </div>
        {link ? (
          <span
            className="rounded-sm px-4 py-1.5 text-[10px] font-semibold tracking-[0.04em] uppercase"
            style={{ backgroundColor: STOREFRONT.gold, color: STOREFRONT.brand }}
          >
            {cta}
          </span>
        ) : null}
      </div>
    </div>
  );
}
