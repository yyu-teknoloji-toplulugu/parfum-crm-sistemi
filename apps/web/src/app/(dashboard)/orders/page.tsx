'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiError } from '@/lib/api-client';
import { customersApi, type Customer } from '@/lib/customers-api';
import {
  catalogApi,
  ordersApi,
  type CatalogProduct,
  type ProductVariant,
  type Order,
} from '@/lib/orders-api';
import type { ContactChannel, PaymentMethod } from '@parfum-crm/shared';

type CartItem = {
  product: CatalogProduct;
  variant: ProductVariant;
  quantity: number;
  isGift: boolean;
  giftRecipient: string;
};

const channels: { value: ContactChannel; label: string }[] = [
  { value: 'IN_STORE', label: 'Mağaza içi' },
  { value: 'PHONE', label: 'Telefon' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'INSTAGRAM', label: 'Instagram' },
  { value: 'TIKTOK', label: 'TikTok' },
];

const payments: { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Nakit' },
  { value: 'CARD', label: 'Kart' },
  { value: 'TRANSFER', label: 'Havale / EFT' },
  { value: 'MIXED', label: 'Karma' },
];

function money(value: number) {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
  }).format(value);
}

function getError(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : 'İşlem sırasında beklenmeyen bir hata oluştu.';
}

export default function OrdersPage() {
  const [step, setStep] = useState(1);

  const [customerSearch, setCustomerSearch] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);
  const [customerLoading, setCustomerLoading] = useState(false);

  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productId, setProductId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [channel, setChannel] = useState<ContactChannel>('IN_STORE');
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('CASH');
  const [discount, setDiscount] = useState('0');
  const [orderNote, setOrderNote] = useState('');
  const [allowMissing, setAllowMissing] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const selectedProduct = products.find((item) => item.id === productId);
  const selectedVariant = selectedProduct?.variants.find(
    (item) => item.id === variantId,
  );

  const subtotal = cart.reduce(
    (sum, item) => sum + item.variant.unitPrice * item.quantity,
    0,
  );
  const discountAmount = Number(discount);
  const total = subtotal - (Number.isFinite(discountAmount) ? discountAmount : 0);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      setProductsLoading(true);
      setProductsError('');

      try {
        const response = await catalogApi.listAll();
        if (active) setProducts(response.data);
      } catch (caught) {
        if (active) setProductsError(getError(caught));
      } finally {
        if (active) setProductsLoading(false);
      }
    }

    void loadProducts();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const term = customerSearch.trim();

    if (term.length < 2) {
      setCustomers([]);
      setCustomerLoading(false);
      return;
    }

    let active = true;

    const timeout = window.setTimeout(async () => {
      setCustomerLoading(true);

      try {
        const response = await customersApi.list({
          q: term,
          page: 1,
          limit: 8,
        });

        if (active) setCustomers(response.data);
      } catch {
        if (active) setCustomers([]);
      } finally {
        if (active) setCustomerLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [customerSearch]);

  const visibleProducts = products
    .filter((product) => {
      const term = productSearch.trim().toLocaleLowerCase('tr-TR');
      if (!term) return true;

      return (
        product.code.toLocaleLowerCase('tr-TR').includes(term) ||
        product.fragranceFamily.toLocaleLowerCase('tr-TR').includes(term) ||
        product.allNotesNormalized.some((note) =>
          note.toLocaleLowerCase('tr-TR').includes(term),
        )
      );
    })
    .slice(0, 40);

  function addToCart() {
    setError('');

    if (!selectedProduct || !selectedVariant) {
      setError('Önce ürün ve hacim seçmelisiniz.');
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      setError('Adet 1 ile 100 arasında olmalıdır.');
      return;
    }

    if (cart.some((item) => item.variant.id === selectedVariant.id)) {
      setError('Bu varyant sepette zaten var. Adedini sepetten değiştirebilirsiniz.');
      return;
    }

    setCart((current) => [
      ...current,
      {
        product: selectedProduct,
        variant: selectedVariant,
        quantity,
        isGift: false,
        giftRecipient: '',
      },
    ]);

    setProductId('');
    setVariantId('');
    setProductSearch('');
    setQuantity(1);
  }

  function updateItem(variantId: string, changes: Partial<CartItem>) {
    setCart((current) =>
      current.map((item) =>
        item.variant.id === variantId ? { ...item, ...changes } : item,
      ),
    );
  }

  function goNext() {
    setError('');

    if (step === 1 && !selectedCustomer) {
      setError('Devam etmek için müşteri seçmelisiniz.');
      return;
    }

    if (step === 2 && cart.length === 0) {
      setError('Siparişe en az bir ürün eklemelisiniz.');
      return;
    }

    setStep((current) => Math.min(3, current + 1));
  }

  async function saveOrder() {
    setError('');

    if (!selectedCustomer || cart.length === 0) {
      setError('Müşteri veya ürün bilgisi eksik.');
      return;
    }

    if (
      !Number.isFinite(discountAmount) ||
      discountAmount < 0 ||
      discountAmount > subtotal
    ) {
      setError('İndirim tutarı geçersiz veya ara toplamdan büyük.');
      return;
    }

    if (
      cart.some(
        (item) =>
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > 100,
      )
    ) {
      setError('Sepetteki ürün adetlerini kontrol edin.');
      return;
    }

    if (
      cart.some(
        (item) => item.isGift && item.giftRecipient.length > 120,
      )
    ) {
      setError('Hediye alıcı notu en fazla 120 karakter olabilir.');
      return;
    }

    setSubmitting(true);

    try {
      const order = await ordersApi.create({
        customerId: selectedCustomer.id,
        items: cart.map((item) => ({
          productVariantId: item.variant.id,
          quantity: item.quantity,
          isGift: item.isGift,
          ...(item.isGift && item.giftRecipient.trim()
            ? { giftRecipient: item.giftRecipient.trim() }
            : {}),
        })),
        channel,
        paymentMethod,
        discountAmount,
        orderNote: orderNote.trim() || null,
        allowMissing,
      });

      setCreatedOrder(order);
    } catch (caught) {
      setError(getError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  if (createdOrder) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-crm-border bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-crm-primary">
          Sipariş oluşturuldu
        </h1>
        <p className="mt-3 text-sm text-crm-muted">
          Sipariş numarası: {createdOrder.orderNumber}
        </p>
        <p className="mt-4 text-2xl font-bold text-crm-primary">
          {money(createdOrder.totalAmount)}
        </p>
        <Link
          href="/customers"
          className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-crm-primary px-5 text-sm font-semibold text-white"
        >
          Müşterilere dön
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="text-sm text-crm-muted">D&P Perfumum CRM</p>
        <h1 className="mt-2 text-2xl font-bold text-crm-primary">
          Yeni Sipariş
        </h1>
        <p className="mt-2 text-sm text-crm-muted">
          Üç adımda müşteri siparişini oluşturun.
        </p>
      </header>

      <div className="grid grid-cols-3 gap-2">
        {['Müşteri seç', 'Ürünleri ekle', 'Ödeme ve kayıt'].map(
          (label, index) => (
            <div
              key={label}
              className={`rounded-xl border p-3 ${
                step === index + 1
                  ? 'border-crm-primary bg-crm-subtle'
                  : 'border-crm-border bg-white'
              }`}
            >
              <p className="text-xs text-crm-muted">ADIM {index + 1}</p>
              <p className="mt-1 text-sm font-semibold text-crm-primary">
                {label}
              </p>
            </div>
          ),
        )}
      </div>

      {step === 1 && (
        <section className="space-y-4 rounded-xl border border-crm-border bg-white p-5">
          <div>
            <h2 className="font-semibold text-crm-primary">Müşteri seçimi</h2>
            <p className="mt-1 text-sm text-crm-muted">
              Müşteri adını veya telefonun son dört hanesini arayın.
            </p>
          </div>

          {selectedCustomer ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-green-200 bg-green-50 p-4">
              <div>
                <p className="font-semibold text-crm-primary">
                  {selectedCustomer.fullName}
                </p>
                <p className="text-sm text-crm-muted">
                  {selectedCustomer.maskedPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="text-sm font-semibold underline"
              >
                Müşteriyi değiştir
              </button>
            </div>
          ) : (
            <>
              <input
                value={customerSearch}
                onChange={(event) => setCustomerSearch(event.target.value)}
                placeholder="Müşteri adı veya telefon son 4 hane..."
                className="h-12 w-full rounded-lg border border-crm-border px-4 text-sm outline-none focus:border-crm-focus"
              />

              {customerLoading && (
                <p className="text-sm text-crm-muted">Müşteriler aranıyor...</p>
              )}

              {customers.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => {
                    setSelectedCustomer(customer);
                    setCustomerSearch('');
                    setCustomers([]);
                    setError('');
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-crm-border p-4 text-left hover:bg-crm-canvas"
                >
                  <span>
                    <span className="block font-semibold text-crm-primary">
                      {customer.fullName}
                    </span>
                    <span className="text-xs text-crm-muted">
                      {customer.maskedPhone}
                    </span>
                  </span>
                  <span className="text-sm font-semibold">Seç</span>
                </button>
              ))}

              {customerSearch.trim().length >= 2 &&
                !customerLoading &&
                customers.length === 0 && (
                  <p className="text-sm text-crm-muted">
                    Eşleşen müşteri bulunamadı.
                  </p>
                )}

              <Link
                href="/customers"
                className="inline-block text-sm font-semibold text-crm-primary underline"
              >
                Yeni müşteri eklemek için müşteri yönetimine git
              </Link>
            </>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5 rounded-xl border border-crm-border bg-white p-5">
          <div>
            <h2 className="font-semibold text-crm-primary">Ürün seçimi</h2>
            <p className="mt-1 text-sm text-crm-muted">
              Ürün kodu, koku ailesi veya nota ile arayın.
            </p>
          </div>

          {productsLoading ? (
            <p className="text-sm text-crm-muted">Ürün kataloğu yükleniyor...</p>
          ) : productsError ? (
            <p role="alert" className="text-sm text-red-600">
              {productsError}
            </p>
          ) : (
            <>
              <input
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
                placeholder="Örn. A10, odunsu, vanilya..."
                className="h-11 w-full rounded-lg border border-crm-border px-3 text-sm"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="product-select" className="text-sm font-medium">
                    D&P ürünü
                  </label>
                  <select
                    id="product-select"
                    value={productId}
                    onChange={(event) => {
                      setProductId(event.target.value);
                      setVariantId('');
                    }}
                    className="h-11 w-full rounded-lg border border-crm-border bg-white px-3 text-sm"
                  >
                    <option value="">Ürün seçin</option>
                    {visibleProducts.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.code} · {product.fragranceFamily}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-crm-muted">
                    {visibleProducts.length} ürün gösteriliyor.
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="variant-select" className="text-sm font-medium">
                    Hacim / ambalaj
                  </label>
                  <select
                    id="variant-select"
                    value={variantId}
                    onChange={(event) => setVariantId(event.target.value)}
                    disabled={!selectedProduct}
                    className="h-11 w-full rounded-lg border border-crm-border bg-white px-3 text-sm disabled:opacity-50"
                  >
                    <option value="">Varyant seçin</option>
                    {selectedProduct?.variants
                      .filter((variant) => variant.isActive)
                      .map((variant) => (
                        <option key={variant.id} value={variant.id}>
                          {variant.volumeMl} cc · {variant.packagingType} ·{' '}
                          {money(variant.unitPrice)} · Stok: {variant.stockQuantity}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {selectedVariant && (
                <p className="rounded-lg bg-crm-canvas p-3 text-sm text-crm-primary">
                  Birim fiyat: <strong>{money(selectedVariant.unitPrice)}</strong>
                  {' · '}
                  Stok: <strong>{selectedVariant.stockQuantity}</strong>
                </p>
              )}

              <div className="flex flex-wrap items-end gap-3">
                <div className="w-28 space-y-2">
                  <label htmlFor="product-quantity" className="text-sm font-medium">
                    Adet
                  </label>
                  <input
                    id="product-quantity"
                    type="number"
                    min={1}
                    max={100}
                    value={quantity}
                    onChange={(event) => setQuantity(Number(event.target.value))}
                    className="h-11 w-full rounded-lg border border-crm-border px-3"
                  />
                </div>
                <button
                  type="button"
                  onClick={addToCart}
                  className="h-11 rounded-lg bg-crm-primary px-5 text-sm font-semibold text-white"
                >
                  Sepete ekle
                </button>
              </div>
            </>
          )}

          <div className="border-t border-crm-border pt-4">
            <h3 className="font-semibold text-crm-primary">
              Sepet ({cart.length})
            </h3>

            {cart.length === 0 ? (
              <p className="mt-3 text-sm text-crm-muted">
                Henüz ürün eklenmedi.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {cart.map((item) => (
                  <div key={item.variant.id} className="rounded-lg border border-crm-border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-crm-primary">
                          {item.product.code} · {item.variant.volumeMl} cc
                        </p>
                        <p className="text-xs text-crm-muted">
                          {money(item.variant.unitPrice)} / adet
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((current) =>
                            current.filter((line) => line.variant.id !== item.variant.id),
                          )
                        }
                        className="text-sm font-semibold text-red-600"
                      >
                        Kaldır
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-4">
                      <label className="text-sm">
                        Adet
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(item.variant.id, {
                              quantity: Number(event.target.value),
                            })
                          }
                          className="ml-2 h-9 w-20 rounded border border-crm-border px-2"
                        />
                      </label>

                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={item.isGift}
                          onChange={(event) =>
                            updateItem(item.variant.id, {
                              isGift: event.target.checked,
                              giftRecipient: event.target.checked ? item.giftRecipient : '',
                            })
                          }
                        />
                        Hediye
                      </label>

                      <strong className="ml-auto text-sm">
                        {money(item.variant.unitPrice * item.quantity)}
                      </strong>
                    </div>

                    {item.isGift && (
                      <input
                        value={item.giftRecipient}
                        onChange={(event) =>
                          updateItem(item.variant.id, {
                            giftRecipient: event.target.value,
                          })
                        }
                        maxLength={120}
                        placeholder="Hediye alıcısı notu (isteğe bağlı)"
                        className="mt-3 h-10 w-full rounded-lg border border-crm-border px-3 text-sm"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex justify-between border-t border-crm-border pt-4 text-sm">
              <strong>Ara toplam</strong>
              <strong>{money(subtotal)}</strong>
            </div>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-5 rounded-xl border border-crm-border bg-white p-5">
          <h2 className="font-semibold text-crm-primary">Ödeme ve sipariş özeti</h2>

          <div className="rounded-lg bg-crm-canvas p-4">
            <p className="text-xs text-crm-muted">MÜŞTERİ</p>
            <p className="mt-1 font-semibold text-crm-primary">
              {selectedCustomer?.fullName}
            </p>
            <p className="text-sm text-crm-muted">
              {selectedCustomer?.maskedPhone}
            </p>
          </div>

          <div className="space-y-3">
            {cart.map((item) => (
              <div key={item.variant.id} className="flex justify-between gap-3 text-sm">
                <span>
                  {item.product.code} · {item.variant.volumeMl} cc × {item.quantity}
                  {item.isGift ? ' · Hediye' : ''}
                </span>
                <strong>{money(item.variant.unitPrice * item.quantity)}</strong>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="order-channel" className="text-sm font-medium">
                Satış kanalı
              </label>
              <select
                id="order-channel"
                value={channel}
                onChange={(event) => setChannel(event.target.value as ContactChannel)}
                className="h-11 w-full rounded-lg border border-crm-border bg-white px-3 text-sm"
              >
                {channels.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="order-payment" className="text-sm font-medium">
                Ödeme yöntemi
              </label>
              <select
                id="order-payment"
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
                className="h-11 w-full rounded-lg border border-crm-border bg-white px-3 text-sm"
              >
                {payments.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="order-discount" className="text-sm font-medium">
              İndirim tutarı (TL)
            </label>
            <input
              id="order-discount"
              type="number"
              min={0}
              max={subtotal}
              step="0.01"
              value={discount}
              onChange={(event) => setDiscount(event.target.value)}
              className="h-11 w-full rounded-lg border border-crm-border px-3 text-sm"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="order-note" className="text-sm font-medium">
              Sipariş notu
            </label>
            <textarea
              id="order-note"
              rows={3}
              maxLength={1000}
              value={orderNote}
              onChange={(event) => setOrderNote(event.target.value)}
              className="w-full rounded-lg border border-crm-border px-3 py-2 text-sm"
              placeholder="Siparişe özel servis notu..."
            />
            <p className="text-xs text-crm-muted">
              En fazla 1000 karakter. Özel nitelikli kişisel veri yazmayın.
            </p>
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-crm-border p-4 text-sm">
            <input
              type="checkbox"
              checked={allowMissing}
              onChange={(event) => setAllowMissing(event.target.checked)}
              className="mt-1"
            />
            <span>
              Stok yetersizse ürünü eksik ürün olarak kaydetmeye izin ver.
              <span className="mt-1 block text-xs text-crm-muted">
                İşaretlenmezse stok yetersizliğinde sipariş reddedilir.
              </span>
            </span>
          </label>

          <div className="rounded-xl bg-crm-subtle p-5">
            <div className="flex justify-between text-sm">
              <span>Ara toplam</span>
              <span>{money(subtotal)}</span>
            </div>
            <div className="mt-2 flex justify-between text-sm">
              <span>İndirim</span>
              <span>- {money(Number.isFinite(discountAmount) ? discountAmount : 0)}</span>
            </div>
            <div className="mt-4 flex justify-between border-t border-crm-border pt-4">
              <strong>Genel toplam</strong>
              <strong className="text-xl">{money(total)}</strong>
            </div>
          </div>
        </section>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <footer className="flex flex-wrap justify-between gap-3">
        <button
          type="button"
          disabled={step === 1 || submitting}
          onClick={() => {
            setError('');
            setStep((current) => Math.max(1, current - 1));
          }}
          className="min-h-11 rounded-lg border border-crm-border px-5 text-sm font-semibold text-crm-primary disabled:opacity-40"
        >
          Geri
        </button>

        {step < 3 ? (
          <button
            type="button"
            onClick={goNext}
            className="min-h-11 rounded-lg bg-crm-primary px-5 text-sm font-semibold text-white"
          >
            Devam et
          </button>
        ) : (
          <button
            type="button"
            onClick={saveOrder}
            disabled={submitting}
            className="min-h-11 rounded-lg bg-crm-primary px-5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {submitting ? 'Kaydediliyor...' : 'Siparişi kaydet'}
          </button>
        )}
      </footer>
    </div>
  );
}
