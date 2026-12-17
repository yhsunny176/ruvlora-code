import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { WishlistAdminController } from '../src/modules/orders/wishlist-admin.controller';
import { WishlistAdminService } from '../src/modules/orders/wishlist-admin.service';
import { PermissionsGuard } from '../src/modules/permissions/permissions.guard';
import { PermissionsService } from '../src/modules/permissions/permissions.service';

jest.mock('../src/database', () => ({ db: {} }));

const headerAuth: CanActivate = {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    req.user = { id: 'admin-1', role: req.headers['x-test-role'], rawClaims: {}, scope: 'admin' };
    return true;
  },
};

const PRODUCT = '00000000-0000-4000-8000-000000000001';

describe('WishlistAdminController (R6.2c report)', () => {
  let app: NestFastifyApplication;
  const forAdmin = jest.fn();
  const report = {
    list: jest.fn().mockResolvedValue({ items: [] }),
    customers: jest.fn().mockResolvedValue({ customers: [] }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [WishlistAdminController],
      providers: [
        RolesGuard,
        PermissionsGuard,
        { provide: PermissionsService, useValue: { forAdmin } },
        { provide: WishlistAdminService, useValue: report },
        { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue(headerAuth)
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(() => app.close());

  const get = (path: string, role: string) =>
    request(app.getHttpServer()).get(path).set('x-test-role', role);

  it('needs reports.view', async () => {
    forAdmin.mockResolvedValue(['orders.view']);
    expect((await get('/admin/wishlists', 'staff')).status).toBe(403);
    forAdmin.mockResolvedValue(['reports.view']);
    expect((await get('/admin/wishlists?stock=out', 'staff')).status).toBe(200);
    expect(report.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ stock: 'out', page: 1, limit: 20 }),
    );
  });

  it('hides customer contacts from viewers without customers.view (staff by default)', async () => {
    forAdmin.mockResolvedValue(['reports.view']);
    await get(`/admin/wishlists/${PRODUCT}/customers`, 'staff');
    expect(report.customers).toHaveBeenLastCalledWith(PRODUCT, false);

    forAdmin.mockResolvedValue(['reports.view', 'customers.view']);
    await get(`/admin/wishlists/${PRODUCT}/customers`, 'manager');
    expect(report.customers).toHaveBeenLastCalledWith(PRODUCT, true);

    await get(`/admin/wishlists/${PRODUCT}/customers`, 'owner');
    expect(report.customers).toHaveBeenLastCalledWith(PRODUCT, true);
  });

  it('rejects a product id that is not a uuid', async () => {
    forAdmin.mockResolvedValue(['reports.view']);
    expect((await get('/admin/wishlists/nope/customers', 'manager')).status).toBe(400);
  });
});

describe('WishlistAdminService.customers', () => {
  it('blanks email, phone and the customer link when contacts are hidden', async () => {
    const { db } = jest.requireMock('../src/database') as { db: Record<string, unknown> };
    const rows = [
      {
        name: 'Rahim',
        email: 'r@example.com',
        phone: '+8801700000000',
        customerId: 'c-1',
        savedAt: new Date('2026-12-16T10:00:00Z'),
      },
    ];
    const chain = (result: unknown) => {
      const c: Record<string, unknown> = {};
      for (const m of ['from', 'innerJoin', 'where', 'orderBy', 'limit']) c[m] = () => c;
      c.then = (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok);
      return c;
    };
    let call = 0;
    db.select = () => chain(call++ % 2 === 0 ? [{ name: 'Oud' }] : rows);

    const service = new WishlistAdminService();
    const hidden = await service.customers(PRODUCT, false);
    expect(hidden.contactsHidden).toBe(true);
    expect(hidden.customers[0]).toEqual({
      name: 'Rahim',
      email: null,
      phone: null,
      customerId: null,
      savedAt: '2026-12-16T10:00:00.000Z',
    });
    const shown = await service.customers(PRODUCT, true);
    expect(shown.customers[0]).toMatchObject({ phone: '+8801700000000', customerId: 'c-1' });
  });
});
