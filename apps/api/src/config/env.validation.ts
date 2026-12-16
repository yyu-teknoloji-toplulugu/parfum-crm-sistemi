import { z } from 'zod';
import { isValidDuration } from '../common/utils/duration.util';

const SECRET_MIN_LENGTH = 32;
const PLACEHOLDER_PREFIX = 'replace_with';

const durationSchema = (defaultValue: string) =>
  z
    .string()
    .default(defaultValue)
    .refine(isValidDuration, 'Süre biçimi geçersiz (örnek: 15m, 12h, 7d).');

const booleanStringSchema = (defaultValue: 'true' | 'false') =>
  z
    .enum(['true', 'false'])
    .default(defaultValue)
    .transform((value) => value === 'true');

const corsOriginsSchema = z
  .string()
  .default('http://localhost:3000')
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  )
  .pipe(
    z
      .array(
        z.string().refine((origin) => {
          try {
            // Sonda "/" olmamalı; joker (*) kesinlikle kabul edilmez.
            return new URL(origin).origin === origin;
          } catch {
            return false;
          }
        }, 'Her origin tam biçimde olmalı (örnek: http://localhost:3000, sonda / olmadan).'),
      )
      .min(1, 'En az bir origin tanımlanmalı.'),
  );

/**
 * Uygulama açılırken doğrulanan ortam değişkenleri.
 * .antigravityrules: Secret'lar yalnızca .env'den okunur, kod içine yazılmaz.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL zorunludur.'),

    JWT_ACCESS_SECRET: z
      .string()
      .min(SECRET_MIN_LENGTH, `En az ${SECRET_MIN_LENGTH} karakter olmalı.`),
    JWT_REFRESH_SECRET: z
      .string()
      .min(SECRET_MIN_LENGTH, `En az ${SECRET_MIN_LENGTH} karakter olmalı.`),
    JWT_ACCESS_EXPIRES_IN: durationSchema('15m'),
    JWT_REFRESH_EXPIRES_IN: durationSchema('7d'),
    COOKIE_SECURE: booleanStringSchema('false'),

    CORS_ORIGIN: corsOriginsSchema,
    TRUST_PROXY: booleanStringSchema('false'),

    THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
    THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
  })
  .superRefine((env, context) => {
    if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'Access ve refresh secret değerleri birbirinden farklı olmalı.',
      });
    }

    if (env.NODE_ENV === 'production') {
      for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
        if (env[key].startsWith(PLACEHOLDER_PREFIX)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: 'Üretimde örnek (placeholder) secret kullanılamaz.',
          });
        }
      }
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

/**
 * ConfigModule `validate` fonksiyonu. Hata mesajına değişken ADI ve kural yazılır;
 * secret değerleri asla yazılmaz.
 */
export function validateEnv(rawEnv: Record<string, unknown>): AppEnv {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join(' | ');
    throw new Error(`Geçersiz ortam değişkenleri -> ${problems}`);
  }

  return result.data;
}
