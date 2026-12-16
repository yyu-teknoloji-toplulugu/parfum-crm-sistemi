import type { UserRole } from '@parfum-crm/shared';
import type { FastifyRequest } from 'fastify';

/** Guard tarafından DB'den okunup isteğe eklenen, parola/token özeti içermeyen kullanıcı bilgisi. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  lastLoginAt: Date | null;
}

export type AuthenticatedRequest = FastifyRequest & { user?: AuthenticatedUser };

export interface AccessTokenPayload {
  sub: string;
  typ: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  typ: 'refresh';
  jti: string;
}

export interface IssuedTokens {
  accessToken: string;
  /** Access token ömrü (saniye). */
  expiresIn: number;
  refreshToken: string;
  /** Veritabanına yazılacak SHA-256 özeti (düz token asla saklanmaz). */
  refreshTokenHash: string;
}

export interface AuthSessionResult {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  user: AuthenticatedUser;
}
