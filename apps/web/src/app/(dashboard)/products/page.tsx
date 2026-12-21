'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FlaskConical,
  Layers,
  PackageX,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from '@/components/crm';
import { authApi } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { ProductCatalogTable } from './_components/product-catalog-table';
import {
  INITIAL_PRODUCT_FILTERS,
  ProductFilters,
  type ProductFilterState,
} from './_components/product-filters';
import { ProductFormModal } from './_components/product-form-modal';
import {
  productsApi,
  type Product,
  type ProductsQueryParams,
} from './_lib/products-api';

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export default function ProductsCatalogPage() {
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState<ProductFilterState>(
    INITIAL_PRODUCT_FILTERS,
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(filters.search, 250);
  const debouncedNotes = useDebouncedValue(filters.notes, 250);

  const { data: currentUser } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => authApi.me(),
    staleTime: 5 * 60 * 1000,
  });

  const isOwner = currentUser?.role === 'OWNER';

  const queryParams = useMemo<ProductsQueryParams>(
    () => ({
      page: 1,
      limit: 250,
      q: debouncedSearch.trim() || undefined,
      notes: debouncedNotes.trim() || undefined,
      gender: filters.gender,
      seriesType: filters.seriesType,
      fragranceFamily: filters.fragranceFamily,
      volumeMl: filters.volumeMl,
      lowStockOnly: filters.lowStockOnly || undefined,
      outOfStockOnly: filters.outOfStockOnly || undefined,
      includeInactive: isOwner && filters.includeInactive ? true : undefined,
    }),
    [
      debouncedSearch,
      debouncedNotes,
      filters.gender,
      filters.seriesType,
      filters.fragranceFamily,
      filters.volumeMl,
      filters.lowStockOnly,
      filters.outOfStockOnly,
      filters.includeInactive,
      isOwner,
    ],
  );

  const productsQuery = useQuery({
    queryKey: ['products', queryParams],
    queryFn: () => productsApi.list(queryParams),
  });

  useEffect(() => {
    setPage(1);
  }, [queryParams]);

  useEffect(() => {
    if (!toastMessage) {
      return;
    }
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const products = useMemo(
    () => productsQuery.data?.data ?? [],
    [productsQuery.data?.data],
  );
  const totalCount = productsQuery.data?.meta.total ?? products.length;

  const summary = useMemo(() => {
    let activeVariants = 0;
    let lowStockVariants = 0;
    let outOfStockVariants = 0;

    for (const product of products) {
      for (const variant of product.variants) {
        if (!variant.isActive) {
          continue;
        }
        activeVariants += 1;
        if (variant.isOutOfStock) {
          outOfStockVariants += 1;
        } else if (variant.isLowStock) {
          lowStockVariants += 1;
        }
      }
    }

    return {
      activeVariants,
      lowStockVariants,
      outOfStockVariants,
    };
  }, [products]);

  const hasActiveFilters = Boolean(
    filters.search.trim() ||
      filters.notes.trim() ||
      filters.gender ||
      filters.seriesType ||
      filters.fragranceFamily ||
      filters.volumeMl !== undefined ||
      filters.lowStockOnly ||
      filters.outOfStockOnly ||
      filters.includeInactive,
  );

  function handleResetFilters() {
    setFilters(INITIAL_PRODUCT_FILTERS);
    setPage(1);
  }

  function handleOpenCreateModal() {
    if (!isOwner) {
      return;
    }
    setSelectedProduct(null);
    setModalOpen(true);
  }

  function handleOpenEditModal(product: Product) {
    if (!isOwner) {
      return;
    }
    setSelectedProduct(product);
    setModalOpen(true);
  }

  function handleMutationSuccess(message: string) {
    setToastMessage(message);
    void queryClient.invalidateQueries({ queryKey: ['products'] });
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Sayfa Başlığı ve OWNER Aksiyonu */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-crm-accent">
            D&P Perfumum · Katalog & Stok Takibi
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-crm-primary">
            D&P Parfüm Kataloğu & Kritik Stok
          </h1>
          <p className="mt-1 text-sm text-crm-muted">
            D&P ürün kodları, 8 resmi koku ailesi, notalar ile 50cc / 55cc /
            100cc güncel fiyat ve anlık stok durumları.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isOwner ? (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-crm-primary px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2B364D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-11"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Yeni Ürün Ekle</span>
            </button>
          ) : (
            <div className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-crm-border bg-white px-3.5 text-xs font-semibold text-crm-muted">
              <Eye className="size-4 text-crm-primary" aria-hidden="true" />
              <span>Salt Okunur Katalog</span>
            </div>
          )}
        </div>
      </header>

      {/* Başarı Geri Bildirimi (aria-live="polite") */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#065F46]"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2
              className="size-5 shrink-0 text-[#059669]"
              aria-hidden="true"
            />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            aria-label="Bildirimi kapat"
            onClick={() => setToastMessage(null)}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-[#065F46] hover:bg-[#D1FAE5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Özet KPI Kartları (Kritik ve Tükenen stoklar tıklanabilir hızlı filtredir) */}
      <section
        aria-label="Katalog stok özeti"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-crm-border bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-crm-muted">
              Listelenen D&P Ürünü
            </p>
            <FlaskConical
              className="size-4 text-crm-primary"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-crm-ink tabular-nums">
            {productsQuery.isLoading ? '—' : totalCount}
          </p>
          <p className="mt-1 text-xs text-crm-muted">
            {hasActiveFilters
              ? 'Aktif filtrelere uyan kayıtlar'
              : 'Tüm aktif katalog ürünleri'}
          </p>
        </div>

        <div className="rounded-xl border border-crm-border bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-crm-muted">
              Aktif Şişe Varyantı
            </p>
            <Layers className="size-4 text-crm-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-crm-ink tabular-nums">
            {productsQuery.isLoading ? '—' : summary.activeVariants}
          </p>
          <p className="mt-1 text-xs text-crm-muted">
            50cc / 55cc / 100cc toplam seçenek
          </p>
        </div>

        <button
          type="button"
          aria-pressed={filters.lowStockOnly}
          onClick={() =>
            setFilters((prev) => ({
              ...prev,
              lowStockOnly: !prev.lowStockOnly,
              outOfStockOnly: false,
            }))
          }
          className={cn(
            'min-h-[104px] rounded-xl border p-4 text-left shadow-[0_1px_2px_rgba(24,24,27,0.06)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus',
            filters.lowStockOnly
              ? 'border-[#D97706] bg-[#FFFBEB] ring-2 ring-[#FDE68A]'
              : 'border-crm-border bg-white hover:border-[#FDE68A] hover:bg-[#FFFBEB]/50',
          )}
        >
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-[#92400E]">
              Kritik Stokta Varyant
            </p>
            <AlertTriangle
              className="size-4 text-[#D97706]"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#92400E] tabular-nums">
            {productsQuery.isLoading ? '—' : summary.lowStockVariants}
          </p>
          <p className="mt-1 text-xs text-[#92400E]/85">
            {filters.lowStockOnly
              ? 'Kritik stok filtresi aktif (kaldırmak için dokun)'
              : 'Kritik stokları süzmek için dokun'}
          </p>
        </button>

        <button
          type="button"
          aria-pressed={filters.outOfStockOnly}
          onClick={() =>
            setFilters((prev) => ({
              ...prev,
              outOfStockOnly: !prev.outOfStockOnly,
              lowStockOnly: false,
            }))
          }
          className={cn(
            'min-h-[104px] rounded-xl border p-4 text-left shadow-[0_1px_2px_rgba(24,24,27,0.06)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus',
            filters.outOfStockOnly
              ? 'border-[#DC2626] bg-[#FEF2F2] ring-2 ring-[#FECACA]'
              : 'border-crm-border bg-white hover:border-[#FECACA] hover:bg-[#FEF2F2]/50',
          )}
        >
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-[#991B1B]">
              Stoğu Tükenen Varyant
            </p>
            <PackageX className="size-4 text-[#DC2626]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#991B1B] tabular-nums">
            {productsQuery.isLoading ? '—' : summary.outOfStockVariants}
          </p>
          <p className="mt-1 text-xs text-[#991B1B]/85">
            {filters.outOfStockOnly
              ? 'Tükenenler filtresi aktif (kaldırmak için dokun)'
              : 'Stok 0 olanları süzmek için dokun'}
          </p>
        </button>
      </section>

      {/* Çoklu Filtre Alanı */}
      <ProductFilters
        filters={filters}
        isOwner={isOwner}
        hasActiveFilters={hasActiveFilters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        onReset={handleResetFilters}
      />

      {/* Katalog İçerik Alanı: Yükleniyor / Hata / Boş / Tablo */}
      {productsQuery.isLoading ? (
        <TableSkeleton
          rows={8}
          columns={isOwner ? 5 : 4}
          label="D&P parfüm kataloğu yükleniyor..."
        />
      ) : productsQuery.isError ? (
        <ErrorState
          error={productsQuery.error}
          onRetry={() => void productsQuery.refetch()}
        />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<FlaskConical className="size-6" />}
          title={
            hasActiveFilters
              ? 'Seçili filtrelere uygun D&P parfümü bulunamadı'
              : 'Katalogda henüz listelenecek ürün yok'
          }
          description={
            hasActiveFilters
              ? 'D&P kodu, koku ailesi, nota veya kritik stok filtrelerini gevşeterek tekrar deneyebilirsiniz.'
              : 'Yeni D&P parfüm kodları ve şişe varyantları eklendiğinde burada listelenecektir.'
          }
          action={
            <>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-[#C7C3BA] bg-white px-4 text-sm font-semibold text-crm-primary hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  <span>Filtreleri Temizle</span>
                </button>
              )}
              {isOwner && (
                <button
                  type="button"
                  onClick={handleOpenCreateModal}
                  className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-crm-primary px-5 text-sm font-semibold text-white hover:bg-[#2B364D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span>Yeni Ürün Ekle</span>
                </button>
              )}
            </>
          }
        />
      ) : (
        <ProductCatalogTable
          products={products}
          totalCount={totalCount}
          page={page}
          pageSize={pageSize}
          isOwner={isOwner}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
          onManageProduct={handleOpenEditModal}
        />
      )}

      {/* Yalnızca OWNER rolüne açık Ürün & Varyant CRUD Modalı */}
      {isOwner && (
        <ProductFormModal
          open={modalOpen}
          product={selectedProduct}
          onOpenChange={(nextOpen) => {
            setModalOpen(nextOpen);
            if (!nextOpen) {
              setSelectedProduct(null);
            }
          }}
          onSuccess={handleMutationSuccess}
        />
      )}
    </div>
  );
}
