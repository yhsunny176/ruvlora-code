import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, type UserRole, type AuthenticatedUser } from './roles.decorator';

/**
 * Coarse role gate: the caller's role must be listed (owner always passes). There is no role
 * hierarchy; what a manager or staff member may do is decided by `@Can` keys (ADR-006).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const user = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>().user;

    if (!user || !user.role) {
      throw new ForbiddenException('Access denied: unauthenticated user');
    }

    if (user.role === 'owner' || requiredRoles.includes(user.role)) {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: required role (${requiredRoles.join(' or ')}) exceeds current role (${user.role})`,
    );
  }
}
