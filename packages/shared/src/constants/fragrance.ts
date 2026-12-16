export const FRAGRANCE_FAMILIES = [
  'WOODY',
  'FLORAL',
  'ORIENTAL',
  'FRESH',
  'SPICY',
  'FRUITY',
  'CITRUS',
  'AROMATIC',
] as const;

export type FragranceFamily = (typeof FRAGRANCE_FAMILIES)[number];

export const FRAGRANCE_FAMILY_LABELS: Record<FragranceFamily, string> = {
  WOODY: 'Odunsu',
  FLORAL: 'Çiçeksi',
  ORIENTAL: 'Oryantal',
  FRESH: 'Ferah',
  SPICY: 'Baharatlı',
  FRUITY: 'Meyveli',
  CITRUS: 'Turunçgil',
  AROMATIC: 'Aromatik',
};

/** D&P Perfumum kataloğunda (products.fragrance_family) kullanılan resmi Türkçe koku aileleri. */
export const CATALOG_FRAGRANCE_FAMILIES = [
  'Odunsu',
  'Çiçeksi',
  'Oryantal',
  'Ferah',
  'Baharatlı',
  'Meyveli',
  'Turunçgil',
  'Aromatik',
] as const;

export type CatalogFragranceFamily = (typeof CATALOG_FRAGRANCE_FAMILIES)[number];

/** Müşteri tercih dizisinde (customers.preferred_families) tutulan normalize koku aileleri. */
export const NORMALIZED_FRAGRANCE_FAMILIES = [
  'odunsu',
  'ciceksi',
  'oryantal',
  'ferah',
  'baharatli',
  'meyveli',
  'turuncgil',
  'aromatik',
] as const;

export type NormalizedFragranceFamily = (typeof NORMALIZED_FRAGRANCE_FAMILIES)[number];

/**
 * D&P Perfumum gerçek şişe hacimleri (ml / cc):
 * - 50cc : Standart seri
 * - 55cc : Özel seri (Niche / Color Niche)
 * - 100cc: Standart ve Özel seri
 */
export const BOTTLE_SIZES_ML = [50, 55, 100] as const;

export type BottleSizeMl = (typeof BOTTLE_SIZES_ML)[number];
