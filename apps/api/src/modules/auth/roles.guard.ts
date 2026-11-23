import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, type UserRole, type AuthenticatedUser } from './roles.decorator';

// Role hierarchy definition
const ROLE_HIERARCHY: Record<UserRole, number> = {
  owner: 4,
  manager: 3,
  staff: 2,
  customer: 1,
};

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): Promise<boolean> | boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;

    if (!user || !user.role) {
      throw new ForbiddenException('Access denied: unauthenticated user');
    }

    // Owner has superuser access to all resources
    if (user.role === 'owner') {
      return true;
    }

    // Direct match check
    const hasDirectRole = requiredRoles.includes(user.role);
    if (hasDirectRole) {
      return true;
    }

    // Hierarchy check: Manager can access staff-level resources
    const userLevel = ROLE_HIERARCHY[user.role] || 0;
    const minRequiredLevel = Math.min(...requiredRoles.map((r) => ROLE_HIERARCHY[r] || 0));

    if (userLevel >= minRequiredLevel) {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: required role (${requiredRoles.join(' or ')}) exceeds current role (${user.role})`,
    );
  }
}
