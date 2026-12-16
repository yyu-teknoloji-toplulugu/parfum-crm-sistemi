import { TR_MOBILE_PHONE_REGEX } from '@parfum-crm/shared';

const FORMATTING_CHARS_REGEX = /[\s\-().]/g;

/**
 * Kullanıcıdan gelen Türkiye GSM numarasını kanonik `05xxxxxxxxx` (11 hane) formatına çevirir.
 * Kabul edilen giriş örnekleri:
 *  - "0532 111 54 32"     -> "05321115432"
 *  - "+90 (532) 111-5432" -> "05321115432"
 *  - "905321115432"       -> "05321115432"
 *  - "5321115432"         -> "05321115432"
 * Geçersiz girişlerde `null` döner (hata mesajına ham girdi yansıtılmaz).
 */
export function normalizeTrPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }

  let cleaned = raw.trim().replace(FORMATTING_CHARS_REGEX, '');
  if (cleaned.length === 0) {
    return null;
  }

  if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  }

  if (!/^\d+$/.test(cleaned)) {
    return null;
  }

  if (cleaned.startsWith('0090') && cleaned.length === 14) {
    cleaned = `0${cleaned.slice(4)}`;
  } else if (cleaned.startsWith('90') && cleaned.length === 12) {
    cleaned = `0${cleaned.slice(2)}`;
  } else if (cleaned.startsWith('5') && cleaned.length === 10) {
    cleaned = `0${cleaned}`;
  }

  return TR_MOBILE_PHONE_REGEX.test(cleaned) ? cleaned : null;
}

/**
 * `05xxxxxxxxx` (yeni kanonik format) ve `905xxxxxxxxx` (mevcut seed formatı)
 * arasında tekillik kontrolü için her iki eşdeğer biçimi döndürür.
 */
export function buildEquivalentPhoneForms(normalized05Phone: string): [string, string] {
  const core10 = normalized05Phone.slice(1); // 5xxxxxxxxx
  return [`0${core10}`, `90${core10}`];
}

/**
 * Veritabanında `905xxxxxxxxx` veya `05xxxxxxxxx` olarak saklanan numarayı
 * yetkili `reveal-phone` yanıtında tutarlı `05xxxxxxxxx` formatında döndürür.
 */
export function toCanonicalDisplayPhone(storedPhone: string): string {
  return normalizeTrPhone(storedPhone) ?? storedPhone;
}

/**
 * KVKK uyumlu telefon maskeleme (`public.mask_phone` ile birebir uyumlu).
 * Örnekler:
 *  - "05321115432"  -> "053 *** *** 5432"
 *  - "905000015432" -> "905 *** *** 5432"
 */
export function maskPhone(rawPhone: string): string {
  if (rawPhone.length >= 10) {
    return `${rawPhone.slice(0, 3)} *** *** ${rawPhone.slice(-4)}`;
  }
  return `***${rawPhone.slice(-2)}`;
}
