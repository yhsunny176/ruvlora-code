import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DashboardSummaryQuerySchema, type DashboardSummaryQuery } from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Can } from '../auth/can.decorator';
import { CurrentUser, Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { PermissionsService } from '../permissions/permissions.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { DashboardService } from './dashboard.service';

@Controller('admin/dashboard')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly permissions: PermissionsService,
  ) {}

  private async seesRevenue(user: AuthenticatedUser): Promise<boolean> {
    if (user.role === 'owner') return true;
    if (user.role !== 'manager' && user.role !== 'staff') return false;
    return (await this.permissions.forAdmin({ id: user.id, role: user.role })).includes(
      'dashboard.revenue',
    );
  }

  /** Counts for the admin home; revenue is left out unless the caller holds `dashboard.revenue`. */
  @Get('summary')
  @Roles('owner', 'manager', 'staff')
  @Can('dashboard.view')
  async summary(
    @Query(new ZodValidationPipe(DashboardSummaryQuerySchema)) query: DashboardSummaryQuery,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.dashboardService.getSummary(query.range, await this.seesRevenue(user));
  }
}
