import {
  buildInvoiceView as buildSharedInvoiceView,
  type AdminOrderDetail,
  type InvoiceData,
  type InvoiceView,
} from '@ruvlora/shared';

export {
  formatInvoiceDate,
  invoiceNumberFor,
  type InvoiceLine,
  type InvoiceView,
} from '@ruvlora/shared';

/** The admin order in the shared invoice shape (the storefront gets the same shape from the API). */
export function toInvoiceData(order: AdminOrderDetail): InvoiceData {
  return {
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    deliveryAddress: order.deliveryAddress,
    deliveryCity: order.deliveryCity,
    deliveryDistrict: order.deliveryDistrict,
    deliveryZone: order.zone?.name ?? order.shippingMethod,
    note: order.adminNotes,
    subtotal: order.subtotalAmount,
    discount: order.discountTotal,
    deliveryCharge: order.deliveryCharge,
    total: order.totalAmount,
    items: order.items.map((item) => ({
      productName: item.productName,
      variantLabel: item.variantLabel,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      originalUnitPrice: item.originalUnitPrice,
      totalPrice: item.totalPrice,
      image: item.image,
    })),
  };
}

/** Everything the printed invoice shows, already formatted. */
export function buildInvoiceView(order: AdminOrderDetail): InvoiceView {
  return buildSharedInvoiceView(toInvoiceData(order));
}
