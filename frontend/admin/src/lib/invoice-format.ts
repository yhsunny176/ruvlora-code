import {
  buildInvoiceView as buildSharedInvoiceView,
  invoiceDataFromOrder,
  type AdminOrderDetail,
  type InvoiceView,
} from '@ruvlora/shared';

export {
  formatInvoiceDate,
  invoiceNumberFor,
  type InvoiceLine,
  type InvoiceView,
} from '@ruvlora/shared';

/** Everything the printed invoice shows, already formatted. */
export function buildInvoiceView(order: AdminOrderDetail): InvoiceView {
  return buildSharedInvoiceView(invoiceDataFromOrder(order));
}
