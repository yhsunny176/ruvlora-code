import { nextOrderStatuses, type OrderStatus } from '@ruvlora/shared';
import { ORDER_STATUS_LABELS } from './order-list-format';

export interface StatusChangeOption {
  status: OrderStatus;
  label: string;
  /** Cancel/return put the items back into stock. */
  restocks: boolean;
  /** The admin must type why (no default note). */
  reasonRequired: boolean;
  /** Pre-filled note for routine steps; the admin can edit it. */
  defaultNote: string;
}

const RESTOCKING: ReadonlySet<OrderStatus> = new Set(['cancelled', 'returned']);

const DEFAULT_NOTES: Partial<Record<OrderStatus, string>> = {
  confirmed: 'Confirmed with the customer by phone',
  shipped: 'Handed to the courier',
  delivered: 'Delivered and cash collected',
};

/** The next statuses this order can move to (same map as the API). */
export function statusChangeOptions(current: string): StatusChangeOption[] {
  return nextOrderStatuses(current).map((status) => ({
    status,
    label: ORDER_STATUS_LABELS[status],
    restocks: RESTOCKING.has(status),
    reasonRequired: RESTOCKING.has(status),
    defaultNote: DEFAULT_NOTES[status] ?? '',
  }));
}

/** Error message for the note field, or null when it is fine (API: 2–500 characters). */
export function validateStatusNote(target: OrderStatus, note: string): string | null {
  const trimmed = note.trim();
  if (trimmed.length > 500) return 'Keep the note under 500 characters.';
  if (trimmed.length >= 2) return null;
  if (target === 'cancelled') return 'Enter a reason for cancelling.';
  if (target === 'returned') return 'Enter a reason for the return.';
  return 'Add a short note (2+ characters).';
}
