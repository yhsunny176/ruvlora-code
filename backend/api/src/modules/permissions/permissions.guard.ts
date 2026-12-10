import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PermissionKey } from '@ruvlora/shared';
import { CAN_KEY } from '../auth/can.decorator';
import type { AuthenticatedUser } from '../auth/roles.decorator';
import { PermissionsService } from './permissions.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissions: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const key = this.reflector.getAllAndOverride<PermissionKey | undefined>(CAN_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!key) return true;

    const user = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>().user;
    if (user?.role === 'owner') return true;
    if (
      (user?.role === 'manager' || user?.role === 'staff') &&
      (await this.permissions.forAdmin({ id: user.id, role: user.role })).includes(key)
    ) {
      return true;
    }
    throw new ForbiddenException("You don't have permission to do this. Ask the owner for access.");
  }
}
