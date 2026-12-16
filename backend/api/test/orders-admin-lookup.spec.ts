import { BadRequestException } from '@nestjs/common';
import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import { OrdersAdminController } from '../src/modules/orders/orders-admin.controller';
import type { OrdersRepository } from '../src/modules/orders/orders.repository';
import { OrdersService } from '../src/modules/orders/orders.service';

const variantId = '123e4567-e89b-12d3-a456-426614174001';

describe('manual-order lookups (admin)', () => {
  const lookup = {
    found: true,
    phone: '01712345678',
    customer: null,
    orders: { total: 0, delivered: 0, returned: 0, cancelled: 0 },
  };
  let repo: Record<string, jest.Mock>;
  let findBlockedPhone: jest.Mock;
  let controller: OrdersAdminController;

  beforeEach(() => {
    repo = {
      lookupCustomer: jest.fn().mockResolvedValue(lookup),
      searchVariantsForOrder: jest.fn().mockResolvedValue({ items: [] }),
      variantsForOrderByIds: jest.fn().mockResolvedValue({ items: [] }),
      countNewOrders: jest.fn().mockResolvedValue({ count: 0 }),
    };
    findBlockedPhone = jest.fn().mockResolvedValue(null);
    const service = new OrdersService(
      repo as unknown as OrdersRepository,
      { findBlockedPhone } as unknown as AntiFraudService,
      {} as FraudCheckService,
    );
    controller = new OrdersAdminController(service);
  });

  it('normalises +880 numbers and refuses anything that is not a BD mobile', async () => {
    await controller.lookupCustomer('+8801712345678');
    expect(repo.lookupCustomer).toHaveBeenCalledWith('01712345678');

    for (const bad of [undefined, '', '12345', '02712345678']) {
      await expect(controller.lookupCustomer(bad)).rejects.toThrow(BadRequestException);
    }
    expect(repo.lookupCustomer).toHaveBeenCalledTimes(1);
  });

  it('shows why a blocked number is blocked, and null when it is not', async () => {
    expect((await controller.lookupCustomer('01712345678')).blockedReason).toBeNull();

    findBlockedPhone.mockResolvedValue({ reason: 'Refused 3 parcels' });
    expect((await controller.lookupCustomer('01712345678')).blockedReason).toBe(
      'Refused 3 parcels',
    );
  });

  it('loads variants by id for order editing and refuses bad or too many ids', async () => {
    await controller.searchVariants(undefined, `${variantId},`);
    expect(repo.variantsForOrderByIds).toHaveBeenCalledWith([variantId]);

    await expect(controller.searchVariants(undefined, 'not-a-uuid')).rejects.toThrow(
      new BadRequestException('ids must be up to 50 variant ids'),
    );
    await expect(
      controller.searchVariants(undefined, Array(51).fill(variantId).join(',')),
    ).rejects.toThrow(BadRequestException);
    expect(repo.variantsForOrderByIds).toHaveBeenCalledTimes(1);
  });

  it('searches with an empty term when q is missing and cuts long terms to 120 characters', async () => {
    await controller.searchVariants(undefined, undefined);
    expect(repo.searchVariantsForOrder).toHaveBeenLastCalledWith('');

    await controller.searchVariants('x'.repeat(200), undefined);
    expect(repo.searchVariantsForOrder).toHaveBeenLastCalledWith('x'.repeat(120));
  });

  it('passes the last-seen time as a Date, or none when it is missing', async () => {
    const service = new OrdersService(
      repo as unknown as OrdersRepository,
      {} as AntiFraudService,
      {} as FraudCheckService,
    );
    await service.countNewOrders('2026-12-16T04:00:00.000Z');
    expect(repo.countNewOrders).toHaveBeenLastCalledWith(new Date('2026-12-16T04:00:00.000Z'));

    await service.countNewOrders(undefined);
    expect(repo.countNewOrders).toHaveBeenLastCalledWith(undefined);
  });
});
