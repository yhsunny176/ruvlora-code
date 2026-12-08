import { OrderStatusEnum, orderStatusHoldsStock, type OrderStatus } from '@ruvlora/shared';
import { ORDER_STATUS_LABELS } from './order-list-format';

export interface StatusChangeOption {
  status: OrderStatus;
  label: string;
  /** Moving here puts the items back into stock (active order -> cancelled/returned). */
  restocks: boolean;
  /** Moving here takes the items from stock again (cancelled/returned -> active). */
  reopens: boolean;
  /** The admin must type why (cancel/return; no default note). */
  reasonRequired: boolean;
  /** Pre-filled note for routine steps; the admin can edit or clear it. */
  defaultNote: string;
}

const NEEDS_REASON: ReadonlySet<OrderStatus> = new Set(['cancelled', 'returned']);

const DEFAULT_NOTES: Partial<Record<OrderStatus, string>> = {
  confirmed: 'Confirmed with the customer by phone',
  processing: 'Packing the order',
  shipped: 'Handed to the courier',
  delivered: 'Delivered and cash collected',
};

/**
 * Statuses an order can move to: every status except its current one (owner decision
 * 2026-12-08). Pass `null` for several orders with mixed statuses (all 7 are offered; the
 * stock flags are then decided per order by the API).
 */
export function statusChangeOptions(current: string | null): StatusChangeOption[] {
  const held = current === null ? true : orderStatusHoldsStock(current);
  return OrderStatusEnum.options
    .filter((status) => status !== current)
    .map((status) => {
      const holds = orderStatusHoldsStock(status);
      return {
        status,
        label: ORDER_STATUS_LABELS[status],
        restocks: held && !holds,
        reopens: current !== null && !held && holds,
        reasonRequired: NEEDS_REASON.has(status),
        defaultNote: DEFAULT_NOTES[status] ?? '',
      };
    });
}

/** Error message for the note field, or null when it is fine (blank = default note). */
export function validateStatusNote(target: OrderStatus, note: string): string | null {
  const trimmed = note.trim();
  if (trimmed.length > 500) return 'Keep the note under 500 characters.';
  if (!NEEDS_REASON.has(target) || trimmed.length >= 2) return null;
  return target === 'cancelled'
    ? 'Enter a reason for cancelling.'
    : 'Enter a reason for the return.';
}

const plural = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`;

/** Toast for a bulk status change: how many moved, and why any were skipped. */
export function bulkStatusToast(
  status: OrderStatus,
  result: { done: readonly unknown[]; skipped: ReadonlyArray<{ reason: string }> },
): { kind: 'success' | 'warning' | 'error'; message: string } {
  const label = ORDER_STATUS_LABELS[status];
  const reasons = result.skipped.map((s) => s.reason).join('; ');
  if (result.done.length === 0) {
    return { kind: 'error', message: `No orders changed: ${reasons}` };
  }
  if (result.skipped.length === 0) {
    return { kind: 'success', message: `${plural(result.done.length)} marked as ${label}.` };
  }
  return {
    kind: 'warning',
    message: `${plural(result.done.length)} marked as ${label}, ${result.skipped.length} skipped: ${reasons}`,
  };
}
