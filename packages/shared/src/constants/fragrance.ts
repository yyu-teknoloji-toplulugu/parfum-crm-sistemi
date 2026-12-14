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

export const BOTTLE_SIZES_ML = [30, 50, 100] as const;

export type BottleSizeMl = (typeof BOTTLE_SIZES_ML)[number];
