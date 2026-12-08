import {
  DashboardSummarySchema,
  type AdminOrderListItem,
  type DashboardRange,
  type DashboardSummary,
  type OrderStatus,
} from '@ruvlora/shared';
import { ORDER_SOURCE_LABELS, ORDER_STATUS_LABELS } from './order-list-format';
import { adminApiFetch } from './query-client';

export const dashboardKeys = {
  all: ['admin', 'dashboard'] as const,
  summary: (range: DashboardRange) => ['admin', 'dashboard', 'summary', range] as const,
};

export async function getDashboardSummary(range: DashboardRange): Promise<DashboardSummary> {
  const data = await adminApiFetch<unknown>(`/admin/dashboard/summary?range=${range}`);
  const parsed = DashboardSummarySchema.safeParse(data);
  if (parsed.success) return parsed.data;
  throw new Error('The server sent the dashboard figures in an unexpected format.');
}

/** Order Overview tabs, in the order an order moves through them. */
export const DASHBOARD_ORDER_TABS: ReadonlyArray<{ status: OrderStatus; label: string }> = [
  { status: 'pending', label: 'Pending' },
  { status: 'confirmed', label: 'Order Confirmed' },
  { status: 'processing', label: 'Processing' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'delivered', label: 'Delivered' },
  { status: 'cancelled', label: 'Cancelled' },
];

/** "42m", "18h", "3d": how long the oldest pending order has waited. */
export function formatPendingAge(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(1, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

const dashDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
  timeZone: 'Asia/Dhaka',
});

/** "05/12/26" (day/month/year, Bangladesh time). */
export function formatDashDate(iso: string): string {
  return dashDateFormatter.format(new Date(iso));
}

/** Rows for the dashboard "Download Reports" files (same columns as the table). */
export function dashboardOrderExportRows(
  items: readonly AdminOrderListItem[],
): Array<Record<string, string | number>> {
  return items.map((order) => ({
    'Order ID': order.orderNumber,
    Date: formatDashDate(order.createdAt),
    Name: order.customerName,
    Phone: order.customerPhone,
    'Order Method': ORDER_SOURCE_LABELS[order.source],
    Status: ORDER_STATUS_LABELS[order.status],
    'Total (BDT)': order.totalAmount,
  }));
}
