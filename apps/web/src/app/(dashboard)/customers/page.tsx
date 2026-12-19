
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
} from 'lucide-react';

import { ApiError } from '@/lib/api-client';
import {
  customersApi,
  type Customer,
  type CustomerQuery,
  type PaginatedCustomers,
} from '@/lib/customers-api';
import { CustomerCreateModal } from '@/components/crm/CustomerCreateModal';

const CHANNEL_LABELS: Record<string, string> = {
  IN_STORE: 'Mağaza içi',
  PHONE: 'Telefon',
  WHATSAPP: 'WhatsApp',
  INSTAGRAM: 'Instagram',
  TIKTOK: 'TikTok',
};

const FAMILY_LABELS: Record<string, string> = {
  odunsu: 'Odunsu',
  ciceksi: 'Çiçeksi',
  oryantal: 'Oryantal',
  ferah: 'Ferah',
  baharatli: 'Baharatlı',
  meyveli: 'Meyveli',
  turuncgil: 'Turunçgil',
  aromatik: 'Aromatik',
};

function formatDate(value: string | null): string {
  if (!value) return 'Henüz sipariş yok';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  return 'Müşteriler yüklenirken beklenmeyen bir hata oluştu.';
}

function CustomerRow({ customer }: { customer: Customer }) {
  return (
    <tr className="border-b border-crm-border transition hover:bg-crm-canvas/70">
      <td className="px-5 py-4">
        <Link
          href={`/customers/${customer.id}`}
          className="font-semibold text-crm-primary transition hover:underline"
        >
          {customer.fullName}
        </Link>

        <p className="mt-1 text-xs text-crm-muted">
          {customer.maskedPhone}
        </p>
      </td>

      <td className="px-5 py-4">
        <span className="rounded-full bg-crm-subtle px-3 py-1 text-xs font-medium text-crm-primary">
          {CHANNEL_LABELS[customer.contactChannel] ??
            customer.contactChannel}
        </span>
      </td>

      <td className="px-5 py-4">
        <div className="flex max-w-64 flex-wrap gap-1">
          {customer.preferredFamilies.length > 0 ? (
            customer.preferredFamilies.map((family) => (
              <span
                key={family}
                className="rounded-md bg-orange-50 px-2 py-1 text-xs text-orange-800"
              >
                {FAMILY_LABELS[family] ?? family}
              </span>
            ))
          ) : (
            <span className="text-xs text-crm-muted">
              Belirtilmemiş
            </span>
          )}
        </div>

        {customer.preferredNotes.length > 0 && (
          <p className="mt-1 max-w-64 truncate text-xs text-crm-muted">
            {customer.preferredNotes.join(', ')}
          </p>
        )}
      </td>

      <td className="px-5 py-4">
        <p className="text-sm font-medium text-crm-primary">
          {formatDate(customer.lastOrderAt)}
        </p>

        {customer.lastOrderSummary && (
          <p className="mt-1 text-xs text-crm-muted">
            {customer.lastOrderSummary.orderNumber}
          </p>
        )}
      </td>

      <td className="px-5 py-4 text-center">
        <span className="font-semibold text-crm-primary">
          {customer.totalOrdersCount}
        </span>
      </td>

      <td className="px-5 py-4">
        {customer.hasMissingItems ? (
          <span className="inline-flex rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
            Eksik ürün
          </span>
        ) : (
          <span className="text-xs text-crm-muted">Yok</span>
        )}
      </td>

      <td className="px-5 py-4 text-right">
        <Link
          href={`/customers/${customer.id}`}
          className="inline-flex min-h-10 items-center rounded-lg border border-crm-border px-3 text-sm font-medium text-crm-primary transition hover:bg-crm-subtle"
        >
          Detay
        </Link>
      </td>
    </tr>
  );
}

export default function CustomersPage() {
  const [customers, setCustomers] =
    useState<PaginatedCustomers | null>(null);

  const [query, setQuery] = useState<CustomerQuery>({
    page: 1,
    limit: 20,
  });

  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Aramayı 300 ms geciktirerek gereksiz istekleri azalt.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setQuery((current) => ({
        ...current,
        q: searchText.trim() || undefined,
        page: 1,
      }));
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [searchText]);

  // Müşterileri gerçek API üzerinden getir.
  useEffect(() => {
    let active = true;

    async function loadCustomers() {
      setLoading(true);
      setError('');

      try {
        const response = await customersApi.list(query);

        if (active) {
          setCustomers(response);
        }
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadCustomers();

    return () => {
      active = false;
    };
  }, [query, reloadKey]);

  function updateFilter<K extends keyof CustomerQuery>(
    key: K,
    value: CustomerQuery[K],
  ) {
    setQuery((current) => ({
      ...current,
      [key]: value,
      page: 1,
    }));
  }

  function changePage(page: number) {
    setQuery((current) => ({
      ...current,
      page,
    }));
  }

  function clearFilters() {
    setSearchText('');
    setQuery({
      page: 1,
      limit: 20,
    });
  }

  function reloadCustomers() {
    setReloadKey((current) => current + 1);
  }

  const meta = customers?.meta;
  const currentPage = meta?.page ?? query.page ?? 1;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium text-crm-muted">
          D&P Perfumum CRM
        </p>

        <h1 className="mt-2 text-2xl font-bold text-crm-primary">
          Müşteri Yönetimi
        </h1>

        <p className="mt-2 text-sm text-crm-muted">
          Müşterileri arayın, alışveriş geçmişlerini inceleyin ve
          tercih ettikleri kokulara ulaşın.
        </p>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-crm-primary px-4 text-sm font-semibold text-white transition hover:opacity-90"
          >
            <Plus size={17} />
            Yeni Müşteri
          </button>
        </div>
      </header>
      <CustomerCreateModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        onCreated={reloadCustomers}
      />

      {/* İstatistik kartları */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-crm-border bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-crm-muted">
              Toplam müşteri
            </p>
            <Users size={20} className="text-crm-muted" />
          </div>

          <p className="mt-3 text-2xl font-bold text-crm-primary">
            {loading
              ? '—'
              : (meta?.total ?? 0).toLocaleString('tr-TR')}
          </p>

          <p className="mt-1 text-xs text-crm-muted">
            Mevcut filtreye uyan müşteri sayısı
          </p>
        </div>

        <div className="rounded-xl border border-crm-border bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-crm-muted">
              Mevcut sayfa
            </p>
            <SlidersHorizontal
              size={20}
              className="text-crm-muted"
            />
          </div>

          <p className="mt-3 text-2xl font-bold text-crm-primary">
            {meta && meta.totalPages > 0
  ? `${meta.page} / ${meta.totalPages}`
  : '0 / 0'}
          </p>

          <p className="mt-1 text-xs text-crm-muted">
            Sayfa başına {meta?.limit ?? query.limit} müşteri
          </p>
        </div>
      </section>

      {/* Arama ve filtreler */}
      <section className="rounded-xl border border-crm-border bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4">
          <div className="relative">
            <Search
              size={19}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted"
            />

            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Müşteri adı veya telefonun son 4 hanesi..."
              aria-label="Müşteri ara"
              className="h-12 w-full rounded-lg border border-crm-border bg-crm-canvas pl-11 pr-4 text-sm outline-none transition focus:border-crm-focus focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={query.contactChannel ?? ''}
              onChange={(event) =>
                updateFilter(
                  'contactChannel',
                  (event.target.value || undefined) as
                    CustomerQuery['contactChannel'],
                )
              }
              aria-label="İletişim kanalı filtresi"
              className="h-11 rounded-lg border border-crm-border bg-white px-3 text-sm outline-none focus:border-crm-focus"
            >
              <option value="">Tüm iletişim kanalları</option>

              {Object.entries(CHANNEL_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={query.preferredFamily ?? ''}
              onChange={(event) =>
                updateFilter(
                  'preferredFamily',
                  event.target.value || undefined,
                )
              }
              aria-label="Koku ailesi filtresi"
              className="h-11 rounded-lg border border-crm-border bg-white px-3 text-sm outline-none focus:border-crm-focus"
            >
              <option value="">Tüm koku aileleri</option>

              {Object.entries(FAMILY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={query.productCode ?? ''}
              onChange={(event) =>
                updateFilter(
                  'productCode',
                  event.target.value.trim().toUpperCase() || undefined,
                )
              }
              placeholder="D&P ürün kodu (A10)"
              aria-label="Ürün kodu filtresi"
              className="h-11 rounded-lg border border-crm-border px-3 text-sm outline-none focus:border-crm-focus"
            />

            <select
              value={query.passiveDays?.toString() ?? ''}
              onChange={(event) =>
                updateFilter(
                  'passiveDays',
                  event.target.value
                    ? Number(event.target.value)
                    : undefined,
                )
              }
              aria-label="Pasif müşteri filtresi"
              className="h-11 rounded-lg border border-crm-border bg-white px-3 text-sm outline-none focus:border-crm-focus"
            >
              <option value="">Tüm müşteriler</option>
              <option value="30">30 gündür gelmeyenler</option>
              <option value="60">60 gündür gelmeyenler</option>
              <option value="90">90 gündür gelmeyenler</option>
              <option value="180">180 gündür gelmeyenler</option>
              <option value="365">365 gündür gelmeyenler</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-crm-primary">
              <input
                type="checkbox"
                checked={query.hasMissingItems === true}
                onChange={(event) =>
                  updateFilter(
                    'hasMissingItems',
                    event.target.checked ? true : undefined,
                  )
                }
                className="size-4 rounded border-crm-border accent-crm-primary"
              />
              Eksik ürünü bulunan müşteriler
            </label>

            <button
              type="button"
              onClick={clearFilters}
              className="min-h-10 rounded-lg px-3 text-sm font-medium text-crm-muted transition hover:bg-crm-subtle hover:text-crm-primary"
            >
              Filtreleri temizle
            </button>
          </div>
        </div>
      </section>

      {/* Müşteri tablosu */}
      <section className="overflow-hidden rounded-xl border border-crm-border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-crm-border p-5">
          <div>
            <h2 className="font-semibold text-crm-primary">
              Müşteri listesi
            </h2>

            <p className="mt-1 text-xs text-crm-muted">
              Telefon numaraları KVKK kapsamında maskeli gösterilir.
            </p>
          </div>

          <button
            type="button"
            onClick={reloadCustomers}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-crm-border px-3 text-sm font-medium text-crm-primary transition hover:bg-crm-subtle disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Yenile
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="m-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0" />

            <div>
              <p className="font-semibold">
                Müşteri verileri alınamadı
              </p>

              <p className="mt-1">{error}</p>

              <button
                type="button"
                onClick={reloadCustomers}
                className="mt-2 font-semibold underline"
              >
                Tekrar dene
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left">
            <thead className="bg-crm-canvas text-xs font-semibold uppercase tracking-wide text-crm-muted">
              <tr>
                <th className="px-5 py-4">Müşteri</th>
                <th className="px-5 py-4">İletişim</th>
                <th className="px-5 py-4">Koku profili</th>
                <th className="px-5 py-4">Son alışveriş</th>
                <th className="px-5 py-4 text-center">Sipariş</th>
                <th className="px-5 py-4">Eksik ürün</th>
                <th className="px-5 py-4 text-right">İşlem</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <tr
                    key={index}
                    className="border-b border-crm-border"
                  >
                    {Array.from({ length: 7 }).map((__, cellIndex) => (
                      <td
                        key={cellIndex}
                        className="px-5 py-5"
                      >
                        <div className="h-4 animate-pulse rounded bg-crm-subtle" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-sm text-crm-muted"
                  >
                    Veriler yüklenemedi.
                  </td>
                </tr>
              ) : customers?.data.length ? (
                customers.data.map((customer) => (
                  <CustomerRow
                    key={customer.id}
                    customer={customer}
                  />
                ))
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-14 text-center"
                  >
                    <Users
                      size={30}
                      className="mx-auto text-crm-muted"
                    />

                    <p className="mt-3 font-semibold text-crm-primary">
                      Müşteri bulunamadı
                    </p>

                    <p className="mt-1 text-sm text-crm-muted">
                      Arama kelimesini veya filtreleri değiştirmeyi deneyin.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Sayfalama */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-crm-border p-5">
          <p className="text-sm text-crm-muted">
            {meta ? (
              <>
                Toplam{' '}
                <strong className="text-crm-primary">
                  {meta.total}
                </strong>{' '}
                müşteri

                {meta.total > 0 && (
                  <>
                    {' · '}
                    {(meta.page - 1) * meta.limit + 1}–
                    {Math.min(
                      meta.page * meta.limit,
                      meta.total,
                    )}{' '}
                    arası gösteriliyor
                  </>
                )}
              </>
            ) : (
              'Müşteri bilgisi bekleniyor'
            )}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changePage(currentPage - 1)}
              disabled={loading || !meta?.hasPreviousPage}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-crm-border px-3 text-sm text-crm-primary transition hover:bg-crm-subtle disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              Önceki
            </button>

            <span className="px-2 text-sm font-medium text-crm-primary">
              {meta ? `${meta.page} / ${meta.totalPages}` : '—'}
            </span>

            <button
              type="button"
              onClick={() => changePage(currentPage + 1)}
              disabled={loading || !meta?.hasNextPage}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-crm-border px-3 text-sm text-crm-primary transition hover:bg-crm-subtle disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sonraki
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
