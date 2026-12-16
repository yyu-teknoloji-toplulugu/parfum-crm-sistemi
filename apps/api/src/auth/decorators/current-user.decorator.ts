import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AUTH_REQUIRED_ERROR } from '../auth.constants';
import type { AuthenticatedRequest, AuthenticatedUser } from '../interfaces/auth.interfaces';

/** Guard'ın isteğe eklediği doğrulanmış kullanıcıyı parametre olarak verir. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) {
      throw new UnauthorizedException(AUTH_REQUIRED_ERROR);
    }
    return request.user;
  },
);
