import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { AUTH_REQUIRED_ERROR, SESSION_INVALID_ERROR } from '../auth.constants';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import type { AuthenticatedRequest } from '../interfaces/auth.interfaces';
import { TokenService } from '../token.service';

/**
 * Global kimlik doğrulama guard'ı: @Public() olmayan her uç nokta Bearer access token ister.
 * Kullanıcı her istekte DB'den okunur; böylece pasife alma ve rol değişikliği ANINDA etki eder
 * (docs/crm-database.md: is_active "erişimi anında keser").
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenService: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request.headers.authorization);
    if (!token) {
      throw new UnauthorizedException(AUTH_REQUIRED_ERROR);
    }

    const payload = await this.tokenService.verifyAccessToken(token);
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, fullName: true, role: true, lastLoginAt: true, isActive: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException(SESSION_INVALID_ERROR);
    }

    request.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      lastLoginAt: user.lastLoginAt,
    };
    return true;
  }

  private extractBearerToken(header: string | undefined): string | undefined {
    if (typeof header !== 'string') {
      return undefined;
    }
    const [scheme, token, ...rest] = header.split(' ');
    return scheme?.toLowerCase() === 'bearer' && token && rest.length === 0 ? token : undefined;
  }
}
