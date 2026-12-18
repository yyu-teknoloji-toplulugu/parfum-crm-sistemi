export const PRODUCT_GENDERS = ['WOMEN', 'MEN_UNISEX'] as const;
export type ProductGender = (typeof PRODUCT_GENDERS)[number];

export const PRODUCT_GENDER_LABELS: Record<ProductGender, string> = {
  WOMEN: 'Kadın',
  MEN_UNISEX: 'Erkek / Unisex',
};

export const PRODUCT_SERIES_TYPES = ['STANDARD', 'SPECIAL_SERIES'] as const;
export type ProductSeriesType = (typeof PRODUCT_SERIES_TYPES)[number];

export const PRODUCT_SERIES_LABELS: Record<ProductSeriesType, string> = {
  STANDARD: 'Standart Seri',
  SPECIAL_SERIES: 'Özel Seri (Kutulu)',
};

export const PACKAGING_TYPES = ['STANDARD', 'SPECIAL_BOXED'] as const;
export type PackagingType = (typeof PACKAGING_TYPES)[number];

export const CONTACT_CHANNELS = [
  'IN_STORE',
  'PHONE',
  'WHATSAPP',
  'INSTAGRAM',
  'TIKTOK',
] as const;
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];

export const CONTACT_CHANNEL_LABELS: Record<ContactChannel, string> = {
  IN_STORE: 'Mağaza İçi',
  PHONE: 'Telefon',
  WHATSAPP: 'WhatsApp',
  INSTAGRAM: 'Instagram',
  TIKTOK: 'TikTok',
};

export const ORDER_STATUSES = [
  'COMPLETED',
  'MISSING_ITEM',
  'CANCELLED',
  'REFUNDED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ITEM_FULFILLMENT_STATUSES = ['DELIVERED', 'MISSING'] as const;
export type ItemFulfillmentStatus = (typeof ITEM_FULFILLMENT_STATUSES)[number];

export const PAYMENT_METHODS = ['CASH', 'CARD', 'TRANSFER', 'MIXED'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  COMPLETED: 'Tamamlandı',
  MISSING_ITEM: 'Eksik Ürün Var',
  CANCELLED: 'İptal',
  REFUNDED: 'İade',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Nakit',
  CARD: 'Kart',
  TRANSFER: 'Havale / EFT',
  MIXED: 'Karma',
};

/**
 * Veritabanı `chk_products_code_format` kısıtıyla birebir uyumlu D&P ürün kodu deseni.
 * Örnek geçerli kodlar: A1, C20, TY11, U-C4, U-TY11, U-M5
 */
export const DP_PRODUCT_CODE_REGEX = /^(U-)?[A-Z]{1,2}[0-9]+$/;

/** KVKK uyumlu kanonik Türkiye cep telefonu formatı (05xxxxxxxxx — 11 hane). */
export const TR_MOBILE_PHONE_REGEX = /^05\d{9}$/;
