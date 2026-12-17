import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService, HealthIndicatorResult } from '@nestjs/terminus';
import { pool } from '../../database';

@Controller('health')
export class HealthController {
  constructor(private health: HealthCheckService) {}

  /** Readiness: the API can serve traffic (DB reachable). Docker's HEALTHCHECK uses this. */
  @Get()
  @HealthCheck()
  async check() {
    return this.health.check([
      async (): Promise<HealthIndicatorResult> => {
        try {
          await pool.query('SELECT 1');
          return { database: { status: 'up' } };
        } catch (error) {
          // Driver errors name hosts and ports; /health is public.
          const showDetail = process.env.NODE_ENV !== 'production' && error instanceof Error;
          return {
            database: { status: 'down', ...(showDetail ? { message: error.message } : {}) },
          };
        }
      },
    ]);
  }

  /** Liveness: the process answers, whatever the DB is doing. */
  @Get('live')
  live() {
    return { status: 'ok' };
  }
}
