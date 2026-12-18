const TR_CHAR_MAP: Record<string, string> = {
  Ç: 'c',
  ç: 'c',
  Ğ: 'g',
  ğ: 'g',
  I: 'i',
  İ: 'i',
  ı: 'i',
  Ö: 'o',
  ö: 'o',
  Ş: 's',
  ş: 's',
  Ü: 'u',
  ü: 'u',
};

const TR_CHAR_REGEX = /[ÇçĞğIİıÖöŞşÜü]/g;

/**
 * PostgreSQL `public.normalize_tr_search` fonksiyonuyla birebir uyumlu
 * Türkçe karakter ve aksan duyarsız küçük harf normalizasyonu.
 * Örnek: "Oğuz ÇELİK" -> "oguz celik", "Çiçeksi" -> "ciceksi"
 */
export function normalizeTrSearch(input: string): string {
  return input
    .replace(TR_CHAR_REGEX, (ch) => TR_CHAR_MAP[ch] ?? ch)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Müşteri tercih dizileri (`preferred_families`, `preferred_notes`) ve nota filtreleri için
 * elemanları Türkçe-normalize eder, boşları eler ve tekilleştirir.
 */
export function normalizeTrStringArray(values: readonly string[]): string[] {
  const unique = new Set<string>();
  for (const raw of values) {
    if (typeof raw !== 'string') {
      continue;
    }
    const normalized = normalizeTrSearch(raw);
    if (normalized.length > 0) {
      unique.add(normalized);
    }
  }
  return Array.from(unique);
}

/**
 * Ürün koku piramidi (`topNotes`, `middleNotes`, `baseNotes`) için orijinal Türkçe yazımı
 * koruyarak baş/son boşlukları temizler ve tekrar eden değerleri kaldırır.
 */
export function sanitizeDisplayStringArray(values: readonly string[]): string[] {
  const seenNormalized = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    if (typeof raw !== 'string') {
      continue;
    }
    const trimmed = raw.trim().replace(/\s+/g, ' ');
    if (trimmed.length === 0) {
      continue;
    }
    const key = normalizeTrSearch(trimmed);
    if (!seenNormalized.has(key)) {
      seenNormalized.add(key);
      result.push(trimmed);
    }
  }
  return result;
}
