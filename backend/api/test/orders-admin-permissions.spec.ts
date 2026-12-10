import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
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
      controllers: [OrdersAdminController],
      providers: [
        RolesGuard,
        PermissionsGuard,
        { provide: PermissionsService, useValue: { forAdmin } },
        {
          provide: OrdersService,
          useValue: { listAdminOrders: jest.fn().mockResolvedValue({ items: [] }) },
        },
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
});
