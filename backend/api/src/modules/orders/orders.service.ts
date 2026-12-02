import { Injectable, ConflictException, ForbiddenException } from '@nestjs/common';
import { OrdersRepository } from './orders.repository';
import { AntiFraudService } from './anti-fraud.service';
import { isValidOrderTransition } from '@ruvlora/shared';
import type {
  AdminManualOrder,
  AdminOrderEditDetails,
  AdminOrderEditItems,
  AdminOrderListQuery,
  AdminOrderNotes,
  AdminReturnsSummaryQuery,
  ManualOrderSource,
  UpdateOrderStatusDto,
} from '@ruvlora/shared';

/** e.g. "20 Nov 2026, 14:30" in Bangladesh time (history notes are read by the team). */
function formatDhakaDateTime(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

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
  constructor(
    private readonly ordersRepository: OrdersRepository,
    private readonly antiFraudService: AntiFraudService,
  ) {}

  /** The state machine lives in `@ruvlora/shared` so admin offers the same next states. */
  isValidTransition(fromStatus: string, toStatus: string): boolean {
    return isValidOrderTransition(fromStatus, toStatus);
  }

  /** 409: the order's current status does not allow this change (incl. a repeat cancel/return). */
  validateTransition(fromStatus: string, toStatus: string): void {
    if (!this.isValidTransition(fromStatus, toStatus)) {
      throw new ConflictException(
        `Order cannot move from '${fromStatus}' to '${toStatus}'. Refresh to see its current status.`,
      );
    }
  }

  async listAdminOrders(query: AdminOrderListQuery) {
    return this.ordersRepository.listAdminOrders(query);
  }

  async getReturnsSummary(query: AdminReturnsSummaryQuery) {
    return this.ordersRepository.getReturnsSummary(query);
  }

  /** Storefront orders since the admin's last look; `since` is an ISO timestamp. */
  async countNewOrders(since: string | undefined) {
    return this.ordersRepository.countNewOrders(since ? new Date(since) : undefined);
  }

  async getOrderById(orderId: string) {
    return this.ordersRepository.getAdminOrderDetail(orderId);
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

    return this.ordersRepository.createManualOrder(input, { adminId: admin.id, historyNote });
  }

  /** Customer, delivery and notes (any status, not in trash). */
  async editOrderDetails(orderId: string, input: AdminOrderEditDetails, adminId: string) {
    return this.ordersRepository.editOrderDetails(orderId, input, adminId);
  }

  /** Products, extra discount and delivery charge (Pending/Confirmed only). */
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

  async searchVariants(q: string) {
    return this.ordersRepository.searchVariantsForOrder(q);
  }

  async variantsByIds(ids: readonly string[]) {
    return this.ordersRepository.variantsForOrderByIds(ids);
  }
}
