import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { db } from '../src/database';
import {
  inventoryLogs,
  orderItems,
  orderStatusHistory,
  orders,
  productVariants,
} from '../src/database/schema';
import type { AuthService } from '../src/modules/auth/auth.service';
import type { CustomerAuthService } from '../src/modules/auth/customer-auth.service';
import type { AuthenticatedUser } from '../src/modules/auth/roles.decorator';
import { CheckoutController } from '../src/modules/orders/checkout.controller';
import type { CheckoutService } from '../src/modules/orders/checkout.service';
import type { CustomerAddressesService } from '../src/modules/orders/customer-addresses.service';
import { CustomerOrdersController } from '../src/modules/orders/customer-orders.controller';
import { CustomerOrdersService } from '../src/modules/orders/customer-orders.service';
import { customerDetailSql } from '../src/modules/customers/customers.query';
import { OrdersRepository } from '../src/modules/orders/orders.repository';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;
const profileId = id(50);
const ORIGIN = 'http://localhost:3000';
const dialect = new PgDialect();
const render = (fragment: unknown) => dialect.sqlToQuery(fragment as SQL);

type Row = Record<string, unknown>;

function chain(result: unknown, onWhere?: (cond: unknown) => void) {
  const c: Record<string, unknown> = {};
  for (const m of ['innerJoin', 'leftJoin', 'limit', 'for', 'orderBy', 'groupBy']) {
    c[m] = () => c;
  }
  c.where = (cond: unknown) => {
    onWhere?.(cond);
    return c;
  };
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

beforeAll(() => {
  process.env.STOREFRONT_URL = ORIGIN;
});
afterEach(() => jest.restoreAllMocks());

const noProfileContacts = { phone: null, email: 'a@example.com', emailVerifiedAt: null };
/** The account lookup every list/detail call makes first. */
const profileSelect = (profile: Row = noProfileContacts) =>
  (() => ({ from: () => chain([profile]) })) as never;

describe('customer cancels an order (repository)', () => {
  let lockedOrder: Row | undefined;
  let orderWhere: unknown;
  const inserted: Array<{ table: unknown; values: Row }> = [];
  const updated: Array<{ table: unknown; values: Row }> = [];

  beforeEach(() => {
    inserted.length = 0;
    updated.length = 0;
    const tx = {
      select: jest.fn(() => ({
        from: (table: unknown) => {
          if (table === orders)
            return chain(lockedOrder ? [lockedOrder] : [], (w) => (orderWhere = w));
          if (table === orderItems)
            return chain([
              { variantId: id(2), quantity: 2, productName: 'Oud Noir', variantVolumeMl: 100 },
            ]);
          if (table === productVariants) return chain([{ id: id(2), stockQuantity: 3 }]);
          return chain([]);
        },
      })),
      insert: jest.fn((table: unknown) => ({
        values: (values: Row) => {
          inserted.push({ table, values });
          return chain(undefined);
        },
      })),
      update: jest.fn((table: unknown) => ({
        set: (values: Row) => {
          updated.push({ table, values });
          return { where: () => Promise.resolve(undefined) };
        },
      })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(tx));
  });

  const order = (status: string): Row => ({
    id: id(1),
    orderNumber: 'RL-20261209-AB12',
    status,
    deletedAt: null,
  });
  const cancel = (reason?: string) =>
    new OrdersRepository().cancelOrderPlacedBy(profileId, 'RL-20261209-AB12', reason);

  it('locks the order by number AND owner account, excluding trashed orders', async () => {
    lockedOrder = order('pending');
    await cancel();
    const query = render(orderWhere);
    expect(query.sql).toContain('"placed_by_profile_id" = $');
    expect(query.sql).toContain('"deleted_at" is null');
    expect(query.params).toEqual(expect.arrayContaining(['RL-20261209-AB12', profileId]));
  });

  it('treats an order that is not theirs (no row) as not found and writes nothing', async () => {
    lockedOrder = undefined;
    await expect(cancel()).rejects.toBeInstanceOf(NotFoundException);
    expect(inserted).toHaveLength(0);
    expect(updated).toHaveLength(0);
  });

  it.each(['confirmed', 'processing', 'shipped', 'delivered', 'returned', 'cancelled'])(
    'refuses to cancel a %s order (staff already acted) and writes nothing',
    async (status) => {
      lockedOrder = order(status);
      await expect(cancel()).rejects.toBeInstanceOf(ConflictException);
      expect(inserted).toHaveLength(0);
      expect(updated).toHaveLength(0);
    },
  );

  it('cancels a pending order: restocks, logs inventory and history with no admin', async () => {
    lockedOrder = order('pending');
    await expect(cancel('Ordered the wrong size')).resolves.toEqual({
      orderNumber: 'RL-20261209-AB12',
      status: 'cancelled',
    });
    expect(updated.find((u) => u.table === productVariants)?.values).toMatchObject({
      stockQuantity: 5,
    });
    expect(inserted.find((i) => i.table === inventoryLogs)?.values).toMatchObject({
      changeType: 'order_cancelled_restock',
      quantityChange: 2,
    });
    expect(updated.find((u) => u.table === orders)?.values).toMatchObject({
      status: 'cancelled',
      cancelReason: 'Cancelled by customer: Ordered the wrong size',
    });
    expect(inserted.find((i) => i.table === orderStatusHistory)?.values).toMatchObject({
      fromStatus: 'pending',
      toStatus: 'cancelled',
      changedByAdminId: null,
      note: 'Cancelled by customer: Ordered the wrong size',
    });
  });
});

describe('customer order list and detail (service)', () => {
  const fullOrder = {
    id: id(1),
    orderNumber: 'RL-20261209-AB12',
    status: 'pending',
    createdAt: new Date('2026-12-09T10:00:00Z'),
    totalAmount: '2570.00',
    subtotalAmount: '2500.00',
    discountAmount: '0.00',
    deliveryCharge: '70.00',
    customerName: 'Rahim',
    customerPhone: '01712345678',
    deliveryAddress: 'House 1, Road 2',
    deliveryCity: 'Dhanmondi',
    deliveryDistrict: 'Dhaka',
    adminNotes: 'VIP, call after 6pm',
    courierNotes: 'fragile',
    cancelReason: 'internal',
    ipAddress: '203.0.113.9',
    userAgent: 'Mozilla',
    placedByProfileId: profileId,
  };

  it('returns no admin-only fields and scopes the lookup to the owner', async () => {
    let where: unknown;
    jest
      .spyOn(db, 'select')
      .mockImplementationOnce(profileSelect())
      .mockImplementationOnce(
        () => ({ from: () => chain([fullOrder], (w) => (where = w)) }) as never,
      )
      .mockImplementationOnce(
        () =>
          ({
            from: () =>
              chain([
                {
                  item: {
                    productName: 'Oud Noir',
                    variantLabel: null,
                    variantVolumeMl: 100,
                    quantity: 1,
                    unitPrice: '2500.00',
                    totalPrice: '2500.00',
                  },
                  productId: id(30),
                },
                {
                  // Saved before the type rename: shown as stored, never rebuilt
                  item: {
                    productName: 'Oud Noir',
                    variantLabel: '10 ml · Travel Decant',
                    variantVolumeMl: 10,
                    quantity: 1,
                    unitPrice: '0.00',
                    totalPrice: '0.00',
                    isGift: true,
                  },
                  productId: id(30),
                },
              ]),
          }) as never,
      )
      .mockImplementationOnce(
        () =>
          ({
            from: () =>
              chain([{ productId: id(30), imageUrl: 'products/oud.webp', isPrimary: true }]),
          }) as never,
      );

    const getInvoiceData = jest.fn().mockResolvedValue({
      orderNumber: 'RL-20261209-AB12',
      note: 'VIP, call after 6pm',
      items: [{ sku: 'OUD-100' }],
    });
    const detail = await new CustomerOrdersService({
      getInvoiceData,
    } as unknown as OrdersRepository).detail(profileId, 'RL-20261209-AB12');

    expect(render(where).params).toEqual(expect.arrayContaining([profileId]));
    // Admin trash is staff-only housekeeping: the customer still sees the order.
    expect(render(where).sql).not.toContain('deleted_at');
    const json = JSON.stringify(detail);
    for (const secret of ['VIP', 'fragile', 'internal', '203.0.113.9', 'Mozilla', profileId]) {
      expect(json).not.toContain(secret);
    }
    expect(detail).toMatchObject({
      canCancel: true,
      totalAmount: 2570,
      items: [
        { variantLabel: '100 ml', quantity: 1, image: 'products/oud.webp', isGift: false },
        {
          variantLabel: '10 ml · Travel Decant',
          quantity: 1,
          image: 'products/oud.webp',
          unitPrice: 0,
          isGift: true,
        },
      ],
    });
    // Same data as the admin invoice, minus the staff-editable order note
    expect(getInvoiceData).toHaveBeenCalledWith(id(1));
    expect(detail.invoice).toMatchObject({ orderNumber: 'RL-20261209-AB12', note: null });
  });
});

describe('guest orders in the account (service)', () => {
  const guestOrder = (placedByProfileId: string | null) => ({
    id: id(1),
    orderNumber: 'RL-20261209-AB12',
    status: 'pending',
    createdAt: new Date('2026-12-09T10:00:00Z'),
    totalAmount: '1000.00',
    itemCount: 1,
    placedByProfileId,
  });

  async function listWith(profile: Row, placedBy: string | null) {
    let where: unknown;
    jest
      .spyOn(db, 'select')
      .mockImplementationOnce(profileSelect(profile))
      .mockImplementationOnce(
        () => ({ from: () => chain([guestOrder(placedBy)], (w) => (where = w)) }) as never,
      )
      .mockImplementationOnce(() => ({ from: () => chain([]) }) as never);
    const [summary] = await new CustomerOrdersService({} as OrdersRepository).list(profileId);
    return { summary, query: render(where) };
  }

  it('matches guest orders by any spelling of the account phone and by verified email', async () => {
    const { query } = await listWith(
      { phone: '+8801712345678', email: 'Rahim@Example.com', emailVerifiedAt: new Date() },
      null,
    );
    expect(query.sql).toContain('"placed_by_profile_id" is null');
    expect(query.params).toEqual(
      expect.arrayContaining([profileId, '01712345678', '+8801712345678', 'rahim@example.com']),
    );
  });

  it('ignores an unverified email and an account with no phone', async () => {
    const { query } = await listWith(noProfileContacts, null);
    expect(query.sql).not.toContain('is null');
    expect(query.params).toEqual([profileId]);
  });

  it('shows a matched guest order as view-only (no cancel)', async () => {
    const { summary } = await listWith(
      { phone: '01712345678', email: null, emailVerifiedAt: null },
      null,
    );
    expect(summary.canCancel).toBe(false);
  });

  it('still lets the account cancel a pending order it placed', async () => {
    const { summary } = await listWith(noProfileContacts, profileId);
    expect(summary.canCancel).toBe(true);
  });
});

describe('customer order list previews (service)', () => {
  const line = (orderId: string, name: string, productId: string) => ({
    item: { orderId, productName: name, variantLabel: '50 ml', variantVolumeMl: 50, quantity: 1 },
    productId,
  });

  it('adds up to 3 preview lines with images per order', async () => {
    const order = (n: number) => ({
      id: id(n),
      orderNumber: `RL-20261209-AB${n}`,
      status: 'shipped',
      createdAt: new Date('2026-12-09T10:00:00Z'),
      totalAmount: '1000.00',
      itemCount: 4,
    });
    let where: unknown;
    jest
      .spyOn(db, 'select')
      .mockImplementationOnce(profileSelect())
      .mockImplementationOnce(
        () => ({ from: () => chain([order(1), order(2)], (w) => (where = w)) }) as never,
      )
      .mockImplementationOnce(
        () =>
          ({
            from: () =>
              chain([
                line(id(1), 'A', id(31)),
                line(id(1), 'B', id(32)),
                line(id(1), 'C', id(31)),
                line(id(1), 'D', id(33)),
              ]),
          }) as never,
      )
      .mockImplementationOnce(
        () =>
          ({
            from: () =>
              chain([{ productId: id(31), imageUrl: 'products/a.webp', isPrimary: true }]),
          }) as never,
      );

    const [first, second] = await new CustomerOrdersService({} as OrdersRepository).list(profileId);

    expect(first.previewItems).toEqual([
      { productName: 'A', variantLabel: '50 ml', quantity: 1, image: 'products/a.webp' },
      { productName: 'B', variantLabel: '50 ml', quantity: 1, image: null },
      { productName: 'C', variantLabel: '50 ml', quantity: 1, image: 'products/a.webp' },
    ]);
    expect(second.previewItems).toEqual([]);
    expect(first).not.toHaveProperty('id');
    expect(render(where).sql).not.toContain('deleted_at');
  });
});

describe('storefront tracker status', () => {
  it('still returns a status for an order staff moved to the trash', async () => {
    let where: unknown;
    jest
      .spyOn(db, 'select')
      .mockImplementationOnce(
        () => ({ from: () => chain([{ status: 'cancelled' }], (w) => (where = w)) }) as never,
      );
    await expect(new OrdersRepository().findOrderStatus('RL-20261209-AB12')).resolves.toEqual({
      status: 'cancelled',
    });
    expect(render(where).sql).not.toContain('deleted_at');
  });
});

describe('customer order edge cases (service)', () => {
  it('shows an order that is not theirs as not found and loads nothing else', async () => {
    const select = jest
      .spyOn(db, 'select')
      .mockImplementationOnce(profileSelect())
      .mockImplementationOnce(() => ({ from: () => chain([]) }) as never);
    const getInvoiceData = jest.fn();

    await expect(
      new CustomerOrdersService({ getInvoiceData } as unknown as OrdersRepository).detail(
        profileId,
        'RL-20261209-ZZ99',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(select).toHaveBeenCalledTimes(2);
    expect(getInvoiceData).not.toHaveBeenCalled();
  });

  it('returns an empty list without loading items for an account with no orders', async () => {
    const select = jest
      .spyOn(db, 'select')
      .mockImplementationOnce(profileSelect())
      .mockImplementationOnce(() => ({ from: () => chain([]) }) as never);

    expect(await new CustomerOrdersService({} as OrdersRepository).list(profileId)).toEqual([]);
    expect(select).toHaveBeenCalledTimes(2);
  });

  it('sends a blank cancel reason as no reason', async () => {
    const cancelOrderPlacedBy = jest.fn().mockResolvedValue({ status: 'cancelled' });
    const service = new CustomerOrdersService({
      cancelOrderPlacedBy,
    } as unknown as OrdersRepository);

    await service.cancel(profileId, 'RL-20261209-AB12', '');
    expect(cancelOrderPlacedBy).toHaveBeenCalledWith(profileId, 'RL-20261209-AB12', undefined);
  });
});

describe('customer orders controller', () => {
  const user = { id: profileId } as AuthenticatedUser;
  const reply = { header: jest.fn() } as never;
  const request = (headers: Record<string, string>) => ({ headers }) as never;

  const build = () => {
    const customerAuth = { requireActiveProfileId: jest.fn().mockResolvedValue(profileId) };
    const customerOrders = {
      cancel: jest.fn().mockResolvedValue({ status: 'cancelled' }),
      list: jest.fn().mockResolvedValue([]),
      detail: jest.fn().mockResolvedValue({ orderNumber: 'RL-20261209-AB12' }),
    };
    const controller = new CustomerOrdersController(
      customerAuth as unknown as CustomerAuthService,
      customerOrders as unknown as CustomerOrdersService,
    );
    return { controller, customerAuth, customerOrders };
  };

  it('lists and shows orders for the active account, never cached', async () => {
    const { controller, customerAuth, customerOrders } = build();
    const header = jest.fn();
    const replyMock = { header } as never;

    expect(await controller.list(user, replyMock)).toEqual({ orders: [] });
    expect(await controller.detail(user, 'RL-20261209-AB12', replyMock)).toEqual({
      orderNumber: 'RL-20261209-AB12',
    });
    expect(customerAuth.requireActiveProfileId).toHaveBeenCalledWith(user);
    expect(customerOrders.list).toHaveBeenCalledWith(profileId);
    expect(customerOrders.detail).toHaveBeenCalledWith(profileId, 'RL-20261209-AB12');
    expect(header).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(header).toHaveBeenCalledTimes(2);
  });

  it('reads no orders for a locked or revoked account', async () => {
    const { controller, customerAuth, customerOrders } = build();
    customerAuth.requireActiveProfileId.mockRejectedValue(new ForbiddenException('locked'));

    await expect(controller.list(user, reply)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.detail(user, 'RL-20261209-AB12', reply)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(customerOrders.list).not.toHaveBeenCalled();
    expect(customerOrders.detail).not.toHaveBeenCalled();
  });

  it('blocks a cross-site cancel before touching the account or the order', async () => {
    const { controller, customerAuth, customerOrders } = build();
    await expect(
      controller.cancel(
        user,
        'RL-20261209-AB12',
        {},
        request({ origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }),
        reply,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(customerAuth.requireActiveProfileId).not.toHaveBeenCalled();
    expect(customerOrders.cancel).not.toHaveBeenCalled();
  });

  it('cancels for the active account resolved from the session, not from the request', async () => {
    const { controller, customerAuth, customerOrders } = build();
    await controller.cancel(
      user,
      'RL-20261209-AB12',
      { reason: 'Changed my mind' },
      request({ origin: ORIGIN, 'sec-fetch-site': 'same-origin' }),
      reply,
    );
    expect(customerAuth.requireActiveProfileId).toHaveBeenCalledWith(user);
    expect(customerOrders.cancel).toHaveBeenCalledWith(
      profileId,
      'RL-20261209-AB12',
      'Changed my mind',
    );
  });
});

describe('checkout links the order to the signed-in account', () => {
  const dto = {
    deliveryDistrict: 'Dhaka',
    deliveryCity: ' Dhanmondi ',
    deliveryAddress: ' House 12, Road 5, Flat 3B ',
  } as never;
  const build = (
    verify: jest.Mock,
    active: jest.Mock,
    remember = jest.fn().mockResolvedValue(undefined),
  ) => {
    const checkout = { processCodCheckout: jest.fn().mockResolvedValue({ success: true }) };
    const controller = new CheckoutController(
      checkout as unknown as CheckoutService,
      { verifyToken: verify } as unknown as AuthService,
      { requireActiveProfileId: active } as unknown as CustomerAuthService,
      { rememberFromOrder: remember } as unknown as CustomerAddressesService,
    );
    return { controller, checkout, remember };
  };
  const placedBy = (checkout: { processCodCheckout: jest.Mock }) =>
    checkout.processCodCheckout.mock.calls[0]?.[3];
  const req = (headers: Record<string, string>) =>
    ({ headers, ip: '203.0.113.9', socket: {} }) as never;
  const cookie = 'ruvlora_web_at=token';

  it('places a guest order when there is no session cookie', async () => {
    const verify = jest.fn();
    const { controller, checkout } = build(verify, jest.fn());
    await controller.placeCodOrder(dto, req({ origin: ORIGIN }));
    expect(placedBy(checkout)).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });

  it('stamps the active account for a same-site signed-in request', async () => {
    const { controller, checkout } = build(
      jest.fn().mockResolvedValue({ id: profileId }),
      jest.fn().mockResolvedValue(profileId),
    );
    await controller.placeCodOrder(dto, req({ cookie, origin: ORIGIN }));
    expect(placedBy(checkout)).toBe(profileId);
  });

  it('saves the order address to the signed-in account (trimmed)', async () => {
    const { controller, remember } = build(
      jest.fn().mockResolvedValue({ id: profileId }),
      jest.fn().mockResolvedValue(profileId),
    );
    await controller.placeCodOrder(dto, req({ cookie, origin: ORIGIN }));
    expect(remember).toHaveBeenCalledWith(profileId, {
      label: null,
      district: 'Dhaka',
      city: 'Dhanmondi',
      address: 'House 12, Road 5, Flat 3B',
    });
  });

  it('saves only the street when the storefront appends thana and district to it', async () => {
    const { controller, remember } = build(
      jest.fn().mockResolvedValue({ id: profileId }),
      jest.fn().mockResolvedValue(profileId),
    );
    const combined = {
      deliveryDistrict: 'Dhaka',
      deliveryCity: 'Dhanmondi',
      deliveryAddress: 'House 12, Road 5, Dhanmondi, Dhaka',
    } as never;
    await controller.placeCodOrder(combined, req({ cookie, origin: ORIGIN }));
    expect(remember).toHaveBeenCalledWith(profileId, {
      label: null,
      district: 'Dhaka',
      city: 'Dhanmondi',
      address: 'House 12, Road 5',
    });
  });

  it('never saves an address for a guest order', async () => {
    const { controller, remember } = build(jest.fn(), jest.fn());
    await controller.placeCodOrder(dto, req({ origin: ORIGIN }));
    expect(remember).not.toHaveBeenCalled();
  });

  it('still returns the placed order when saving the address fails', async () => {
    const { controller } = build(
      jest.fn().mockResolvedValue({ id: profileId }),
      jest.fn().mockResolvedValue(profileId),
      jest.fn().mockRejectedValue(new Error('db down')),
    );
    await expect(controller.placeCodOrder(dto, req({ cookie, origin: ORIGIN }))).resolves.toEqual({
      success: true,
    });
  });

  it('falls back to a guest order for a cross-site request', async () => {
    const verify = jest.fn();
    const { controller, checkout } = build(verify, jest.fn());
    await controller.placeCodOrder(
      dto,
      req({ cookie, origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }),
    );
    expect(placedBy(checkout)).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });

  it('falls back to a guest order (and still places it) for a bad or revoked session', async () => {
    const { controller, checkout } = build(
      jest.fn().mockResolvedValue({ id: profileId }),
      jest.fn().mockRejectedValue(new Error('SESSION_REVOKED')),
    );
    await expect(controller.placeCodOrder(dto, req({ cookie, origin: ORIGIN }))).resolves.toEqual({
      success: true,
    });
    expect(placedBy(checkout)).toBeNull();
  });
});

describe('admin customer detail: self-cancel count', () => {
  it('counts only customer cancels (no admin, fixed note) from the last 30 days', () => {
    const query = render(customerDetailSql(id(1)));
    expect(query.sql).toContain('h.changed_by_admin_id is null');
    expect(query.sql).toContain("h.to_status = 'cancelled'");
    expect(query.sql).toContain("now() - interval '30 days'");
    expect(query.params).toContain('Cancelled by customer%');
  });
});
