/**
 * Query string içindeki boolean parametreleri ('true' | 'false' | '1' | '0') dönüştürür.
 * Geçersiz bir değer gelirse olduğu gibi bırakır ki `@IsBoolean()` 400 Bad Request döndürsün.
 */
export function transformOptionalBoolean({ value }: { value: unknown }): unknown {
  if (value === undefined || value === '') {
    return undefined;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') {
      return true;
    }
    if (normalized === 'false' || normalized === '0') {
      return false;
    }
  }
  return value;
}

/**
 * Query string veya form içindeki virgülle ayrılmış metinleri ya da metin dizilerini
 * temiz bir `string[]` dizisine çevirir (ör. `?notes=vanilya,oud` -> `['vanilya', 'oud']`).
 */
export function transformCsvOrStringArray({ value }: { value: unknown }): unknown {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) =>
      typeof item === 'string'
        ? item
            .split(',')
            .map((part) => part.trim())
            .filter((part) => part.length > 0)
        : [item],
    );
  }
  if (typeof value === 'string') {
    const parts = value
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    return parts.length > 0 ? parts : undefined;
  }
  return value;
}
