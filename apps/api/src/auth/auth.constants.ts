/** Refresh token cookie adı ve kapsamı: yalnızca /api/auth yollarına gönderilir. */
export const REFRESH_COOKIE_NAME = 'refresh_token';
export const REFRESH_COOKIE_PATH = '/api/auth';

export const TOKEN_ISSUER = 'parfum-crm-api';
export const TOKEN_ALGORITHM = 'HS256';

/** Brute-force koruması: IP başına dakikalık limitler (@nestjs/throttler, ttl ms). */
export const AUTH_THROTTLE = {
  login: { limit: 5, ttl: 60_000 },
  refresh: { limit: 20, ttl: 60_000 },
} as const;

/** Kullanıcı numaralandırmayı önlemek için tüm giriş hatalarında aynı mesaj döner. */
export const GENERIC_LOGIN_ERROR = 'E-posta veya parola hatalı.';
export const AUTH_REQUIRED_ERROR = 'Kimlik doğrulaması gerekli.';
export const SESSION_INVALID_ERROR = 'Oturum geçersiz veya süresi dolmuş.';
export const FORBIDDEN_ERROR = 'Bu işlem için yetkiniz bulunmuyor.';
