import { Injectable, BadRequestException } from '@nestjs/common';
import { OrdersRepository } from './orders.repository';
import type { AdminOrderListQuery, UpdateOrderStatusDto } from '@ruvlora/shared';

const ALLOWED_ORDER_TRANSITIONS: Record<string, readonly string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned', 'cancelled'],
  delivered: ['returned'],
  returned: [],
  cancelled: [],
};

@Injectable()
export class OrdersService {
  constructor(private readonly ordersRepository: OrdersRepository) {}

  isValidTransition(fromStatus: string, toStatus: string): boolean {
    const allowed = ALLOWED_ORDER_TRANSITIONS[fromStatus];
    if (!allowed) {
      return false;
    }
    return allowed.includes(toStatus);
  }

  validateTransition(fromStatus: string, toStatus: string): void {
    if (!this.isValidTransition(fromStatus, toStatus)) {
      throw new BadRequestException(
        `Invalid order status transition from '${fromStatus}' to '${toStatus}'`,
      );
    }
  }

  async listAdminOrders(query: AdminOrderListQuery) {
    return this.ordersRepository.listAdminOrders(query);
  }

  async getOrderById(orderId: string) {
    return this.ordersRepository.findOrderById(orderId);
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
