import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { parseDurationToSeconds } from '../common/utils/duration.util';
import type { AppEnv } from '../config/env.validation';
import { SESSION_INVALID_ERROR, TOKEN_ALGORITHM, TOKEN_ISSUER } from './auth.constants';
import type {
  AccessTokenPayload,
  IssuedTokens,
  RefreshTokenPayload,
} from './interfaces/auth.interfaces';

@Injectable()
export class TokenService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  readonly accessTtlSeconds: number;
  readonly refreshTtlSeconds: number;

  constructor(
    private readonly jwtService: JwtService,
    config: ConfigService<AppEnv, true>,
  ) {
    this.accessSecret = config.get('JWT_ACCESS_SECRET', { infer: true });
    this.refreshSecret = config.get('JWT_REFRESH_SECRET', { infer: true });
    this.accessTtlSeconds = parseDurationToSeconds(
      config.get('JWT_ACCESS_EXPIRES_IN', { infer: true }),
    );
    this.refreshTtlSeconds = parseDurationToSeconds(
      config.get('JWT_REFRESH_EXPIRES_IN', { infer: true }),
    );
  }

  async issueTokenPair(userId: string): Promise<IssuedTokens> {
    const accessPayload: AccessTokenPayload = { sub: userId, typ: 'access' };
    const refreshPayload: RefreshTokenPayload = { sub: userId, typ: 'refresh', jti: randomUUID() };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.accessSecret,
        expiresIn: this.accessTtlSeconds,
        algorithm: TOKEN_ALGORITHM,
        issuer: TOKEN_ISSUER,
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.refreshSecret,
        expiresIn: this.refreshTtlSeconds,
        algorithm: TOKEN_ALGORITHM,
        issuer: TOKEN_ISSUER,
      }),
    ]);

    return {
      accessToken,
      expiresIn: this.accessTtlSeconds,
      refreshToken,
      refreshTokenHash: this.hashToken(refreshToken),
    };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    const payload = await this.verify<AccessTokenPayload>(token, this.accessSecret);
    if (payload.typ !== 'access' || !payload.sub) {
      throw new UnauthorizedException(SESSION_INVALID_ERROR);
    }
    return payload;
  }

  async verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
    const payload = await this.verify<RefreshTokenPayload>(token, this.refreshSecret);
    if (payload.typ !== 'refresh' || !payload.sub) {
      throw new UnauthorizedException(SESSION_INVALID_ERROR);
    }
    return payload;
  }

  /** Veritabanında saklanacak SHA-256 özeti (token yüksek entropili olduğu için yeterlidir). */
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /** Sabit zamanlı karşılaştırma ile token özetini saklanan özetle eşleştirir. */
  matchesStoredHash(token: string, storedHash: string): boolean {
    const candidate = Buffer.from(this.hashToken(token), 'hex');
    const stored = Buffer.from(storedHash, 'hex');
    return candidate.length === stored.length && timingSafeEqual(candidate, stored);
  }

  private async verify<T extends object>(token: string, secret: string): Promise<T> {
    try {
      return await this.jwtService.verifyAsync<T>(token, {
        secret,
        algorithms: [TOKEN_ALGORITHM],
        issuer: TOKEN_ISSUER,
      });
    } catch {
      // Hata ayrıntısı (imza/süre) istemciye verilmez.
      throw new UnauthorizedException(SESSION_INVALID_ERROR);
    }
  }
}
