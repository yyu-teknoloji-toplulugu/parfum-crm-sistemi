import type { ComponentPropsWithoutRef } from 'react';
import {
  FRAGRANCE_FAMILY_LABELS,
  PRODUCT_GENDER_LABELS,
  PRODUCT_SERIES_LABELS,
  type CatalogFragranceFamily,
  type FragranceFamily,
  type NormalizedFragranceFamily,
  type PackagingType,
  type ProductGender,
  type ProductSeriesType,
} from '@parfum-crm/shared';
import { cn } from '@/lib/utils';

export interface FragranceBadgeStyle {
  label: string;
  className: string;
  dotClassName: string;
}

/**
 * docs/design-system.md Bölüm 2.2 resmi koku ailesi renk belirteçleri (WCAG 2.1 AA+/AAA).
 */
export const FRAGRANCE_BADGE_STYLES: Record<FragranceFamily, FragranceBadgeStyle> = {
  WOODY: {
    label: FRAGRANCE_FAMILY_LABELS.WOODY,
    className: 'bg-[#F5EFE6] text-[#6B3F1D] border-[#DFCBB3]',
    dotClassName: 'bg-[#6B3F1D]',
  },
  FLORAL: {
    label: FRAGRANCE_FAMILY_LABELS.FLORAL,
    className: 'bg-[#FDF2F8] text-[#9D174D] border-[#FBCFE8]',
    dotClassName: 'bg-[#9D174D]',
  },
  ORIENTAL: {
    label: FRAGRANCE_FAMILY_LABELS.ORIENTAL,
    className: 'bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]',
    dotClassName: 'bg-[#5B21B6]',
  },
  FRESH: {
    label: FRAGRANCE_FAMILY_LABELS.FRESH,
    className: 'bg-[#ECFEFF] text-[#155E75] border-[#A5F3FC]',
    dotClassName: 'bg-[#155E75]',
  },
  SPICY: {
    label: FRAGRANCE_FAMILY_LABELS.SPICY,
    className: 'bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]',
    dotClassName: 'bg-[#9A3412]',
  },
  FRUITY: {
    label: FRAGRANCE_FAMILY_LABELS.FRUITY,
    className: 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]',
    dotClassName: 'bg-[#9F1239]',
  },
  CITRUS: {
    label: FRAGRANCE_FAMILY_LABELS.CITRUS,
    className: 'bg-[#FEFCE8] text-[#854D0E] border-[#FEF08A]',
    dotClassName: 'bg-[#854D0E]',
  },
  AROMATIC: {
    label: FRAGRANCE_FAMILY_LABELS.AROMATIC,
    className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    dotClassName: 'bg-[#065F46]',
  },
};

const FAMILY_LOOKUP: Record<string, FragranceFamily> = {
  woody: 'WOODY',
  odunsu: 'WOODY',
  floral: 'FLORAL',
  ciceksi: 'FLORAL',
  oriental: 'ORIENTAL',
  oryantal: 'ORIENTAL',
  fresh: 'FRESH',
  ferah: 'FRESH',
  spicy: 'SPICY',
  baharatli: 'SPICY',
  fruity: 'FRUITY',
  meyveli: 'FRUITY',
  citrus: 'CITRUS',
  turuncgil: 'CITRUS',
  aromatic: 'AROMATIC',
  aromatik: 'AROMATIC',
};

function normalizeLookupKey(raw: string): string {
  return raw
    .trim()
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .toLowerCase();
}

export type FragranceFamilyInput =
  | FragranceFamily
  | CatalogFragranceFamily
  | NormalizedFragranceFamily
  | string;

export function resolveFragranceFamily(
  value: FragranceFamilyInput,
): FragranceFamily | null {
  const normalized = normalizeLookupKey(value);
  return FAMILY_LOOKUP[normalized] ?? null;
}

export interface FragranceBadgeProps
  extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  family: FragranceFamilyInput;
  size?: 'sm' | 'md';
  showDot?: boolean;
}

export function FragranceBadge({
  family,
  size = 'md',
  showDot = true,
  className,
  ...props
}: FragranceBadgeProps) {
  const resolved = resolveFragranceFamily(family);
  const style = resolved ? FRAGRANCE_BADGE_STYLES[resolved] : null;
  const label = style ? style.label : family;

  return (
    <span
      data-slot="fragrance-badge"
      data-family={resolved ?? 'UNKNOWN'}
      aria-label={`Koku ailesi: ${label}`}
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap leading-4',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        style
          ? style.className
          : 'border-[#E4E2DC] bg-[#F1EFEA] text-[#4B5563]',
        className,
      )}
      {...props}
    >
      {showDot && (
        <span
          aria-hidden="true"
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            style ? style.dotClassName : 'bg-[#6B7280]',
          )}
        />
      )}
      <span>{label}</span>
    </span>
  );
}

export interface GenderBadgeProps
  extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  gender: ProductGender;
  size?: 'sm' | 'md';
}

export function GenderBadge({
  gender,
  size = 'md',
  className,
  ...props
}: GenderBadgeProps) {
  const label = PRODUCT_GENDER_LABELS[gender];
  const colorClasses =
    gender === 'WOMEN'
      ? 'bg-[#FAF5FF] text-[#6B21A8] border-[#E9D5FF]'
      : 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]';

  return (
    <span
      data-slot="gender-badge"
      data-gender={gender}
      aria-label={`Cinsiyet kategorisi: ${label}`}
      className={cn(
        'inline-flex w-fit shrink-0 items-center rounded-full border font-semibold whitespace-nowrap leading-4',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        colorClasses,
        className,
      )}
      {...props}
    >
      {label}
    </span>
  );
}

export interface SeriesBadgeProps
  extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  series: ProductSeriesType | PackagingType;
  size?: 'sm' | 'md';
}

export function SeriesBadge({
  series,
  size = 'md',
  className,
  ...props
}: SeriesBadgeProps) {
  const isSpecial = series === 'SPECIAL_SERIES' || series === 'SPECIAL_BOXED';
  const label = isSpecial
    ? PRODUCT_SERIES_LABELS.SPECIAL_SERIES
    : PRODUCT_SERIES_LABELS.STANDARD;

  return (
    <span
      data-slot="series-badge"
      data-series={series}
      aria-label={`Seri tipi: ${label}`}
      className={cn(
        'inline-flex w-fit shrink-0 items-center rounded-full border font-semibold whitespace-nowrap leading-4',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        isSpecial
          ? 'border-[#FCD34D] bg-[#FEF3C7] text-[#78350F]'
          : 'border-[#E4E2DC] bg-[#F1EFEA] text-[#4B5563]',
        className,
      )}
      {...props}
    >
      {label}
    </span>
  );
}
