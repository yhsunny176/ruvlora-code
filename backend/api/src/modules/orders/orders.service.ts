import { Injectable, ConflictException } from '@nestjs/common';
import { OrdersRepository } from './orders.repository';
import { isValidOrderTransition } from '@ruvlora/shared';
import type { AdminOrderListQuery, AdminOrderNotes, UpdateOrderStatusDto } from '@ruvlora/shared';

@Injectable()
export class OrdersService {
  constructor(private readonly ordersRepository: OrdersRepository) {}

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
}
