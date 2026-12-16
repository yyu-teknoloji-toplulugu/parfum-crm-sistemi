/**
 * `@prisma/client` generate gerektiren hata sınıflarını doğrudan import etmeden
 * Prisma hata kodlarını (ör. P2002 = unique constraint, P2025 = record not found) güvenli kontrol eder.
 */
export function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
}

/** SQL LIKE kalıplarında `%`, `_` ve `\` joker karakterlerini güvenli biçimde kaçışlar. */
export function escapeSqlLike(input: string): string {
  return input.replace(/[\\%_]/g, (char) => `\\${char}`);
}
