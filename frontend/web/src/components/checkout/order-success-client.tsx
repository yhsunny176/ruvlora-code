'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { isFinalOrderStatus, usePollWhileVisible } from '@/hooks/use-poll-while-visible';
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { OrderConfirmationView } from '@/components/checkout/order-confirmation-view';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { trackPurchase } from '@/lib/meta/funnel-events';
import {
  loadOrderReceipt,
  type CheckoutOrderReceipt,
  fetchOrderTracking,
} from '@/lib/checkout-client';

gsap.registerPlugin(useGSAP);

export interface OrderSuccessClientProps {
  orderNumber: string;
}

function OrderConfirmationSkeleton(): React.JSX.Element {
  return (
    <SkeletonRegion
      label="Loading order confirmation"
      className="mx-auto w-full max-w-[1440px] px-3 py-8 sm:px-6 sm:py-10 md:px-8 lg:px-12 lg:py-12 xl:px-20"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.32fr)_minmax(0,0.88fr)] lg:gap-10 xl:gap-12">
        <div className="space-y-4">
          <Skeleton className="h-10 w-64 rounded-[4px]" />
          <Skeleton className="h-6 w-40 rounded-[4px]" />
          <Skeleton className="h-20 w-full rounded-[6px]" />
          <Skeleton className="h-28 w-full rounded-[6px]" />
          <Skeleton className="h-28 w-full rounded-[6px]" />
        </div>
        <Skeleton className="h-[320px] w-full rounded-[8px]" />
      </div>
    </SkeletonRegion>
  );
}

/**
 * Client container for `/order-success/[orderNumber]`: loads the session COD receipt,
 * coordinates clipboard copy & invoice print actions, and applies restrained GSAP entrance motion.
 */
export function OrderSuccessClient({ orderNumber }: OrderSuccessClientProps): React.JSX.Element {
  const router = useRouter();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const copyTimerRef = React.useRef<number | null>(null);

  const [hasMounted, setHasMounted] = React.useState(false);
  const [receipt, setReceipt] = React.useState<CheckoutOrderReceipt | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [liveStatus, setLiveStatus] = React.useState<string | null>(null);
  const trackingToken = receipt?.trackingToken ?? null;
  const status = liveStatus ?? receipt?.status ?? '';

  // Status changes made in the admin show up here within ~10 s, no refresh needed.
  usePollWhileVisible(
    async (signal) => {
      if (!trackingToken) return;
      setLiveStatus((await fetchOrderTracking(orderNumber, trackingToken, signal)).status);
    },
    Boolean(trackingToken) && !isFinalOrderStatus(status),
  );

  React.useEffect(() => {
    setHasMounted(true);
    const saved = loadOrderReceipt(orderNumber);
    setReceipt(saved);
    if (saved) trackPurchase(saved);

    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [orderNumber]);

  useGSAP(
    () => {
      if (!hasMounted) {
        return;
      }

      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const blocks = gsap.utils.toArray<HTMLElement>('[data-order-confirm-reveal]');
        if (blocks.length > 0) {
          gsap.from(blocks, {
            y: MOTION_CONFIG.revealYOffset,
            opacity: 0,
            duration: MOTION_CONFIG.revealDuration,
            stagger: 0.08,
            ease: MOTION_CONFIG.revealEase,
            clearProps: 'transform,opacity',
          });
        }
      });

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [hasMounted] },
  );

  const handleCopyOrderNumber = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted browser contexts
    }
  };

  // Opens the same A4 invoice the admin prints (built from the checkout response).
  const handleDownloadInvoice = (): void => {
    router.push(`/order-success/${encodeURIComponent(orderNumber)}/invoice`);
  };

  if (!hasMounted) {
    return <OrderConfirmationSkeleton />;
  }

  return (
    <div ref={containerRef}>
      <OrderConfirmationView
        orderNumber={orderNumber}
        receipt={receipt && liveStatus ? { ...receipt, status: liveStatus } : receipt}
        copied={copied}
        onCopyOrderNumber={() => void handleCopyOrderNumber()}
        onDownloadInvoice={handleDownloadInvoice}
      />
    </div>
  );
}
