jest.mock('@nestjs/terminus', () => ({
  HealthCheck: () => () => undefined,
  HealthCheckService: class HealthCheckService {},
}));
jest.mock('../src/database', () => ({ pool: { query: jest.fn() } }));

import { Test, TestingModule } from '@nestjs/testing';
import { HealthCheckService } from '@nestjs/terminus';
import { pool } from '../src/database';
import { HealthController } from '../src/modules/health/health.controller';

const query = pool.query as unknown as jest.Mock;

describe('HealthController', () => {
  let controller: HealthController;
  const env = process.env.NODE_ENV;

  beforeEach(async () => {
    query.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthCheckService,
          useValue: {
            check: jest.fn().mockImplementation((indicators) =>
              Promise.all(indicators.map((fn: () => unknown) => fn())).then((results) => ({
                status: 'ok',
                details: Object.assign({}, ...results),
              })),
            ),
          },
        },
      ],
    }).compile();
    controller = module.get<HealthController>(HealthController);
  });
  afterEach(() => {
    process.env.NODE_ENV = env;
  });

  it('liveness answers without touching the database', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(query).not.toHaveBeenCalled();
  });

  it('readiness reports the database up', async () => {
    query.mockResolvedValue({});
    const result = await controller.check();
    expect(result.details).toEqual({ database: { status: 'up' } });
  });

  it('readiness hides the driver error in production', async () => {
    process.env.NODE_ENV = 'production';
    query.mockRejectedValue(new Error('connect ECONNREFUSED db.internal:5432'));
    const result = await controller.check();
    expect(result.details).toEqual({ database: { status: 'down' } });
  });

  it('readiness shows the driver error outside production', async () => {
    process.env.NODE_ENV = 'development';
    query.mockRejectedValue(new Error('connect ECONNREFUSED'));
    const result = await controller.check();
    expect(result.details['database']?.['message']).toBe('connect ECONNREFUSED');
  });
});
