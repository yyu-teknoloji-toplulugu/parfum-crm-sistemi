import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AppEnv } from '../config/env.validation';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from './auth.constants';
import { TokenService } from './token.service';

/** Refresh token cookie'sinin tek yönetim noktası: HttpOnly + SameSite=Strict (+ Secure). */
@Injectable()
export class RefreshCookieService {
  private readonly secure: boolean;

  constructor(
    config: ConfigService<AppEnv, true>,
    private readonly tokenService: TokenService,
  ) {
    this.secure = config.get('COOKIE_SECURE', { infer: true });
  }

  set(reply: FastifyReply, refreshToken: string): void {
    reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
      ...this.baseOptions(),
      maxAge: this.tokenService.refreshTtlSeconds,
    });
  }

  clear(reply: FastifyReply): void {
    reply.clearCookie(REFRESH_COOKIE_NAME, this.baseOptions());
  }

  read(request: FastifyRequest): string | undefined {
    const value = request.cookies?.[REFRESH_COOKIE_NAME];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }

  private baseOptions() {
    return {
      httpOnly: true,
      secure: this.secure,
      sameSite: 'strict' as const,
      path: REFRESH_COOKIE_PATH,
    };
  }
}
