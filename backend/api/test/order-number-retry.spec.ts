import { ConflictException } from '@nestjs/common';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { db } from '../src/database';
import type { CreateOrderDto } from '@ruvlora/shared';

const dto = {} as CreateOrderDto;
const placed = { orderId: 'o1', orderNumber: 'RL-20261209-AB12' };
const uniqueViolation = Object.assign(new Error('duplicate key'), {
  cause: { code: '23505', constraint: 'orders_order_number_unique' },
});

describe('OrdersRepository order placement retry', () => {
  afterEach(() => jest.restoreAllMocks());

  it('retries the whole transaction when a unique key clashes (e.g. order number)', async () => {
    const tx = jest
      .spyOn(db, 'transaction')
      .mockRejectedValueOnce(uniqueViolation)
      .mockResolvedValueOnce(placed as never);

    await expect(new OrdersRepository().createAtomicOrder(dto, '1.1.1.1')).resolves.toBe(placed);
    expect(tx).toHaveBeenCalledTimes(2);
  });

  it('gives up after 3 clashes', async () => {
    const tx = jest.spyOn(db, 'transaction').mockRejectedValue(uniqueViolation);

    await expect(new OrdersRepository().createAtomicOrder(dto, '1.1.1.1')).rejects.toBe(
      uniqueViolation,
    );
    expect(tx).toHaveBeenCalledTimes(3);
  });

  it('does not retry other errors (stock, coupon, zone)', async () => {
    const tx = jest
      .spyOn(db, 'transaction')
      .mockRejectedValue(new ConflictException('Insufficient stock'));

    await expect(
      new OrdersRepository().createManualOrder({} as never, { adminId: 'a', historyNote: 'x' }),
    ).rejects.toThrow(ConflictException);
    expect(tx).toHaveBeenCalledTimes(1);
  });
});
