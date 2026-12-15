const DURATION_PATTERN = /^([1-9]\d*)([smhd])$/;

const UNIT_IN_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 60 * 60 * 24,
};

/** `15m`, `7d` gibi süre ifadelerinin geçerli olup olmadığını denetler. */
export function isValidDuration(value: string): boolean {
  return DURATION_PATTERN.test(value);
}

/** `15m` → 900, `7d` → 604800 (saniye). Geçersiz ifadede hata fırlatır. */
export function parseDurationToSeconds(value: string): number {
  const match = DURATION_PATTERN.exec(value);
  const amount = match?.[1];
  const unit = match?.[2];

  if (!amount || !unit) {
    throw new Error(`Geçersiz süre ifadesi. Beklenen biçim: 15m, 12h, 7d (s/m/h/d).`);
  }

  const unitSeconds = UNIT_IN_SECONDS[unit];
  if (unitSeconds === undefined) {
    throw new Error('Geçersiz süre birimi.');
  }

  return Number(amount) * unitSeconds;
}
