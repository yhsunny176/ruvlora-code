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
  serif: "'Instrument Serif', Georgia, 'Times New Roman', serif",
};

export type PopupPreviewDevice = 'desktop' | 'mobile';

export interface PopupPreviewProps {
  values: PopupFormValues;
  device: PopupPreviewDevice;
}

/** What shoppers see: a centred card ≤ 560 px on desktop, a bottom sheet ≤ 40 % tall on phones. */
export function PopupPreview({ values, device }: PopupPreviewProps): React.JSX.Element {
  const mobile = device === 'mobile';
  const image = (mobile && values.mobileImageUrl) || values.desktopImageUrl;
  const headline = values.headline.trim();
  const text = values.text.trim();
  const cta = values.ctaLabel.trim();
  const coupon = values.couponCode.trim();

  return (
    <div
      aria-label={`${mobile ? 'Mobile' : 'Desktop'} preview`}
      role="img"
      className={cn(
        'border-strong relative mx-auto overflow-hidden rounded-lg border bg-[#f4f1ec]',
        mobile ? 'aspect-[9/16] w-full max-w-[260px]' : 'aspect-[16/10] w-full',
      )}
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

      <div
        className={cn(
          'absolute flex overflow-hidden bg-white shadow-xl',
          mobile
            ? 'inset-x-0 bottom-0 max-h-[40%] flex-row rounded-t-xl'
            : 'top-1/2 left-1/2 w-[70%] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-row rounded-lg',
        )}
      >
        <span
          className="absolute top-1.5 right-1.5 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/90"
          style={{ color: STOREFRONT.brand }}
          aria-hidden="true"
        >
          <X className="h-3.5 w-3.5" />
        </span>
        {image ? (
          <img
            src={image}
            alt=""
            className={cn('shrink-0 object-cover', mobile ? 'w-2/5' : 'aspect-[3/2] w-1/2')}
          />
        ) : (
          <div
            className={cn(
              'text-muted flex shrink-0 items-center justify-center bg-black/5 text-[10px]',
              mobile ? 'w-2/5' : 'aspect-[3/2] w-1/2',
            )}
          >
            No image yet
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-3">
          {headline ? (
            <p
              className={cn('leading-tight', mobile ? 'text-base' : 'text-xl')}
              style={{ color: STOREFRONT.brand, fontFamily: STOREFRONT.serif }}
            >
              {headline}
            </p>
          ) : null}
          {text ? <p className="line-clamp-3 text-[10px] text-[#6e6d68]">{text}</p> : null}
          {coupon ? (
            <p
              className="self-start rounded-sm border border-dashed px-1.5 py-0.5 font-mono text-[10px] font-semibold"
              style={{ borderColor: STOREFRONT.gold, color: STOREFRONT.brand }}
            >
              {coupon}
            </p>
          ) : null}
          {cta ? (
            <span
              className="mt-1 self-start rounded-sm px-3 py-1 text-[10px] font-semibold text-white"
              style={{ backgroundColor: STOREFRONT.gold }}
            >
              {cta}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
