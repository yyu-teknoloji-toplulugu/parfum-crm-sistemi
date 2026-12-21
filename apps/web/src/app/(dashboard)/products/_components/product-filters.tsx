'use client';

import {
  BOTTLE_SIZES_ML,
  FRAGRANCE_FAMILIES,
  FRAGRANCE_FAMILY_LABELS,
  PRODUCT_GENDER_LABELS,
  type BottleSizeMl,
  type CatalogFragranceFamily,
  type ProductGender,
  type ProductSeriesType,
} from '@parfum-crm/shared';
import {
  AlertTriangle,
  EyeOff,
  PackageX,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { FRAGRANCE_BADGE_STYLES } from '@/components/crm';
import { cn } from '@/lib/utils';

export interface ProductFilterState {
  search: string;
  notes: string;
  gender?: ProductGender;
  seriesType?: ProductSeriesType;
  fragranceFamily?: CatalogFragranceFamily;
  volumeMl?: BottleSizeMl;
  lowStockOnly: boolean;
  outOfStockOnly: boolean;
  includeInactive: boolean;
}

export const INITIAL_PRODUCT_FILTERS: ProductFilterState = {
  search: '',
  notes: '',
  gender: undefined,
  seriesType: undefined,
  fragranceFamily: undefined,
  volumeMl: undefined,
  lowStockOnly: false,
  outOfStockOnly: false,
  includeInactive: false,
};

interface ProductFiltersProps {
  filters: ProductFilterState;
  isOwner: boolean;
  hasActiveFilters: boolean;
  onChange: (next: ProductFilterState) => void;
  onReset: () => void;
}

const SEGMENT_BUTTON_BASE =
  'inline-flex min-h-12 items-center justify-center rounded-lg border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-[42px]';

export function ProductFilters({
  filters,
  isOwner,
  hasActiveFilters,
  onChange,
  onReset,
}: ProductFiltersProps) {
  function updateField<K extends keyof ProductFilterState>(
    key: K,
    value: ProductFilterState[K],
  ) {
    onChange({
      ...filters,
      [key]: value,
    });
  }

  return (
    <section
      aria-label="Parfüm kataloğu filtreleri"
      className="space-y-4 rounded-xl border border-crm-border bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.06)] md:p-5"
    >
      {/* 1. Satır: D&P Kodu ve Koku Notası arama alanları */}
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label
            htmlFor="catalog-code-search"
            className="mb-1.5 block text-[13px] font-medium text-crm-muted"
          >
            D&P Kodu veya Katalog Araması
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-crm-muted"
            />
            <input
              id="catalog-code-search"
              type="text"
              value={filters.search}
              onChange={(event) => updateField('search', event.target.value)}
              placeholder="Örn: A10, C20, U-C4, Oryantal..."
              className="h-12 w-full rounded-lg border border-[#C7C3BA] bg-crm-canvas pl-10 pr-12 text-sm text-crm-ink placeholder:text-[#6B7280] transition-colors focus:border-crm-focus focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:h-11"
            />
            {filters.search.length > 0 && (
              <button
                type="button"
                aria-label="Kod aramasını temizle"
                onClick={() => updateField('search', '')}
                className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-md text-crm-muted hover:bg-crm-subtle hover:text-crm-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="catalog-notes-search"
            className="mb-1.5 block text-[13px] font-medium text-crm-muted"
          >
            Koku Notası (virgülle çoklu arama)
          </label>
          <div className="relative">
            <Sparkles
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-crm-muted"
            />
            <input
              id="catalog-notes-search"
              type="text"
              value={filters.notes}
              onChange={(event) => updateField('notes', event.target.value)}
              placeholder="Örn: vanilya, sedir, bergamot..."
              className="h-12 w-full rounded-lg border border-[#C7C3BA] bg-crm-canvas pl-10 pr-12 text-sm text-crm-ink placeholder:text-[#6B7280] transition-colors focus:border-crm-focus focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:h-11"
            />
            {filters.notes.length > 0 && (
              <button
                type="button"
                aria-label="Nota filtresini temizle"
                onClick={() => updateField('notes', '')}
                className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-md text-crm-muted hover:bg-crm-subtle hover:text-crm-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Satır: Cinsiyet, Seri, Hacim ve Stok Durumu segmentleri */}
      <div className="flex flex-wrap items-end gap-4">
        <fieldset className="space-y-1.5">
          <legend className="text-[13px] font-medium text-crm-muted">
            Cinsiyet
          </legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { value: undefined, label: 'Tümü' },
                { value: 'WOMEN', label: PRODUCT_GENDER_LABELS.WOMEN },
                { value: 'MEN_UNISEX', label: PRODUCT_GENDER_LABELS.MEN_UNISEX },
              ] as const
            ).map((option) => {
              const active = filters.gender === option.value;
              return (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateField('gender', option.value)}
                  className={cn(
                    SEGMENT_BUTTON_BASE,
                    active
                      ? 'border-crm-primary bg-crm-primary text-white'
                      : 'border-[#C7C3BA] bg-white text-crm-ink hover:bg-crm-subtle',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="space-y-1.5">
          <legend className="text-[13px] font-medium text-crm-muted">
            Seri
          </legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { value: undefined, label: 'Tümü' },
                { value: 'STANDARD', label: 'Standart' },
                { value: 'SPECIAL_SERIES', label: 'Özel Seri' },
              ] as const
            ).map((option) => {
              const active = filters.seriesType === option.value;
              return (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateField('seriesType', option.value)}
                  className={cn(
                    SEGMENT_BUTTON_BASE,
                    active
                      ? option.value === 'SPECIAL_SERIES'
                        ? 'border-[#A16207] bg-[#A16207] text-white'
                        : 'border-crm-primary bg-crm-primary text-white'
                      : 'border-[#C7C3BA] bg-white text-crm-ink hover:bg-crm-subtle',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="space-y-1.5">
          <legend className="text-[13px] font-medium text-crm-muted">
            Hacim
          </legend>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={filters.volumeMl === undefined}
              onClick={() => updateField('volumeMl', undefined)}
              className={cn(
                SEGMENT_BUTTON_BASE,
                filters.volumeMl === undefined
                  ? 'border-crm-primary bg-crm-primary text-white'
                  : 'border-[#C7C3BA] bg-white text-crm-ink hover:bg-crm-subtle',
              )}
            >
              Tümü
            </button>
            {BOTTLE_SIZES_ML.map((size) => {
              const active = filters.volumeMl === size;
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updateField('volumeMl', active ? undefined : size)
                  }
                  className={cn(
                    SEGMENT_BUTTON_BASE,
                    'font-mono tabular-nums',
                    active
                      ? 'border-crm-primary bg-crm-primary text-white'
                      : 'border-[#C7C3BA] bg-white text-crm-ink hover:bg-crm-subtle',
                  )}
                >
                  {size}cc
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="space-y-1.5">
          <legend className="text-[13px] font-medium text-crm-muted">
            Stok Durumu
          </legend>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={filters.lowStockOnly}
              onClick={() =>
                onChange({
                  ...filters,
                  lowStockOnly: !filters.lowStockOnly,
                  outOfStockOnly: false,
                })
              }
              className={cn(
                SEGMENT_BUTTON_BASE,
                'gap-2',
                filters.lowStockOnly
                  ? 'border-[#D97706] bg-[#FFFBEB] font-semibold text-[#92400E]'
                  : 'border-[#C7C3BA] bg-white text-crm-ink hover:bg-crm-subtle',
              )}
            >
              <AlertTriangle
                aria-hidden="true"
                className={cn(
                  'size-4',
                  filters.lowStockOnly ? 'text-[#D97706]' : 'text-crm-muted',
                )}
              />
              <span>Kritik Stok</span>
            </button>

            <button
              type="button"
              aria-pressed={filters.outOfStockOnly}
              onClick={() =>
                onChange({
                  ...filters,
                  outOfStockOnly: !filters.outOfStockOnly,
                  lowStockOnly: false,
                })
              }
              className={cn(
                SEGMENT_BUTTON_BASE,
                'gap-2',
                filters.outOfStockOnly
                  ? 'border-[#DC2626] bg-[#FEF2F2] font-semibold text-[#991B1B]'
                  : 'border-[#C7C3BA] bg-white text-crm-ink hover:bg-crm-subtle',
              )}
            >
              <PackageX
                aria-hidden="true"
                className={cn(
                  'size-4',
                  filters.outOfStockOnly ? 'text-[#DC2626]' : 'text-crm-muted',
                )}
              />
              <span>Stok Tükendi</span>
            </button>

            {isOwner && (
              <button
                type="button"
                aria-pressed={filters.includeInactive}
                onClick={() =>
                  updateField('includeInactive', !filters.includeInactive)
                }
                className={cn(
                  SEGMENT_BUTTON_BASE,
                  'gap-2',
                  filters.includeInactive
                    ? 'border-crm-primary bg-crm-subtle font-semibold text-crm-primary'
                    : 'border-[#C7C3BA] bg-white text-crm-muted hover:bg-crm-subtle hover:text-crm-ink',
                )}
              >
                <EyeOff aria-hidden="true" className="size-4" />
                <span>Pasifleri Göster</span>
              </button>
            )}
          </div>
        </fieldset>
      </div>

      {/* 3. Satır: 8 Resmi Koku Ailesi filtre çipleri + Temizle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-crm-border pt-3.5">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Koku ailesi filtresi</legend>
          <span className="mr-1 text-[13px] font-medium text-crm-muted">
            Koku Ailesi:
          </span>

          <button
            type="button"
            aria-pressed={filters.fragranceFamily === undefined}
            onClick={() => updateField('fragranceFamily', undefined)}
            className={cn(
              'inline-flex min-h-12 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-9',
              filters.fragranceFamily === undefined
                ? 'border-crm-primary bg-crm-primary text-white'
                : 'border-[#C7C3BA] bg-white text-crm-muted hover:bg-crm-subtle hover:text-crm-ink',
            )}
          >
            Tümü
          </button>

          {FRAGRANCE_FAMILIES.map((familyKey) => {
            const label = FRAGRANCE_FAMILY_LABELS[familyKey] as CatalogFragranceFamily;
            const style = FRAGRANCE_BADGE_STYLES[familyKey];
            const active = filters.fragranceFamily === label;

            return (
              <button
                key={familyKey}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  updateField('fragranceFamily', active ? undefined : label)
                }
                className={cn(
                  'inline-flex min-h-12 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-9',
                  style.className,
                  active
                    ? 'ring-2 ring-crm-primary ring-offset-1'
                    : 'opacity-85 hover:opacity-100',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn('size-2 rounded-full', style.dotClassName)}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </fieldset>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-[#C7C3BA] bg-crm-subtle px-4 text-sm font-medium text-crm-primary transition-colors hover:bg-[#E4E2DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Filtreleri Temizle</span>
          </button>
        )}
      </div>
    </section>
  );
}
