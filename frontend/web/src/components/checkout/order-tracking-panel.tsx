import * as React from 'react';
import { ReceiptText } from 'lucide-react';
import { cn } from '@/lib/utils';

export const TRACKING_STAGES = ['Order Confirmed', 'Processing', 'Shipped', 'Delivered'] as const;

/**
 * Maps an order status string to the active index (0–3) in the 4-stage delivery tracker.
 */
export function getTrackingStepIndex(status: string): number {
  const normalized = status.trim().toLowerCase();
  if (normalized === 'delivered') {
    return 3;
  }
  if (normalized === 'shipped' || normalized === 'in_transit') {
    return 2;
  }
  if (normalized === 'processing' || normalized === 'packed') {
    return 1;
  }
  if (normalized === 'confirmed') {
    return 0;
  }
  // Pending: placed but not yet confirmed by phone, so no step is reached yet.
  return -1;
}

/** Statuses shown as a note instead of the progress steps. */
const STATUS_NOTES: Record<string, string> = {
  pending: 'Waiting for our confirmation call',
  cancelled: 'Order Cancelled',
  returned: 'Order Returned',
};

export interface OrderTrackingPanelProps {
  readonly orderNumber: string;
  readonly formattedDate: string;
  readonly status: string;
  /** Omit to hide the Download Invoice button (My Orders has its own invoice link). */
  readonly onDownloadInvoice?: () => void;
}

/**
 * Right-column Track Orders card matching `ruvlora-design/order confirmation page.jpg`:
 * displays order reference, date, 4-stage delivery progress, and Download Invoice CTA.
 */
export function OrderTrackingPanel({
  orderNumber,
  formattedDate,
  status,
  onDownloadInvoice,
}: OrderTrackingPanelProps): React.JSX.Element {
  const cleanOrderNumber = orderNumber.replace(/^#+/, '');
  const normalized = status.trim().toLowerCase();
  // Cancelled and returned orders show no progress; pending shows a note with no step reached.
  const isCancelled = normalized === 'cancelled' || normalized === 'returned';
  const statusNote = STATUS_NOTES[normalized];
  const activeStepIndex = isCancelled ? -1 : getTrackingStepIndex(status);

  return (
    <aside
      aria-labelledby="track-orders-heading"
      data-order-confirm-reveal
      className="bg-surface-subtle flex h-full flex-col rounded-[8px] p-5 sm:p-7 lg:p-8"
    >
      <h2
        id="track-orders-heading"
        className="text-brand font-sans text-[22px] leading-[1.2] font-bold tracking-[-0.01em] sm:text-[24px]"
      >
        Track Orders
      </h2>
      <p className="text-secondary mt-1.5 font-sans text-[14px] leading-[1.5]">
        Check the Delivery Progress of your order
      </p>

      <div className="border-navbar-border/80 mt-6 rounded-[6px] border p-4 sm:p-5">
        <div className="space-y-1.5 font-sans text-[14px] leading-[1.45]">
          <p className="text-brand font-medium">
            Order No: <span className="font-semibold tabular-nums">#{cleanOrderNumber}</span>
          </p>
          <p className="text-brand font-medium">
            Order Date: <span className="font-normal tabular-nums">{formattedDate}</span>
          </p>
        </div>

        <div role="status" aria-live="polite">
          {statusNote ? (
            <div
              className={cn(
                'bg-surface-elevated mt-4 inline-flex items-center rounded-[4px] border px-3 py-1.5 font-sans text-[12.5px] font-semibold',
                isCancelled
                  ? 'border-badge-discount/30 text-badge-discount'
                  : 'border-navbar-border text-brand',
              )}
            >
              {statusNote}
            </div>
          ) : null}
        </div>

        {/* Mobile (< sm): Vertical 4-step progress list to prevent cramped horizontal labels at 320px */}
        <ol aria-label="Order delivery progress" className="mt-5 flex flex-col sm:hidden">
          {TRACKING_STAGES.map((stage, index) => {
            const isCompletedOrCurrent = !isCancelled && index <= activeStepIndex;
            const isCurrent = !isCancelled && index === activeStepIndex;
            const isLast = index === TRACKING_STAGES.length - 1;

            return (
              <li
                key={stage}
                aria-current={isCurrent ? 'step' : undefined}
                className="relative flex items-start gap-3 pb-5 last:pb-0"
              >
                {!isLast ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute top-6 bottom-0 left-[11px] border-l-2 border-dashed',
                      !isCancelled && index < activeStepIndex
                        ? 'border-status-confirmed/60'
                        : 'border-navbar-border',
                    )}
                  />
                ) : null}
                <span
                  aria-hidden="true"
                  className={cn(
                    'bg-surface-elevated relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2',
                    isCompletedOrCurrent ? 'border-status-confirmed' : 'border-muted',
                  )}
                >
                  <span
                    className={cn(
                      'h-2.5 w-2.5 rounded-full',
                      isCompletedOrCurrent ? 'bg-status-confirmed' : 'bg-muted/70',
                    )}
                  />
                </span>
                <span
                  className={cn(
                    'pt-0.5 font-sans text-[13.5px] leading-[1.3]',
                    isCompletedOrCurrent ? 'text-brand font-medium' : 'text-secondary font-normal',
                  )}
                >
                  {stage}
                </span>
              </li>
            );
          })}
        </ol>

        {/* Desktop & Tablet (sm+): Horizontal 4-node dashed progress bar */}
        <ol aria-label="Order delivery progress" className="mt-6 hidden grid-cols-4 sm:grid">
          {TRACKING_STAGES.map((stage, index) => {
            const isCompletedOrCurrent = !isCancelled && index <= activeStepIndex;
            const isCurrent = !isCancelled && index === activeStepIndex;
            const hasPrev = index > 0;
            const hasNext = index < TRACKING_STAGES.length - 1;

            return (
              <li
                key={stage}
                aria-current={isCurrent ? 'step' : undefined}
                className="flex flex-col items-center text-center"
              >
                <div className="relative flex w-full items-center justify-center">
                  {hasPrev ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute right-1/2 left-0 mr-3 border-t-2 border-dashed',
                        !isCancelled && index <= activeStepIndex
                          ? 'border-status-confirmed/60'
                          : 'border-navbar-border',
                      )}
                    />
                  ) : null}
                  {hasNext ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute right-0 left-1/2 ml-3 border-t-2 border-dashed',
                        !isCancelled && index < activeStepIndex
                          ? 'border-status-confirmed/60'
                          : 'border-navbar-border',
                      )}
                    />
                  ) : null}

                  <span
                    aria-hidden="true"
                    className={cn(
                      'bg-surface-elevated relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2',
                      isCompletedOrCurrent ? 'border-status-confirmed' : 'border-muted',
                    )}
                  >
                    <span
                      className={cn(
                        'h-2.5 w-2.5 rounded-full',
                        isCompletedOrCurrent ? 'bg-status-confirmed' : 'bg-muted/70',
                      )}
                    />
                  </span>
                </div>

                <span
                  className={cn(
                    'mt-2.5 px-1 font-sans text-[12.5px] leading-[1.3] lg:text-[13px]',
                    isCompletedOrCurrent ? 'text-brand font-medium' : 'text-secondary font-normal',
                  )}
                >
                  {stage}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {onDownloadInvoice ? (
        <button
          type="button"
          onClick={onDownloadInvoice}
          className="bg-brand hover:bg-primary text-on-dark ease-editorial focus-visible:outline-focus mt-6 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[6px] px-5 font-sans text-[14.5px] font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none print:hidden"
        >
          <ReceiptText aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
          <span>Download Invoice</span>
        </button>
      ) : null}
    </aside>
  );
}
