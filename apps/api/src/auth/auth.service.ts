import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuditAction, AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { GENERIC_LOGIN_ERROR, SESSION_INVALID_ERROR } from './auth.constants';
import type { LoginDto } from './dto/login.dto';
import type { AuthenticatedUser, AuthSessionResult } from './interfaces/auth.interfaces';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

const PROFILE_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  lastLoginAt: true,
} as const;

type LoginFailureReason = 'UNKNOWN_USER' | 'BAD_PASSWORD' | 'INACTIVE_USER';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly auditService: AuditService,
  ) {}

  async login(dto: LoginDto, ipAddress?: string): Promise<AuthSessionResult> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    if (!user) {
      await this.passwordService.burnVerificationTime(dto.password);
      await this.recordLoginFailure(null, 'UNKNOWN_USER', ipAddress);
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const passwordValid = await this.passwordService.verify(user.passwordHash, dto.password);
    if (!passwordValid || !user.isActive) {
      await this.recordLoginFailure(
        user.id,
        passwordValid ? 'INACTIVE_USER' : 'BAD_PASSWORD',
        ipAddress,
      );
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const upgradedHash = this.passwordService.needsRehash(user.passwordHash)
      ? await this.passwordService.hash(dto.password)
      : undefined;

    const tokens = await this.tokenService.issueTokenPair(user.id);
    const profile = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        refreshTokenHash: tokens.refreshTokenHash,
        lastLoginAt: new Date(),
        ...(upgradedHash ? { passwordHash: upgradedHash } : {}),
      },
      select: PROFILE_SELECT,
    });

    await this.auditService.record({
      action: AuditAction.AUTH_LOGIN,
      entityType: 'user',
      actorUserId: user.id,
      entityId: user.id,
      ipAddress,
    });

    return this.toSession(tokens, profile);
  }

  /**
   * Refresh token rotasyonu: her kullanımda yeni token üretilir, eskisi geçersiz olur.
   * Eski (zaten döndürülmüş) bir token tekrar gelirse çalınma şüphesiyle oturum iptal edilir.
   */
  async refresh(refreshToken: string | undefined, ipAddress?: string): Promise<AuthSessionResult> {
    if (!refreshToken) {
      throw new UnauthorizedException(SESSION_INVALID_ERROR);
    }

    const payload = await this.tokenService.verifyRefreshToken(refreshToken);
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });

    if (!user || !user.isActive || !user.refreshTokenHash) {
      throw new UnauthorizedException(SESSION_INVALID_ERROR);
    }

    if (!this.tokenService.matchesStoredHash(refreshToken, user.refreshTokenHash)) {
      await this.prisma.user.update({ where: { id: user.id }, data: { refreshTokenHash: null } });
      await this.auditService.record({
        action: AuditAction.AUTH_REFRESH_REUSE,
        entityType: 'user',
        actorUserId: user.id,
        entityId: user.id,
        ipAddress,
      });
      throw new UnauthorizedException(SESSION_INVALID_ERROR);
    }

    const tokens = await this.tokenService.issueTokenPair(user.id);

    // Aynı token ile eşzamanlı iki istek gelirse yalnızca biri kazanır (koşullu güncelleme).
    const rotated = await this.prisma.user.updateMany({
      where: { id: user.id, refreshTokenHash: user.refreshTokenHash },
      data: { refreshTokenHash: tokens.refreshTokenHash },
    });
    if (rotated.count !== 1) {
      throw new UnauthorizedException(SESSION_INVALID_ERROR);
    }

    return this.toSession(tokens, user);
  }

  /** İdempotent: geçersiz/eksik token olsa bile hata vermez; cookie'yi controller temizler. */
  async logout(refreshToken: string | undefined, ipAddress?: string): Promise<void> {
    if (!refreshToken) {
      return;
    }

    try {
      const payload = await this.tokenService.verifyRefreshToken(refreshToken);
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, refreshTokenHash: true },
      });

      if (
        user?.refreshTokenHash &&
        this.tokenService.matchesStoredHash(refreshToken, user.refreshTokenHash)
      ) {
        await this.prisma.user.update({ where: { id: user.id }, data: { refreshTokenHash: null } });
        await this.auditService.record({
          action: AuditAction.AUTH_LOGOUT,
          entityType: 'user',
          actorUserId: user.id,
          entityId: user.id,
          ipAddress,
        });
      }
    } catch (error) {
      if (!(error instanceof UnauthorizedException)) {
        throw error;
      }
    }
  }

  private toSession(
    tokens: { accessToken: string; expiresIn: number; refreshToken: string },
    user: AuthenticatedUser,
  ): AuthSessionResult {
    return {
      accessToken: tokens.accessToken,
      expiresIn: tokens.expiresIn,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        lastLoginAt: user.lastLoginAt,
      },
    };
  }

  /** KVKK: e-posta/ad kaydedilmez; yalnızca neden kodu ve (varsa) kullanıcı kimliği. */
  private recordLoginFailure(
    userId: string | null,
    reason: LoginFailureReason,
    ipAddress?: string,
  ): Promise<void> {
    return this.auditService.record({
      action: AuditAction.AUTH_LOGIN_FAILED,
      entityType: 'user',
      actorUserId: userId,
      entityId: userId,
      metadata: { reason },
      ipAddress,
    });
  }
}
