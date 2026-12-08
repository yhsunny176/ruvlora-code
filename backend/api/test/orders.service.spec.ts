import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { OrdersService } from '../src/modules/orders/orders.service';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { db } from '../src/database';
import {
  orders,
  orderItems,
  orderStatusHistory,
  inventoryLogs,
  productVariants,
} from '../src/database/schema';

describe('OrdersService (Order Lifecycle & Stock Restoration)', () => {
  let service: OrdersService;
  let mockOrdersRepository: jest.Mocked<OrdersRepository>;

  const orderId = '123e4567-e89b-12d3-a456-426614174010';
  const adminId = '123e4567-e89b-12d3-a456-426614174099';

  beforeEach(() => {
    mockOrdersRepository = {
      getAdminOrderDetail: jest.fn(),
      listAdminOrders: jest.fn(),
      transitionOrderStatusAtomic: jest.fn(),
    } as any;

    service = new OrdersService(
      mockOrdersRepository,
      {} as AntiFraudService,
      {} as FraudCheckService,
    );
  });

  describe('updateOrderStatus state machine', () => {
    it('allows valid transition pending -> confirmed without stock restoration', async () => {
      mockOrdersRepository.transitionOrderStatusAtomic.mockResolvedValue({
        orderId,
        orderNumber: 'RL-20261123-ABCD',
        fromStatus: 'pending',
        toStatus: 'confirmed',
        restockedItemsCount: 0,
      });

      const result = await service.updateOrderStatus(
        orderId,
        { status: 'confirmed', note: 'Confirmed by phone call' },
        adminId,
      );

      expect(result.fromStatus).toBe('pending');
      expect(result.toStatus).toBe('confirmed');
      expect(result.restockedItemsCount).toBe(0);
      expect(mockOrdersRepository.transitionOrderStatusAtomic).toHaveBeenCalledWith(
        orderId,
        { status: 'confirmed', note: 'Confirmed by phone call' },
        adminId,
        expect.any(Function),
      );
    });

    it('restores stock when transitioning to cancelled', async () => {
      mockOrdersRepository.transitionOrderStatusAtomic.mockResolvedValue({
        orderId,
        orderNumber: 'RL-20261123-ABCD',
        fromStatus: 'confirmed',
        toStatus: 'cancelled',
        restockedItemsCount: 2,
      });

      const result = await service.updateOrderStatus(
        orderId,
        { status: 'cancelled', note: 'Customer requested cancellation' },
        adminId,
      );

      expect(result.toStatus).toBe('cancelled');
      expect(result.restockedItemsCount).toBe(2);
    });

    it('restores stock when transitioning to returned', async () => {
      mockOrdersRepository.transitionOrderStatusAtomic.mockResolvedValue({
        orderId,
        orderNumber: 'RL-20261123-ABCD',
        fromStatus: 'delivered',
        toStatus: 'returned',
        restockedItemsCount: 1,
      });

      const result = await service.updateOrderStatus(
        orderId,
        { status: 'returned', note: 'Damaged outer box on delivery' },
        adminId,
      );

      expect(result.toStatus).toBe('returned');
      expect(result.restockedItemsCount).toBe(1);
    });

    it('rejects moving to the same status (pending -> pending) with 409 ConflictException', async () => {
      // Any status may move to any other (owner decision 2026-12-08); only a repeat is refused.
      expect(service.isValidTransition('delivered', 'pending')).toBe(true);
      expect(service.isValidTransition('cancelled', 'confirmed')).toBe(true);
      expect(service.isValidTransition('pending', 'pending')).toBe(false);

      mockOrdersRepository.transitionOrderStatusAtomic.mockImplementation(
        async (_id, dto, _admin, validateTransition) => {
          validateTransition('pending', dto.status);
          return {} as any;
        },
      );

      await expect(
        service.updateOrderStatus(
          orderId,
          { status: 'pending', note: 'Same status again' },
          adminId,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('propagates NotFoundException when order does not exist', async () => {
      mockOrdersRepository.transitionOrderStatusAtomic.mockRejectedValue(
        new NotFoundException(`Order not found: ${orderId}`),
      );

      await expect(
        service.updateOrderStatus(orderId, { status: 'confirmed', note: 'Confirming' }, adminId),
      ).rejects.toThrow(NotFoundException);
    });
  });
});

describe('OrdersRepository.transitionOrderStatusAtomic', () => {
  const orderId = '123e4567-e89b-12d3-a456-426614174010';
  const variantId = '123e4567-e89b-12d3-a456-426614174020';
  const adminId = '123e4567-e89b-12d3-a456-426614174099';

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('increments variant stock, logs order_cancelled_restock, and records status history with adminId', async () => {
    const insertedValues: Array<{ table: unknown; values: any }> = [];
    const updatedSets: Array<{ table: unknown; values: any }> = [];

    const mockOrder = {
      id: orderId,
      orderNumber: 'RL-20261123-ABCD',
      status: 'confirmed',
    };
    const mockItems = [{ id: 'item-1', orderId, variantId, quantity: 3 }];
    const mockVariants = [{ id: variantId, stockQuantity: 5 }];

    let selectCallIndex = 0;
    const txMock = {
      select: jest.fn(() => ({
        from: jest.fn((table: unknown) => {
          const idx = selectCallIndex++;
          if (idx === 0 && table === orders) {
            return {
              where: jest.fn(() => ({
                for: jest.fn().mockResolvedValue([mockOrder]),
              })),
            };
          }
          if (idx === 1 && table === orderItems) {
            return {
              where: jest.fn().mockResolvedValue(mockItems),
            };
          }
          if (idx === 2 && table === productVariants) {
            return {
              where: jest.fn(() => ({
                for: jest.fn().mockResolvedValue(mockVariants),
              })),
            };
          }
          throw new Error(`Unexpected select call ${idx}`);
        }),
      })),
      update: jest.fn((table: unknown) => ({
        set: jest.fn((values: any) => {
          updatedSets.push({ table, values });
          return {
            where: jest.fn().mockResolvedValue(undefined),
          };
        }),
      })),
      insert: jest.fn((table: unknown) => ({
        values: jest.fn((values: any) => {
          insertedValues.push({ table, values });
          return Promise.resolve(undefined);
        }),
      })),
    };

    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(txMock));

    const repository = new OrdersRepository();
    const ordersService = new OrdersService(
      repository,
      {} as AntiFraudService,
      {} as FraudCheckService,
    );

    const result = await ordersService.updateOrderStatus(
      orderId,
      { status: 'cancelled', note: 'Customer unreachable after 3 calls' },
      adminId,
    );

    expect(result).toEqual({
      orderId,
      orderNumber: 'RL-20261123-ABCD',
      fromStatus: 'confirmed',
      toStatus: 'cancelled',
      restockedItemsCount: 1,
    });

    const variantUpdate = updatedSets.find((u) => u.table === productVariants);
    expect(variantUpdate?.values.stockQuantity).toBe(8); // 5 + 3

    const invLogInsert = insertedValues.find((i) => i.table === inventoryLogs);
    expect(invLogInsert?.values).toMatchObject({
      variantId,
      changeType: 'order_cancelled_restock',
      quantityChange: 3,
      previousStock: 5,
      newStock: 8,
      referenceId: orderId,
    });

    const historyInsert = insertedValues.find((i) => i.table === orderStatusHistory);
    expect(historyInsert?.values).toMatchObject({
      orderId,
      fromStatus: 'confirmed',
      toStatus: 'cancelled',
      changedByAdminId: adminId,
      note: 'Customer unreachable after 3 calls',
    });
  });
});
