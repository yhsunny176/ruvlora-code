import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { DashboardController } from '../src/modules/dashboard/dashboard.controller';
import { DashboardService } from '../src/modules/dashboard/dashboard.service';
import { ReportsController } from '../src/modules/reports/reports.controller';
import { ReportsService } from '../src/modules/reports/reports.service';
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

describe('dashboard revenue + sales report permissions', () => {
  let app: NestFastifyApplication;
  const forAdmin = jest.fn();
  const getSummary = jest.fn().mockResolvedValue({});
  const report = { groupBy: 'day', from: '2026-12-01', to: '2026-12-07', rows: [], totals: {} };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DashboardController, ReportsController],
      providers: [
        RolesGuard,
        PermissionsGuard,
        { provide: PermissionsService, useValue: { forAdmin } },
        { provide: DashboardService, useValue: { getSummary } },
        {
          provide: ReportsService,
          useValue: {
            getSalesReport: jest.fn().mockResolvedValue(report),
            getSalesOrders: jest.fn().mockResolvedValue({ items: [] }),
          },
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

  const get = (path: string, role: string) =>
    request(app.getHttpServer()).get(path).set('x-test-role', role);

  describe('GET /admin/dashboard/summary', () => {
    it.each([
      ['staff with dashboard.revenue', 'staff', ['dashboard.view', 'dashboard.revenue'], true],
      ['manager without dashboard.revenue', 'manager', ['dashboard.view'], false],
      ['staff without dashboard.revenue', 'staff', ['dashboard.view'], false],
      ['owner', 'owner', [], true],
    ])('%s', async (_, role, keys, expected) => {
      forAdmin.mockResolvedValue(keys);
      getSummary.mockClear();
      expect((await get('/admin/dashboard/summary', role)).status).toBe(200);
      expect(getSummary).toHaveBeenCalledWith(expect.anything(), expected);
    });

    it('403 for staff without dashboard.view', async () => {
      forAdmin.mockResolvedValue(['dashboard.revenue']);
      expect((await get('/admin/dashboard/summary', 'staff')).status).toBe(403);
    });
  });

  describe.each([
    '/admin/reports/sales?from=2026-12-01&to=2026-12-07',
    '/admin/reports/sales/orders?from=2026-12-01&to=2026-12-07',
    '/admin/reports/sales/export?from=2026-12-01&to=2026-12-07',
  ])('GET %s', (path) => {
    it('403 for staff without reports.view', async () => {
      forAdmin.mockResolvedValue([]);
      expect((await get(path, 'staff')).status).toBe(403);
    });

    it('not 403 for staff with reports.view', async () => {
      forAdmin.mockResolvedValue(['reports.view']);
      expect((await get(path, 'staff')).status).not.toBe(403);
    });

    it('not 403 for owner', async () => {
      forAdmin.mockResolvedValue([]);
      expect((await get(path, 'owner')).status).not.toBe(403);
    });
  });
});
