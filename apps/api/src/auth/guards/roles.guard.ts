import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@parfum-crm/shared';
import { AUTH_REQUIRED_ERROR, FORBIDDEN_ERROR } from '../auth.constants';
import { ROLES_KEY } from '../decorators/roles.decorator';
import type { AuthenticatedRequest } from '../interfaces/auth.interfaces';

/** @Roles(...) ile belirtilen rollerden biri yoksa 403 Forbidden döner. JwtAuthGuard'dan SONRA çalışır. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user) {
      // @Public() bir uç noktaya yanlışlıkla @Roles eklenirse güvenli tarafta kal.
      throw new UnauthorizedException(AUTH_REQUIRED_ERROR);
    }
    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(FORBIDDEN_ERROR);
    }
    return true;
  }
}
