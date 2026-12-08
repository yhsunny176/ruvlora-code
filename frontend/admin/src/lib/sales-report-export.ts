import {
  salesPeriodLabel,
  type SalesOrderRow,
  type SalesOrdersReport,
  type SalesPeriod,
} from '@ruvlora/shared';
import {
  getSalesOrders,
  salesTableParams,
  type SalesOrdersParams,
  type SalesTableState,
} from '@/lib/admin-reports-client';
import { ORDER_SOURCE_LABELS, ORDER_STATUS_LABELS } from '@/lib/order-list-format';
import { exportRows, type ProductExportFormat } from '@/lib/product-export';
import type { ProductExportRow } from '@/lib/product-list-format';
import { formatBdt } from '@/lib/utils';

/** Most orders one export loads (50 requests of 100). */
export const SALES_EXPORT_MAX_ROWS = 5000;
const EXPORT_PAGE_SIZE = 100;

type Totals = SalesOrdersReport['totals'];
/** Plain numbers for CSV/Excel (summable), "৳1,234" text for the PDF. */
export type ExportMoney = 'number' | 'text';

const dhakaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Dhaka',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const dhakaTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const lineText = (line: SalesOrderRow['items'][number]): string =>
  `${line.productName} ${line.variantLabel ?? `${line.volumeMl} ml`} × ${line.quantity}`;

/** One row per order (keys = column headers), then a Totals row from the API's period totals. */
export function salesOrderExportRows(
  items: readonly SalesOrderRow[],
  totals: Totals,
  money: ExportMoney,
): ProductExportRow[] {
  const tk = (amount: number): string | number => (money === 'text' ? formatBdt(amount) : amount);
  const rows: ProductExportRow[] = items.map((order) => {
    const at = new Date(order.createdAt);
    return {
      Date: dhakaDate.format(at),
      Time: dhakaTime.format(at).toLowerCase(),
      'Order ID': order.orderNumber,
      Customer: order.customerName,
      Phone: order.customerPhone,
      District: order.district ?? '',
      Zone: order.zoneName ?? '',
      Products: order.items.map(lineText).join('; '),
      Units: order.units,
      Subtotal: tk(order.subtotal),
      Coupon: order.couponCode ?? '',
      'Order discount': tk(order.orderDiscount),
      Markdown: tk(order.markdownDiscount),
      Delivery: tk(order.deliveryCharge),
      Total: tk(order.total),
      Status: ORDER_STATUS_LABELS[order.status],
      Source: ORDER_SOURCE_LABELS[order.source],
    };
  });
  rows.push({
    Date: 'Totals',
    Time: '',
    'Order ID': `${totals.orders} ${totals.orders === 1 ? 'order' : 'orders'}`,
    Customer: '',
    Phone: '',
    District: '',
    Zone: '',
    Products: '',
    Units: totals.units,
    Subtotal: tk(totals.subtotal),
    Coupon: '',
    'Order discount': tk(totals.orderDiscount),
    Markdown: tk(totals.markdownDiscount),
    Delivery: tk(totals.deliveryCharge),
    Total: tk(totals.total),
    Status: '',
    Source: '',
  });
  return rows;
}

/** The Excel Summary sheet: period, statuses included and the period totals. */
export function salesSummaryRows(
  period: SalesPeriod,
  report: Pick<SalesOrdersReport, 'statuses' | 'totals'>,
): ProductExportRow[] {
  const { totals } = report;
  return [
    { Field: 'Period', Value: salesPeriodLabel(period) },
    { Field: 'From', Value: period.from },
    { Field: 'To', Value: period.to },
    { Field: 'Statuses', Value: report.statuses.map((s) => ORDER_STATUS_LABELS[s]).join(', ') },
    { Field: 'Orders', Value: totals.orders },
    { Field: 'Units', Value: totals.units },
    { Field: 'Subtotal', Value: totals.subtotal },
    { Field: 'Order discount', Value: totals.orderDiscount },
    { Field: 'Markdown', Value: totals.markdownDiscount },
    { Field: 'Delivery', Value: totals.deliveryCharge },
    { Field: 'Total', Value: totals.total },
  ];
}

/** "ruvlora-sales-2026-12-05", "ruvlora-sales-2026-11-28_2026-12-04", "ruvlora-sales-2026-12". */
export function salesExportFilename(period: SalesPeriod): string {
  if (period.kind === 'month') return `ruvlora-sales-${period.from.slice(0, 7)}`;
  if (period.from === period.to) return `ruvlora-sales-${period.from}`;
  return `ruvlora-sales-${period.from}_${period.to}`;
}

export interface AllSalesOrders {
  items: SalesOrderRow[];
  /** First page: carries the period totals and statuses. */
  report: SalesOrdersReport;
  /** Orders matching the filters (may exceed `items.length` when truncated). */
  total: number;
  truncated: boolean;
}

/** Loads every page (100 per request) for the same filters, up to SALES_EXPORT_MAX_ROWS. */
export async function fetchAllSalesOrders(
  params: SalesOrdersParams,
  fetchPage: (params: SalesOrdersParams) => Promise<SalesOrdersReport> = getSalesOrders,
): Promise<AllSalesOrders> {
  const first = await fetchPage({ ...params, page: 1, limit: EXPORT_PAGE_SIZE });
  const items = [...first.items];
  const lastPage = Math.min(first.meta.totalPages, SALES_EXPORT_MAX_ROWS / EXPORT_PAGE_SIZE);
  for (let page = 2; page <= lastPage; page += 1) {
    const next = await fetchPage({ ...params, page, limit: EXPORT_PAGE_SIZE });
    items.push(...next.items);
  }
  const capped = items.slice(0, SALES_EXPORT_MAX_ROWS);
  return {
    items: capped,
    report: first,
    total: first.meta.total,
    truncated: first.meta.total > capped.length,
  };
}

export interface SalesExportResult {
  exported: number;
  total: number;
  truncated: boolean;
}

/** Downloads every order matching the period and the table's tab, search and filters. */
export async function exportSalesOrders(
  period: SalesPeriod,
  table: SalesTableState,
  format: ProductExportFormat,
): Promise<SalesExportResult> {
  const all = await fetchAllSalesOrders(salesTableParams(period, table));
  const result = { exported: all.items.length, total: all.total, truncated: all.truncated };
  if (all.items.length === 0) return result;

  const label = salesPeriodLabel(period);
  await exportRows(
    salesOrderExportRows(all.items, all.report.totals, format === 'pdf' ? 'text' : 'number'),
    format,
    {
      filename: salesExportFilename(period),
      title: `Ruvlora sales · ${label}`,
      sheet: 'Orders',
      extraSheets: [{ name: 'Summary', rows: salesSummaryRows(period, all.report) }],
    },
  );
  return result;
}
