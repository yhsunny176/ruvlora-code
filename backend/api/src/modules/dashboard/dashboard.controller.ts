import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DashboardSummaryQuerySchema, type DashboardSummaryQuery } from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CurrentUser, Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { DashboardService } from './dashboard.service';

/** Roles that see money figures on the dashboard. */
const REVENUE_ROLES = new Set(['owner', 'manager']);

@Controller('admin/dashboard')
@UseGuards(AuthGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  /** Counts for the admin home; revenue is left out for staff. */
  @Get('summary')
  @Roles('owner', 'manager', 'staff')
  async summary(
    @Query(new ZodValidationPipe(DashboardSummaryQuerySchema)) query: DashboardSummaryQuery,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.dashboardService.getSummary(query.range, REVENUE_ROLES.has(user.role));
  }
}
