import { Injectable, ConflictException, ForbiddenException, Logger } from '@nestjs/common';
import { OrdersRepository } from './orders.repository';
import { AntiFraudService } from './anti-fraud.service';
import { FraudCheckService } from '../fraud-check/fraud-check.service';
import { searchOrderCustomers } from './customer-search.query';
import { isValidOrderTransition } from '@ruvlora/shared';
import type {
  AdminManualOrder,
  AdminOrderBulkStatus,
  AdminOrderEditDetails,
  AdminOrderEditItems,
  AdminOrderListQuery,
  AdminOrderNotes,
  AdminReturnsSummaryQuery,
  ManualOrderSource,
  UpdateOrderStatusDto,
} from '@ruvlora/shared';
import { formatDhakaDateTime } from './dhaka-time';

const SOURCE_LABELS: Record<ManualOrderSource, string> = {
  phone: 'Phone',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  instagram: 'Instagram',
  walk_in: 'Walk-in',
  other: 'Other',
};

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly ordersRepository: OrdersRepository,
    private readonly antiFraudService: AntiFraudService,
    private readonly fraudCheckService: FraudCheckService,
  ) {}

  /** Any status can move to any other (shared rule, owner decision 2026-12-08). */
  isValidTransition(fromStatus: string, toStatus: string): boolean {
    return isValidOrderTransition(fromStatus, toStatus);
  }

  /** 409: same status again (so a cancel/return never restocks twice) or an unknown status. */
  validateTransition(fromStatus: string, toStatus: string): void {
    if (fromStatus === toStatus) {
      throw new ConflictException(
        `This order is already '${toStatus}'. Refresh to see its current status.`,
      );
    }
    if (!this.isValidTransition(fromStatus, toStatus)) {
      throw new ConflictException(`Order cannot move from '${fromStatus}' to '${toStatus}'.`);
    }
  }

  async listAdminOrders(query: AdminOrderListQuery) {
    const settings = await this.fraudCheckService.getSettings();
    const list = await this.ordersRepository.listAdminOrders(query, settings);
    if (query.view !== 'trash') {
      // Catch-up for stuck checks; not awaited so it never slows or fails the list.
      this.fraudCheckService
        .requeueStale(list.items.map((item) => item.id))
        .catch((error: unknown) =>
          this.logger.error(`Fraud check re-queue failed: ${String(error)}`),
        );
    }
    return list;
  }

  async getReturnsSummary(query: AdminReturnsSummaryQuery) {
    return this.ordersRepository.getReturnsSummary(query);
  }

  /** Storefront orders since the admin's last look; `since` is an ISO timestamp. */
  async countNewOrders(since: string | undefined) {
    return this.ordersRepository.countNewOrders(since ? new Date(since) : undefined);
  }

  async getOrderById(orderId: string) {
    return this.ordersRepository.getAdminOrderDetail(
      orderId,
      await this.fraudCheckService.getSettings(),
    );
  }

  async updateOrderNotes(orderId: string, notes: AdminOrderNotes) {
    return this.ordersRepository.updateOrderNotes(orderId, notes);
  }

  async updateOrderStatus(orderId: string, dto: UpdateOrderStatusDto, adminUserId: string) {
    return this.ordersRepository.transitionOrderStatusAtomic(
      orderId,
      dto,
      adminUserId,
      (fromStatus, toStatus) => this.validateTransition(fromStatus, toStatus),
    );
  }

  /** Several orders to one status; each order on its own, skipped ones come back with a reason. */
  async bulkUpdateOrderStatus(input: AdminOrderBulkStatus, adminUserId: string) {
    return this.ordersRepository.bulkTransitionOrderStatus(input, adminUserId);
  }

  /**
   * Order taken by an admin. A blocklisted phone is refused unless the owner gives a reason
   * (owner decision 2026-11-30); the reason is kept in the order history.
   */
  async createManualOrder(input: AdminManualOrder, admin: { id: string; role: string }) {
    let historyNote = `Created manually (${SOURCE_LABELS[input.source]} order)`;

    const blocked = await this.antiFraudService.findBlockedPhone(input.customerPhone);
    if (blocked) {
      if (admin.role !== 'owner') {
        throw new ForbiddenException(
          `This phone number is blocked (${blocked.reason}). Only the owner can place an order for it.`,
        );
      }
      if (!input.blocklistOverrideReason) {
        throw new ForbiddenException(
          `This phone number is blocked (${blocked.reason}). Add an override reason to place the order anyway.`,
        );
      }
      historyNote += `. Blocklist override: ${input.blocklistOverrideReason}`;
    }
    if (input.orderDate) {
      historyNote += `. Order date set to ${formatDhakaDateTime(new Date(input.orderDate))}`;
    }

    const order = await this.ordersRepository.createManualOrder(input, {
      adminId: admin.id,
      historyNote,
    });
    // Runs after the response; scheduleForOrder never throws.
    this.fraudCheckService.scheduleForOrder(order.orderId);
    return order;
  }

  /** Customer, delivery and notes (any status, not in trash). */
  async editOrderDetails(orderId: string, input: AdminOrderEditDetails, adminId: string) {
    return this.ordersRepository.editOrderDetails(orderId, input, adminId);
  }

  /** Products, extra discount and delivery charge (Pending/Confirmed/Processing only). */
  async editOrderItems(orderId: string, input: AdminOrderEditItems, adminId: string) {
    return this.ordersRepository.editOrderItems(orderId, input, adminId);
  }

  /** Move to trash (active orders are cancelled and restocked first). */
  async trashOrders(ids: readonly string[], adminId: string) {
    return this.ordersRepository.trashOrders(ids, adminId);
  }

  async restoreOrders(ids: readonly string[], adminId: string) {
    return this.ordersRepository.restoreOrders(ids, adminId);
  }

  /** Only orders already in the trash can be deleted for good. */
  async deleteOrdersPermanently(ids: readonly string[]) {
    return this.ordersRepository.deleteOrdersPermanently(ids);
  }

  async emptyTrash() {
    return this.ordersRepository.emptyTrash();
  }

  async lookupCustomer(phone: string) {
    const [lookup, blocked] = await Promise.all([
      this.ordersRepository.lookupCustomer(phone),
      this.antiFraudService.findBlockedPhone(phone),
    ]);
    return { ...lookup, blockedReason: blocked?.reason ?? null };
  }

  async searchCustomers(q: string) {
    return searchOrderCustomers(q);
  }

  async searchVariants(q: string) {
    return this.ordersRepository.searchVariantsForOrder(q);
  }

  async variantsByIds(ids: readonly string[]) {
    return this.ordersRepository.variantsForOrderByIds(ids);
  }
}
