import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { FraudCheckController } from '../src/modules/fraud-check/fraud-check.controller';
import { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import { OrdersAdminController } from '../src/modules/orders/orders-admin.controller';
import { OrdersService } from '../src/modules/orders/orders.service';
import { PermissionsGuard } from '../src/modules/permissions/permissions.guard';
import { PermissionsService } from '../src/modules/permissions/permissions.service';

/** Stands in for token auth: the `x-test-role` header becomes the signed-in user. */
const headerAuth: CanActivate = {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    req.user = { id: 'admin-1', role: req.headers['x-test-role'], rawClaims: {} };
    return true;
  },
};

describe('GET /admin/orders permission gate', () => {
  let app: NestFastifyApplication;
  const forAdmin = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrdersAdminController, FraudCheckController],
      providers: [
        RolesGuard,
        PermissionsGuard,
        { provide: PermissionsService, useValue: { forAdmin } },
        {
          provide: OrdersService,
          // Any service method resolves; only the guards are under test. No `then`, or Nest awaits it.
          useValue: new Proxy(
            {},
            {
              get: (_, p) =>
                p === 'then' ? undefined : jest.fn().mockResolvedValue({ items: [] }),
            },
          ),
        },
        { provide: FraudCheckService, useValue: { recheck: jest.fn().mockResolvedValue(null) } },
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

  const list = (role: string) =>
    request(app.getHttpServer()).get('/admin/orders').set('x-test-role', role);

  it('staff with orders.view gets 200', async () => {
    forAdmin.mockResolvedValue(['orders.view']);
    expect((await list('staff')).status).toBe(200);
  });

  it('staff without orders.view gets 403', async () => {
    forAdmin.mockResolvedValue([]);
    expect((await list('staff')).status).toBe(403);
  });

  it('owner gets 200 without a lookup', async () => {
    forAdmin.mockClear().mockResolvedValue([]);
    expect((await list('owner')).status).toBe(200);
    expect(forAdmin).not.toHaveBeenCalled();
  });

  const ID = '00000000-0000-4000-8000-000000000001';
  const routes: [method: 'get' | 'post' | 'patch' | 'put', path: string, key: string][] = [
    ['get', '/admin/orders', 'orders.view'],
    ['get', '/admin/orders/returns-summary', 'orders.view'],
    ['get', '/admin/orders/new-count', 'orders.view'],
    ['get', '/admin/orders/lookup/customer?phone=01712345678', 'orders.view'],
    ['get', '/admin/orders/lookup/customers?q=0171', 'orders.view'],
    ['get', '/admin/orders/lookup/variants?q=oud', 'orders.view'],
    ['get', `/admin/orders/${ID}`, 'orders.view'],
    ['post', '/admin/orders/manual', 'orders.create'],
    ['patch', `/admin/orders/${ID}`, 'orders.edit'],
    ['put', `/admin/orders/${ID}/items`, 'orders.edit'],
    ['patch', `/admin/orders/${ID}/notes`, 'orders.edit'],
    ['patch', `/admin/orders/${ID}/status`, 'orders.status'],
    ['post', '/admin/orders/status', 'orders.status'],
    ['post', '/admin/orders/trash', 'orders.trash'],
    ['post', '/admin/orders/restore', 'orders.trash'],
    ['post', '/admin/orders/trash/empty', 'orders.delete'],
    ['post', '/admin/orders/delete-permanently', 'orders.delete'],
    ['post', `/admin/orders/${ID}/fraud-check`, 'fraudCheck.order'],
  ];
  const allKeys = [...new Set(routes.map(([, , key]) => key))];

  describe.each(routes)('%s %s needs %s', (method, path, key) => {
    const call = () =>
      request(app.getHttpServer())[method](path).set('x-test-role', 'staff').send({});

    it('403 for staff with every other key', async () => {
      forAdmin.mockResolvedValue(allKeys.filter((k) => k !== key));
      expect((await call()).status).toBe(403);
    });

    // Guards run before body validation, so anything but 403 means the gate let it through.
    it('passes the gate for staff with only that key', async () => {
      forAdmin.mockResolvedValue([key]);
      expect((await call()).status).not.toBe(403);
    });
  });
});
