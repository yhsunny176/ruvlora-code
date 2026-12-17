import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  AdminWishlistQuerySchema,
  WishlistProductIdSchema,
  type AdminWishlistQuery,
} from '@ruvlora/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthGuard } from '../auth/auth.guard';
import { Can } from '../auth/can.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CurrentUser, Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { PermissionsService } from '../permissions/permissions.service';
import { WishlistAdminService } from './wishlist-admin.service';

/** Wishlist report (Sales). Customer phone and email need `customers.view` as well. */
@Controller('admin/wishlists')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
@Can('reports.view')
export class WishlistAdminController {
  constructor(
    private readonly report: WishlistAdminService,
    private readonly permissions: PermissionsService,
  ) {}

  @Get()
  list(@Query(new ZodValidationPipe(AdminWishlistQuerySchema)) query: AdminWishlistQuery) {
    return this.report.list(query);
  }

  @Get(':productId/customers')
  async customers(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', new ZodValidationPipe(WishlistProductIdSchema)) productId: string,
  ) {
    return this.report.customers(productId, await this.seesContacts(user));
  }

  private async seesContacts(user: AuthenticatedUser): Promise<boolean> {
    if (user.role === 'owner') return true;
    if (user.role !== 'manager' && user.role !== 'staff') return false;
    return (await this.permissions.forAdmin({ id: user.id, role: user.role })).includes(
      'customers.view',
    );
  }
}
