'use client';

import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import {
  FragranceBadge,
  GenderBadge,
  SeriesBadge,
  StatusBadge,
  getStockStatus,
} from '@/components/crm';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import {
  formatTryPrice,
  type Product,
  type ProductVariant,
} from '../_lib/products-api';

interface ProductCatalogTableProps {
  products: Product[];
  totalCount: number;
  page: number;
  pageSize: number;
  isOwner: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  onManageProduct: (product: Product) => void;
}

function VariantChip({ variant }: { variant: ProductVariant }) {
  const stockStatus = getStockStatus(
    variant.stockQuantity,
    variant.minStockThreshold,
    variant.isActive,
  );

  const highlightBorder = !variant.isActive
    ? 'border-crm-border bg-crm-subtle/60 opacity-75'
    : variant.isOutOfStock
      ? 'border-[#FECACA] bg-[#FEF2F2]/70'
      : variant.isLowStock
        ? 'border-[#FDE68A] bg-[#FFFBEB]/80'
        : 'border-crm-border bg-crm-canvas/70';

  return (
    <div
      className={cn(
        'flex flex-col gap-1.5 rounded-lg border px-3 py-2',
        highlightBorder,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-bold text-crm-primary tabular-nums">
          {variant.volumeMl}cc
          {variant.packagingType === 'SPECIAL_BOXED' && (
            <span className="ml-1 font-sans text-[11px] font-medium text-[#78350F]">
              · Kutulu
            </span>
          )}
        </span>
        <span className="font-mono text-sm font-bold text-crm-ink tabular-nums">
          {formatTryPrice(variant.unitPrice)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-medium text-crm-muted tabular-nums">
          Stok:{' '}
          <strong className="font-semibold text-crm-ink">
            {variant.stockQuantity}
          </strong>{' '}
          <span className="text-[11px]">(eşik: {variant.minStockThreshold})</span>
        </span>

        <StatusBadge status={stockStatus} size="sm" />
      </div>
    </div>
  );
}

function NotesSummary({ product }: { product: Product }) {
  const sections = [
    { label: 'Üst', items: product.topNotes },
    { label: 'Orta', items: product.middleNotes },
    { label: 'Baz', items: product.baseNotes },
  ].filter((section) => section.items.length > 0);

  if (sections.length === 0) {
    return (
      <p className="text-xs text-[#6B7280]">Koku notası tanımlanmamış.</p>
    );
  }

  return (
    <div className="space-y-1 text-xs leading-relaxed text-crm-muted">
      {sections.map((section) => (
        <p key={section.label} className="line-clamp-1">
          <span className="font-semibold text-crm-ink">{section.label}:</span>{' '}
          {section.items.join(', ')}
        </p>
      ))}
    </div>
  );
}

export function ProductCatalogTable({
  products,
  totalCount,
  page,
  pageSize,
  isOwner,
  onPageChange,
  onPageSizeChange,
  onManageProduct,
}: ProductCatalogTableProps) {
  const totalPages =
    pageSize <= 0 ? 1 : Math.max(1, Math.ceil(products.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = pageSize <= 0 ? 0 : (safePage - 1) * pageSize;
  const visibleProducts =
    pageSize <= 0
      ? products
      : products.slice(startIndex, startIndex + pageSize);

  const rangeStart = products.length === 0 ? 0 : startIndex + 1;
  const rangeEnd =
    pageSize <= 0
      ? products.length
      : Math.min(startIndex + pageSize, products.length);

  return (
    <div className="overflow-hidden rounded-xl border border-crm-border bg-white shadow-[0_1px_2px_rgba(24,24,27,0.06)]">
      {/* Üst bilgi ve sayfa boyutu barı */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-crm-border bg-crm-subtle/60 px-4 py-3 md:px-5">
        <p className="text-sm text-crm-muted">
          Toplam{' '}
          <strong className="font-mono font-semibold text-crm-ink tabular-nums">
            {totalCount}
          </strong>{' '}
          üründen{' '}
          <strong className="font-mono font-semibold text-crm-ink tabular-nums">
            {rangeStart}–{rangeEnd}
          </strong>{' '}
          arası gösteriliyor
        </p>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-crm-muted">Gösterim:</span>
          {([24, 50, 0] as const).map((option) => {
            const active = pageSize === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => onPageSizeChange(option)}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-8',
                  active
                    ? 'border-crm-primary bg-crm-primary text-white'
                    : 'border-[#C7C3BA] bg-white text-crm-ink hover:bg-crm-subtle',
                )}
              >
                {option === 0 ? `Tümü (${products.length})` : `${option}`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Masaüstü Tablo Görünümü (1024px+) */}
      <div className="hidden lg:block">
        <Table>
          <TableHeader className="bg-crm-subtle/50">
            <TableRow className="border-crm-border hover:bg-transparent">
              <TableHead className="w-[210px] px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-crm-muted">
                D&P Kodu & Seri
              </TableHead>
              <TableHead className="min-w-[260px] px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-crm-muted">
                Koku Ailesi & Notalar
              </TableHead>
              <TableHead className="min-w-[240px] px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-crm-muted">
                50cc / 55cc Fiyat & Stok
              </TableHead>
              <TableHead className="min-w-[240px] px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-crm-muted">
                100cc Fiyat & Stok
              </TableHead>
              {isOwner && (
                <TableHead className="w-[156px] px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wide text-crm-muted">
                  Yönetim
                </TableHead>
              )}
            </TableRow>
          </TableHeader>

          <TableBody>
            {visibleProducts.map((product) => {
              const compactVariants = product.variants.filter(
                (v) => v.volumeMl === 50 || v.volumeMl === 55,
              );
              const largeVariants = product.variants.filter(
                (v) => v.volumeMl === 100,
              );
              const otherVariants = product.variants.filter(
                (v) =>
                  v.volumeMl !== 50 && v.volumeMl !== 55 && v.volumeMl !== 100,
              );

              return (
                <TableRow
                  key={product.id}
                  className={cn(
                    'border-crm-border align-top transition-colors hover:bg-crm-canvas/70',
                    !product.isActive && 'bg-crm-subtle/40 opacity-80',
                  )}
                >
                  <TableCell className="whitespace-normal px-4 py-3.5">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold tracking-tight text-crm-ink">
                          {product.code}
                        </span>
                        {!product.isActive && (
                          <StatusBadge status="INACTIVE" size="sm" />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <GenderBadge gender={product.gender} size="sm" />
                        <SeriesBadge series={product.seriesType} size="sm" />
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="whitespace-normal px-4 py-3.5">
                    <div className="space-y-2">
                      <FragranceBadge
                        family={product.fragranceFamily}
                        size="sm"
                      />
                      <NotesSummary product={product} />
                    </div>
                  </TableCell>

                  <TableCell className="whitespace-normal px-4 py-3.5">
                    <div className="space-y-2">
                      {compactVariants.length > 0 ? (
                        compactVariants.map((variant) => (
                          <VariantChip key={variant.id} variant={variant} />
                        ))
                      ) : (
                        <span className="text-xs text-[#6B7280]">
                          50cc / 55cc varyant yok
                        </span>
                      )}
                      {otherVariants.map((variant) => (
                        <VariantChip key={variant.id} variant={variant} />
                      ))}
                    </div>
                  </TableCell>

                  <TableCell className="whitespace-normal px-4 py-3.5">
                    <div className="space-y-2">
                      {largeVariants.length > 0 ? (
                        largeVariants.map((variant) => (
                          <VariantChip key={variant.id} variant={variant} />
                        ))
                      ) : (
                        <span className="text-xs text-[#6B7280]">
                          100cc varyant yok
                        </span>
                      )}
                    </div>
                  </TableCell>

                  {isOwner && (
                    <TableCell className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onManageProduct(product)}
                        className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-lg border border-[#C7C3BA] bg-white px-3.5 text-sm font-semibold text-crm-primary transition-colors hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10"
                      >
                        <SlidersHorizontal
                          className="size-4"
                          aria-hidden="true"
                        />
                        <span>Düzenle</span>
                      </button>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Tablet & Mobil Kart Görünümü (< 1024px — 48–52px dokunma hedefleri) */}
      <div className="divide-y divide-crm-border lg:hidden">
        {visibleProducts.map((product) => (
          <article
            key={product.id}
            className={cn(
              'space-y-3.5 p-4 md:p-5',
              !product.isActive && 'bg-crm-subtle/40 opacity-85',
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-lg font-bold tracking-tight text-crm-ink">
                    {product.code}
                  </span>
                  <FragranceBadge family={product.fragranceFamily} size="sm" />
                  {!product.isActive && (
                    <StatusBadge status="INACTIVE" size="sm" />
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <GenderBadge gender={product.gender} size="sm" />
                  <SeriesBadge series={product.seriesType} size="sm" />
                </div>
              </div>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => onManageProduct(product)}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#C7C3BA] bg-white px-4 text-sm font-semibold text-crm-primary transition-colors hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus"
                >
                  <SlidersHorizontal className="size-4" aria-hidden="true" />
                  <span>Fiyat & Stok</span>
                </button>
              )}
            </div>

            <NotesSummary product={product} />

            {product.variants.length > 0 ? (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {product.variants.map((variant) => (
                  <VariantChip key={variant.id} variant={variant} />
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-crm-border bg-crm-canvas px-3 py-2 text-xs text-[#6B7280]">
                Bu ürün için henüz şişe varyantı eklenmemiş.
              </p>
            )}
          </article>
        ))}
      </div>

      {/* Alt Sayfalama Çubuğu */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-crm-border bg-crm-subtle/40 px-4 py-3 md:px-5">
          <p className="text-sm text-crm-muted">
            Sayfa{' '}
            <strong className="font-mono font-semibold text-crm-ink tabular-nums">
              {safePage}
            </strong>{' '}
            /{' '}
            <strong className="font-mono font-semibold text-crm-ink tabular-nums">
              {totalPages}
            </strong>
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-lg border border-[#C7C3BA] bg-white px-4 text-sm font-medium text-crm-ink transition-colors hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus disabled:cursor-not-allowed disabled:opacity-45 xl:min-h-10"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span>Önceki</span>
            </button>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-lg border border-[#C7C3BA] bg-white px-4 text-sm font-medium text-crm-ink transition-colors hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus disabled:cursor-not-allowed disabled:opacity-45 xl:min-h-10"
            >
              <span>Sonraki</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
