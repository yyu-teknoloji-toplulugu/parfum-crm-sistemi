
'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  
  Clock,
  CreditCard,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  UserRound,
  AlertCircle,
} from 'lucide-react';

import { ApiError } from '@/lib/api-client';
import {
  customersApi,
  type CustomerDetail,
  type PhoneRevealReason,
} from '@/lib/customers-api';

const CHANNEL_LABELS: Record<string, string> = {
  IN_STORE: 'Mağaza içi',
  PHONE: 'Telefon',
  WHATSAPP: 'WhatsApp',
  INSTAGRAM: 'Instagram',
  TIKTOK: 'TikTok',
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  COMPLETED: 'Tamamlandı',
  MISSING_ITEM: 'Eksik ürün',
  CANCELLED: 'İptal edildi',
  REFUNDED: 'İade edildi',
};

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Nakit',
  CARD: 'Kart',
  TRANSFER: 'Havale / EFT',
  MIXED: 'Karma ödeme',
};

const FULFILLMENT_LABELS: Record<string, string> = {
  DELIVERED: 'Teslim edildi',
  MISSING: 'Ürün bekleniyor',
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
  if (!value) return 'Belirtilmemiş';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 2,
  }).format(value);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;

  return 'Müşteri bilgileri yüklenirken bir hata oluştu.';
}

function getStatusStyle(status: string): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-green-50 text-green-700';
    case 'MISSING_ITEM':
      return 'bg-amber-50 text-amber-700';
    case 'CANCELLED':
      return 'bg-red-50 text-red-700';
    case 'REFUNDED':
      return 'bg-purple-50 text-purple-700';
    default:
      return 'bg-gray-100 text-gray-700';
  }
}

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = params.id;

  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [revealedPhone, setRevealedPhone] = useState('');
  const [phoneSeconds, setPhoneSeconds] = useState(0);
  const [revealLoading, setRevealLoading] = useState(false);
  const [revealError, setRevealError] = useState('');

  const loadCustomer = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await customersApi.getById(customerId);
      setCustomer(response);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void loadCustomer();
  }, [loadCustomer]);

  // Telefonu API'nin belirttiği süre sonunda yeniden maskele.
  useEffect(() => {
    if (!revealedPhone || phoneSeconds <= 0) return;

    const timeout = window.setTimeout(() => {
      setRevealedPhone('');
      setPhoneSeconds(0);
    }, phoneSeconds * 1000);

    return () => window.clearTimeout(timeout);
  }, [revealedPhone, phoneSeconds]);

  async function revealPhone() {
    setRevealLoading(true);
    setRevealError('');

    try {
      const response = await customersApi.revealPhone(
        customerId,
        'PHONE_CALL' satisfies PhoneRevealReason,
      );

      setRevealedPhone(response.phone);
      setPhoneSeconds(response.autoMaskAfterSeconds);
    } catch (err) {
      setRevealError(getErrorMessage(err));
    } finally {
      setRevealLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <RefreshCw className="animate-spin text-crm-primary" size={28} />
        <span className="ml-3 text-sm text-crm-muted">
          Müşteri bilgileri yükleniyor...
        </span>
      </div>
    );
  }

  if (error || !customer) {
    return (
      <section className="rounded-xl border border-red-200 bg-white p-8 text-center">
        <AlertCircle className="mx-auto text-red-500" size={32} />

        <h1 className="mt-3 text-lg font-semibold text-crm-primary">
          Müşteri bilgileri alınamadı
        </h1>

        <p className="mt-2 text-sm text-crm-muted">
          {error || 'Müşteri kaydı bulunamadı.'}
        </p>

        <button
          type="button"
          onClick={() => void loadCustomer()}
          className="mt-5 min-h-10 rounded-lg bg-crm-primary px-5 text-sm font-medium text-white"
        >
          Tekrar dene
        </button>

        <div>
          <Link
            href="/customers"
            className="mt-4 inline-flex items-center gap-2 text-sm text-crm-primary hover:underline"
          >
            <ArrowLeft size={16} />
            Müşteri listesine dön
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Üst başlık */}
      <header>
        <Link
          href="/customers"
          className="inline-flex items-center gap-2 text-sm font-medium text-crm-muted hover:text-crm-primary"
        >
          <ArrowLeft size={17} />
          Müşteri listesine dön
        </Link>

        <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-crm-muted">
              D&P Perfumum CRM / Müşteriler
            </p>

            <h1 className="mt-2 text-2xl font-bold text-crm-primary">
              {customer.fullName}
            </h1>

            <p className="mt-2 text-sm text-crm-muted">
              Müşteri kartı ve alışveriş geçmişi
            </p>
          </div>

          <span className="rounded-full bg-crm-subtle px-4 py-2 text-xs font-semibold text-crm-primary">
            {CHANNEL_LABELS[customer.contactChannel] ??
              customer.contactChannel}
          </span>
        </div>
      </header>

      {/* Müşteri bilgileri */}
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-crm-border bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-3">
            <UserRound className="text-crm-primary" size={21} />

            <h2 className="font-semibold text-crm-primary">
              İletişim bilgileri
            </h2>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs text-crm-muted">Ad soyad</p>
              <p className="mt-1 font-medium text-crm-primary">
                {customer.fullName}
              </p>
            </div>

            <div>
              <p className="text-xs text-crm-muted">Telefon numarası</p>

              <div className="mt-1 flex flex-wrap items-center gap-2">
                <p className="font-medium text-crm-primary">
                  {revealedPhone || customer.maskedPhone}
                </p>

                <button
                  type="button"
                  onClick={() => void revealPhone()}
                  disabled={revealLoading || Boolean(revealedPhone)}
                  className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-crm-border px-3 text-xs font-medium text-crm-primary hover:bg-crm-subtle disabled:opacity-50"
                >
                  <Phone size={14} />
                  {revealLoading
                    ? 'Yükleniyor...'
                    : revealedPhone
                      ? `${phoneSeconds} sn`
                      : 'Telefonu göster'}
                </button>
              </div>

              {revealedPhone && (
                <p className="mt-2 text-xs text-amber-700">
                  Telefon numarası güvenlik nedeniyle otomatik maskelenecektir.
                </p>
              )}

              {revealError && (
                <p role="alert" className="mt-2 text-xs text-red-600">
                  {revealError}
                </p>
              )}
            </div>

            <div>
              <p className="text-xs text-crm-muted">KVKK onay tarihi</p>
              <p className="mt-1 text-sm font-medium text-crm-primary">
                {formatDate(customer.kvkkConsentAt)}
              </p>
            </div>

            <div>
              <p className="text-xs text-crm-muted">Müşteri kayıt tarihi</p>
              <p className="mt-1 text-sm font-medium text-crm-primary">
                {formatDate(customer.createdAt)}
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-xs text-blue-800">
            <ShieldCheck size={17} className="shrink-0" />
            Telefon numarası yalnızca yetkili API üzerinden görüntülenir.
            Görüntüleme işlemi denetim kaydına alınır.
          </div>
        </div>

        <div className="rounded-xl border border-crm-border bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-crm-primary">
            Sipariş özeti
          </h2>

          <div className="mt-5 space-y-5">
            <div>
              <p className="text-xs text-crm-muted">Toplam sipariş</p>
              <p className="mt-1 text-3xl font-bold text-crm-primary">
                {customer.totalOrdersCount}
              </p>
            </div>

            <div>
              <p className="text-xs text-crm-muted">
                Eksik ürün bekleyen sipariş
              </p>
              <p className="mt-1 text-2xl font-bold text-amber-600">
                {customer.missingOrdersCount}
              </p>
            </div>

            <div>
              <p className="text-xs text-crm-muted">Son alışveriş</p>
              <p className="mt-1 text-sm font-medium text-crm-primary">
                {formatDate(customer.lastOrderAt)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Koku profili */}
      <section className="rounded-xl border border-crm-border bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-crm-primary">
          Koku profili
        </h2>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-crm-muted">
              Tercih edilen koku aileleri
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {customer.preferredFamilies.length > 0 ? (
                customer.preferredFamilies.map((family) => (
                  <span
                    key={family}
                    className="rounded-full bg-orange-50 px-3 py-2 text-xs font-medium text-orange-800"
                  >
                    {FAMILY_LABELS[family] ?? family}
                  </span>
                ))
              ) : (
                <p className="text-sm text-crm-muted">
                  Henüz koku ailesi tercihi belirtilmemiş.
                </p>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-crm-muted">
              Tercih edilen notalar
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {customer.preferredNotes.length > 0 ? (
                customer.preferredNotes.map((note) => (
                  <span
                    key={note}
                    className="rounded-full bg-crm-subtle px-3 py-2 text-xs font-medium text-crm-primary"
                  >
                    {note}
                  </span>
                ))
              ) : (
                <p className="text-sm text-crm-muted">
                  Henüz nota tercihi belirtilmemiş.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-crm-border pt-4">
          <p className="text-xs font-medium text-crm-muted">
            Alışverişlerinden öne çıkan koku aileleri
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {customer.purchasedTopFamilies.length > 0 ? (
              customer.purchasedTopFamilies.map((family) => (
                <span
                  key={family}
                  className="rounded-full bg-green-50 px-3 py-2 text-xs font-medium text-green-800"
                >
                  {family}
                </span>
              ))
            ) : (
              <p className="text-sm text-crm-muted">
                Henüz alışveriş verisi bulunmuyor.
              </p>
            )}
          </div>
        </div>

        {customer.loyaltyNote && (
          <div className="mt-5 rounded-lg bg-crm-canvas p-4">
            <p className="text-xs font-semibold text-crm-muted">
              Müşteri notu
            </p>
            <p className="mt-2 text-sm text-crm-primary">
              {customer.loyaltyNote}
            </p>
          </div>
        )}
      </section>

      {/* Sipariş zaman çizelgesi */}
      <section className="rounded-xl border border-crm-border bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <Clock size={21} className="text-crm-primary" />
          <div>
            <h2 className="font-semibold text-crm-primary">
              Sipariş zaman çizelgesi
            </h2>
            <p className="mt-1 text-xs text-crm-muted">
              Müşterinin son 5 siparişi
            </p>
          </div>
        </div>

        {customer.recentOrders.length > 0 ? (
          <div className="mt-6 space-y-6">
            {customer.recentOrders.map((order, index) => (
              <article
                key={order.id}
                className="relative border-l-2 border-crm-border pl-6 pb-2 last:border-transparent"
              >
                <span className="absolute -left-[9px] top-0 size-4 rounded-full border-2 border-white bg-crm-primary" />

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-crm-primary">
                      {order.orderNumber}
                    </h3>

                    <p className="mt-1 flex items-center gap-2 text-xs text-crm-muted">
                      <CalendarDays size={14} />
                      {formatDate(order.orderedAt)}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(order.status)}`}
                  >
                    {ORDER_STATUS_LABELS[order.status] ?? order.status}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 rounded-lg bg-crm-canvas p-4 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-crm-muted">Kanal</p>
                    <p className="mt-1 text-sm font-medium text-crm-primary">
                      {CHANNEL_LABELS[order.channel] ?? order.channel}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-crm-muted">Ödeme</p>
                    <p className="mt-1 flex items-center gap-1 text-sm font-medium text-crm-primary">
                      <CreditCard size={14} />
                      {PAYMENT_LABELS[order.paymentMethod] ??
                        order.paymentMethod}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-crm-muted">Toplam tutar</p>
                    <p className="mt-1 text-sm font-bold text-crm-primary">
                      {formatCurrency(order.totalAmount)}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-semibold text-crm-muted">
                    Sipariş ürünleri
                  </p>

                  <div className="mt-3 space-y-3">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 border-b border-crm-border pb-3 last:border-0"
                      >
                        <div className="flex items-start gap-2">
                          <Package
                            size={17}
                            className="mt-0.5 text-crm-muted"
                          />

                          <div>
                            <p className="text-sm font-medium text-crm-primary">
                              {item.productCode} · {item.volumeMl} cc
                            </p>

                            <p className="mt-1 text-xs text-crm-muted">
                              {item.fragranceFamily} · {item.quantity} adet
                              {item.isGift ? ' · Hediye' : ''}
                            </p>

                            <p className="mt-1 text-xs text-crm-muted">
                              {FULFILLMENT_LABELS[item.fulfillmentStatus] ??
                                item.fulfillmentStatus}
                            </p>
                          </div>
                        </div>

                        <p className="text-sm font-semibold text-crm-primary">
                          {formatCurrency(item.lineTotal)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {order.orderNote && (
                  <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                    Not: {order.orderNote}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-crm-muted">
                  <ShoppingBag size={14} />
                  İşlemi yapan: {order.staffName}
                  {index === 0 && (
                    <span className="rounded-full bg-green-50 px-2 py-1 font-medium text-green-700">
                      En son sipariş
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="py-12 text-center">
            <ShoppingBag
              size={32}
              className="mx-auto text-crm-muted"
            />

            <p className="mt-3 font-semibold text-crm-primary">
              Henüz sipariş bulunmuyor
            </p>

            <p className="mt-1 text-sm text-crm-muted">
              Bu müşterinin kayıtlı bir sipariş geçmişi yok.
            </p>
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void loadCustomer()}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-crm-border px-4 text-sm font-medium text-crm-primary hover:bg-crm-subtle disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Bilgileri yenile
        </button>
      </div>
    </div>
  );
}
