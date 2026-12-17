import { Injectable } from '@nestjs/common';
import { createAtomicOrder, createManualOrder } from './order-placement';
import {
  lookupCustomer,
  searchVariantsForOrder,
  variantsForOrderByIds,
  listAdminOrders,
  getReturnsSummary,
  countNewOrders,
  findOrderStatus,
  getInvoiceData,
  getAdminOrderDetail,
} from './orders-admin.queries';
import {
  transitionOrderStatusAtomic,
  bulkTransitionOrderStatus,
  cancelOrderPlacedBy,
} from './order-status';
import { updateOrderNotes, editOrderDetails, editOrderItems } from './order-edits';
import { trashOrders, restoreOrders, deleteOrdersPermanently, emptyTrash } from './order-trash';

/**
 * Order data access, split by concern: placement, admin reads, status, edits, trash.
 * One injectable entry point so services and tests keep a single dependency.
 */
@Injectable()
export class OrdersRepository {
  readonly createAtomicOrder = createAtomicOrder;
  readonly createManualOrder = createManualOrder;
  readonly lookupCustomer = lookupCustomer;
  readonly searchVariantsForOrder = searchVariantsForOrder;
  readonly variantsForOrderByIds = variantsForOrderByIds;
  readonly listAdminOrders = listAdminOrders;
  readonly getReturnsSummary = getReturnsSummary;
  readonly countNewOrders = countNewOrders;
  readonly findOrderStatus = findOrderStatus;
  readonly getInvoiceData = getInvoiceData;
  readonly getAdminOrderDetail = getAdminOrderDetail;
  readonly transitionOrderStatusAtomic = transitionOrderStatusAtomic;
  readonly bulkTransitionOrderStatus = bulkTransitionOrderStatus;
  readonly cancelOrderPlacedBy = cancelOrderPlacedBy;
  readonly updateOrderNotes = updateOrderNotes;
  readonly editOrderDetails = editOrderDetails;
  readonly editOrderItems = editOrderItems;
  readonly trashOrders = trashOrders;
  readonly restoreOrders = restoreOrders;
  readonly deleteOrdersPermanently = deleteOrdersPermanently;
  readonly emptyTrash = emptyTrash;
}
