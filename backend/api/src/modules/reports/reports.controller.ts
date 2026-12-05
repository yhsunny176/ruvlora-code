import { Controller, Get, Header, Query, Res, UseGuards } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import {
  SalesOrdersQuerySchema,
  SalesReportQuerySchema,
  salesReportCsv,
  type SalesOrdersQuery,
  type SalesReportQuery,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ReportsService } from './reports.service';

/** Sales figures; any admin role (owner decision 2026-11-30: no new role limits). */
@Controller('admin/reports')
@UseGuards(AuthGuard, RolesGuard)
@Roles('owner', 'manager', 'staff')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('sales')
  async sales(@Query(new ZodValidationPipe(SalesReportQuerySchema)) query: SalesReportQuery) {
    return this.reportsService.getSalesReport(query);
  }

  /** One row per order (customer, items, discounts, totals) for the period; table-first report. */
  @Get('sales/orders')
  async salesOrders(@Query(new ZodValidationPipe(SalesOrdersQuerySchema)) query: SalesOrdersQuery) {
    return this.reportsService.getSalesOrders(query);
  }

  /** Same rows as `GET sales`, as a CSV download. */
  @Get('sales/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async salesCsv(
    @Query(new ZodValidationPipe(SalesReportQuerySchema)) query: SalesReportQuery,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const report = await this.reportsService.getSalesReport(query);
    reply.header(
      'Content-Disposition',
      `attachment; filename="sales-${query.groupBy}-${query.from}-to-${query.to}.csv"`,
    );
    return salesReportCsv(report);
  }
}
