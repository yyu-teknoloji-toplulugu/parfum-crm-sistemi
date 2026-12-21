'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  BOTTLE_SIZES_ML,
  CATALOG_FRAGRANCE_FAMILIES,
  DP_PRODUCT_CODE_REGEX,
  PACKAGING_TYPES,
  PRODUCT_GENDERS,
  PRODUCT_GENDER_LABELS,
  PRODUCT_SERIES_LABELS,
  PRODUCT_SERIES_TYPES,
  type BottleSizeMl,
  type CatalogFragranceFamily,
  type PackagingType,
  type ProductGender,
  type ProductSeriesType,
} from '@parfum-crm/shared';
import {
  AlertTriangle,
  Check,
  Minus,
  Plus,
  Power,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  ErrorState,
  FragranceBadge,
  StatusBadge,
  getStockStatus,
  resolveFragranceFamily,
} from '@/components/crm';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  formatTryPrice,
  joinNotesInput,
  parseNotesInput,
  productsApi,
  type CreateProductVariantPayload,
  type Product,
  type ProductVariant,
} from '../_lib/products-api';

interface ProductFormModalProps {
  open: boolean;
  product: Product | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: (message: string) => void;
}

interface DraftVariantRow {
  localId: string;
  volumeMl: BottleSizeMl;
  packagingType: PackagingType;
  unitPrice: string;
  stockQuantity: string;
  minStockThreshold: string;
}

interface EditableVariantState {
  unitPrice: string;
  stockQuantity: string;
  minStockThreshold: string;
}

function defaultDraftVariants(seriesType: ProductSeriesType): DraftVariantRow[] {
  const isSpecial = seriesType === 'SPECIAL_SERIES';
  const packagingType: PackagingType = isSpecial ? 'SPECIAL_BOXED' : 'STANDARD';
  return [
    {
      localId: 'default-small',
      volumeMl: isSpecial ? 55 : 50,
      packagingType,
      unitPrice: isSpecial ? '1450' : '600',
      stockQuantity: '10',
      minStockThreshold: '3',
    },
    {
      localId: 'default-large',
      volumeMl: 100,
      packagingType,
      unitPrice: isSpecial ? '2600' : '1100',
      stockQuantity: '6',
      minStockThreshold: '3',
    },
  ];
}

function toCatalogFamily(value: string): CatalogFragranceFamily {
  const resolved = resolveFragranceFamily(value);
  const indexMap: Record<string, CatalogFragranceFamily> = {
    WOODY: 'Odunsu',
    FLORAL: 'Çiçeksi',
    ORIENTAL: 'Oryantal',
    FRESH: 'Ferah',
    SPICY: 'Baharatlı',
    FRUITY: 'Meyveli',
    CITRUS: 'Turunçgil',
    AROMATIC: 'Aromatik',
  };
  return (resolved ? indexMap[resolved] : undefined) ?? 'Oryantal';
}

const INPUT_CLASS =
  'h-12 w-full rounded-lg border border-[#C7C3BA] bg-white px-3 text-sm text-crm-ink placeholder:text-[#6B7280] transition-colors focus:border-crm-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:h-10';

const LABEL_CLASS = 'mb-1.5 block text-[13px] font-medium text-crm-muted';

export function ProductFormModal({
  open,
  product,
  onOpenChange,
  onSuccess,
}: ProductFormModalProps) {
  const isEditMode = product !== null;

  const [activeTab, setActiveTab] = useState<'variants' | 'details'>('variants');
  const [code, setCode] = useState('');
  const [gender, setGender] = useState<ProductGender>('WOMEN');
  const [seriesType, setSeriesType] = useState<ProductSeriesType>('STANDARD');
  const [fragranceFamily, setFragranceFamily] =
    useState<CatalogFragranceFamily>('Çiçeksi');
  const [topNotesText, setTopNotesText] = useState('');
  const [middleNotesText, setMiddleNotesText] = useState('');
  const [baseNotesText, setBaseNotesText] = useState('');
  const [draftVariants, setDraftVariants] = useState<DraftVariantRow[]>(() =>
    defaultDraftVariants('STANDARD'),
  );

  // Mevcut ürünün varyant düzenleme state'leri
  const [managedVariants, setManagedVariants] = useState<ProductVariant[]>([]);
  const [variantEdits, setVariantEdits] = useState<
    Record<string, EditableVariantState>
  >({});
  const [newVariantVolume, setNewVariantVolume] = useState<BottleSizeMl>(50);
  const [newVariantPackaging, setNewVariantPackaging] =
    useState<PackagingType>('STANDARD');
  const [newVariantPrice, setNewVariantPrice] = useState('');
  const [newVariantStock, setNewVariantStock] = useState('0');
  const [newVariantThreshold, setNewVariantThreshold] = useState('3');

  // Yıkıcı işlem onay state'leri
  const [confirmDeactivateProduct, setConfirmDeactivateProduct] =
    useState(false);
  const [confirmDeactivateVariantId, setConfirmDeactivateVariantId] = useState<
    string | null
  >(null);

  // İşlem & hata state'leri
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<unknown>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setValidationError(null);
    setApiError(null);
    setConfirmDeactivateProduct(false);
    setConfirmDeactivateVariantId(null);

    if (product) {
      setActiveTab('variants');
      setCode(product.code);
      setGender(product.gender);
      setSeriesType(product.seriesType);
      setFragranceFamily(toCatalogFamily(product.fragranceFamily));
      setTopNotesText(joinNotesInput(product.topNotes));
      setMiddleNotesText(joinNotesInput(product.middleNotes));
      setBaseNotesText(joinNotesInput(product.baseNotes));
      setManagedVariants(product.variants);

      const initialEdits: Record<string, EditableVariantState> = {};
      for (const variant of product.variants) {
        initialEdits[variant.id] = {
          unitPrice: String(variant.unitPrice),
          stockQuantity: String(variant.stockQuantity),
          minStockThreshold: String(variant.minStockThreshold),
        };
      }
      setVariantEdits(initialEdits);

      const defaultPkg: PackagingType =
        product.seriesType === 'SPECIAL_SERIES' ? 'SPECIAL_BOXED' : 'STANDARD';
      setNewVariantPackaging(defaultPkg);
      setNewVariantVolume(product.seriesType === 'SPECIAL_SERIES' ? 55 : 50);
      setNewVariantPrice('');
      setNewVariantStock('0');
      setNewVariantThreshold('3');
    } else {
      setActiveTab('details');
      setCode('');
      setGender('WOMEN');
      setSeriesType('STANDARD');
      setFragranceFamily('Çiçeksi');
      setTopNotesText('');
      setMiddleNotesText('');
      setBaseNotesText('');
      setDraftVariants(defaultDraftVariants('STANDARD'));
      setManagedVariants([]);
      setVariantEdits({});
    }
  }, [open, product]);

  function handleSeriesTypeChange(nextSeries: ProductSeriesType) {
    setSeriesType(nextSeries);
    if (!isEditMode) {
      setDraftVariants(defaultDraftVariants(nextSeries));
    }
  }

  function updateDraftVariant(
    localId: string,
    patch: Partial<DraftVariantRow>,
  ) {
    setDraftVariants((prev) =>
      prev.map((row) => (row.localId === localId ? { ...row, ...patch } : row)),
    );
  }

  function addDraftVariantRow() {
    const usedVolumes = new Set(draftVariants.map((row) => row.volumeMl));
    const nextVolume =
      BOTTLE_SIZES_ML.find((size) => !usedVolumes.has(size)) ?? 100;
    const packagingType: PackagingType =
      seriesType === 'SPECIAL_SERIES' ? 'SPECIAL_BOXED' : 'STANDARD';

    setDraftVariants((prev) => [
      ...prev,
      {
        localId: `draft-${Date.now()}-${prev.length}`,
        volumeMl: nextVolume,
        packagingType,
        unitPrice: seriesType === 'SPECIAL_SERIES' ? '1450' : '600',
        stockQuantity: '0',
        minStockThreshold: '3',
      },
    ]);
  }

  function removeDraftVariantRow(localId: string) {
    setDraftVariants((prev) => prev.filter((row) => row.localId !== localId));
  }

  async function handleCreateProduct(event: FormEvent) {
    event.preventDefault();
    setValidationError(null);
    setApiError(null);

    const normalizedCode = code.trim().toUpperCase();
    if (!DP_PRODUCT_CODE_REGEX.test(normalizedCode)) {
      setValidationError(
        'Geçersiz D&P ürün kodu formatı. Örnek geçerli kodlar: A10, C20, U-C4, U-M5.',
      );
      return;
    }

    const variantsPayload: CreateProductVariantPayload[] = [];
    const seenPairs = new Set<string>();

    for (const row of draftVariants) {
      const unitPrice = Number(row.unitPrice.replace(',', '.'));
      const stockQuantity = Number(row.stockQuantity);
      const minStockThreshold = Number(row.minStockThreshold);

      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        setValidationError(
          `${row.volumeMl}cc varyantı için geçerli (0 veya üzeri) bir birim fiyat girin.`,
        );
        return;
      }
      if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
        setValidationError(
          `${row.volumeMl}cc varyantı için geçerli bir tam sayı stok adedi girin.`,
        );
        return;
      }
      if (!Number.isInteger(minStockThreshold) || minStockThreshold < 0) {
        setValidationError(
          `${row.volumeMl}cc varyantı için geçerli bir kritik stok eşiği girin.`,
        );
        return;
      }

      const pairKey = `${row.volumeMl}:${row.packagingType}`;
      if (seenPairs.has(pairKey)) {
        setValidationError(
          `Aynı hacim ve ambalaj tipi (${row.volumeMl}cc) birden fazla kez eklenemez.`,
        );
        return;
      }
      seenPairs.add(pairKey);

      variantsPayload.push({
        volumeMl: row.volumeMl,
        packagingType: row.packagingType,
        unitPrice: Math.round(unitPrice * 100) / 100,
        stockQuantity,
        minStockThreshold,
      });
    }

    setIsSubmitting(true);
    try {
      await productsApi.create({
        code: normalizedCode,
        gender,
        seriesType,
        fragranceFamily,
        topNotes: parseNotesInput(topNotesText),
        middleNotes: parseNotesInput(middleNotesText),
        baseNotes: parseNotesInput(baseNotesText),
        variants: variantsPayload,
      });

      onSuccess(`${normalizedCode} kodlu D&P ürünü kataloğa eklendi.`);
      onOpenChange(false);
    } catch (err) {
      setApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUpdateProductDetails(event: FormEvent) {
    event.preventDefault();
    if (!product) {
      return;
    }

    setValidationError(null);
    setApiError(null);

    const normalizedCode = code.trim().toUpperCase();
    if (!DP_PRODUCT_CODE_REGEX.test(normalizedCode)) {
      setValidationError(
        'Geçersiz D&P ürün kodu formatı. Örnek geçerli kodlar: A10, C20, U-C4, U-M5.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await productsApi.update(product.id, {
        code: normalizedCode,
        gender,
        seriesType,
        fragranceFamily,
        topNotes: parseNotesInput(topNotesText),
        middleNotes: parseNotesInput(middleNotesText),
        baseNotes: parseNotesInput(baseNotesText),
      });

      onSuccess(`${normalizedCode} ürün bilgileri güncellendi.`);
      onOpenChange(false);
    } catch (err) {
      setApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleProductActive() {
    if (!product) {
      return;
    }
    setValidationError(null);
    setApiError(null);
    setIsSubmitting(true);

    try {
      if (product.isActive) {
        await productsApi.deactivate(product.id);
        onSuccess(`${product.code} ürünü ve bağlı varyantları pasife alındı.`);
      } else {
        await productsApi.update(product.id, { isActive: true });
        onSuccess(`${product.code} ürünü tekrar satışa açıldı.`);
      }
      onOpenChange(false);
    } catch (err) {
      setApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateVariantField(
    variantId: string,
    field: keyof EditableVariantState,
    value: string,
  ) {
    setVariantEdits((prev) => ({
      ...prev,
      [variantId]: {
        ...(prev[variantId] ?? {
          unitPrice: '0',
          stockQuantity: '0',
          minStockThreshold: '3',
        }),
        [field]: value,
      },
    }));
  }

  function adjustVariantStock(variantId: string, delta: number) {
    const current = Number(variantEdits[variantId]?.stockQuantity ?? '0');
    const safeCurrent = Number.isFinite(current) ? Math.trunc(current) : 0;
    const nextValue = Math.max(0, safeCurrent + delta);
    updateVariantField(variantId, 'stockQuantity', String(nextValue));
  }

  async function handleSaveVariant(variant: ProductVariant) {
    if (!product) {
      return;
    }
    const edit = variantEdits[variant.id];
    if (!edit) {
      return;
    }

    setValidationError(null);
    setApiError(null);

    const unitPrice = Number(edit.unitPrice.replace(',', '.'));
    const stockQuantity = Number(edit.stockQuantity);
    const minStockThreshold = Number(edit.minStockThreshold);

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      setValidationError(
        `${variant.volumeMl}cc varyantı için geçerli bir fiyat girin.`,
      );
      return;
    }
    if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
      setValidationError(
        `${variant.volumeMl}cc varyantı için geçerli bir tam sayı stok adedi girin.`,
      );
      return;
    }
    if (!Number.isInteger(minStockThreshold) || minStockThreshold < 0) {
      setValidationError(
        `${variant.volumeMl}cc varyantı için geçerli bir kritik stok eşiği girin.`,
      );
      return;
    }

    setBusyVariantId(variant.id);
    try {
      const updated = await productsApi.updateVariant(product.id, variant.id, {
        unitPrice: Math.round(unitPrice * 100) / 100,
        stockQuantity,
        minStockThreshold,
      });

      setManagedVariants((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      onSuccess(
        `${product.code} (${updated.volumeMl}cc) fiyatı ${formatTryPrice(updated.unitPrice)} ve stoğu ${updated.stockQuantity} adet olarak güncellendi.`,
      );
    } catch (err) {
      setApiError(err);
    } finally {
      setBusyVariantId(null);
    }
  }

  async function handleToggleVariantActive(variant: ProductVariant) {
    if (!product) {
      return;
    }
    setValidationError(null);
    setApiError(null);
    setBusyVariantId(variant.id);

    try {
      const updated = variant.isActive
        ? await productsApi.deactivateVariant(product.id, variant.id)
        : await productsApi.updateVariant(product.id, variant.id, {
            isActive: true,
          });

      setManagedVariants((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setConfirmDeactivateVariantId(null);
      onSuccess(
        variant.isActive
          ? `${product.code} (${variant.volumeMl}cc) varyantı pasife alındı.`
          : `${product.code} (${variant.volumeMl}cc) varyantı yeniden aktifleştirildi.`,
      );
    } catch (err) {
      setApiError(err);
    } finally {
      setBusyVariantId(null);
    }
  }

  async function handleAddVariant(event: FormEvent) {
    event.preventDefault();
    if (!product) {
      return;
    }

    setValidationError(null);
    setApiError(null);

    const unitPrice = Number(newVariantPrice.replace(',', '.'));
    const stockQuantity = Number(newVariantStock);
    const minStockThreshold = Number(newVariantThreshold);

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      setValidationError('Yeni varyant için geçerli bir birim fiyat (TL) girin.');
      return;
    }
    if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
      setValidationError('Yeni varyant için geçerli bir stok adedi girin.');
      return;
    }
    if (!Number.isInteger(minStockThreshold) || minStockThreshold < 0) {
      setValidationError('Yeni varyant için geçerli bir kritik stok eşiği girin.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await productsApi.addVariant(product.id, {
        volumeMl: newVariantVolume,
        packagingType: newVariantPackaging,
        unitPrice: Math.round(unitPrice * 100) / 100,
        stockQuantity,
        minStockThreshold,
      });

      setManagedVariants((prev) =>
        [...prev, created].sort((a, b) => a.volumeMl - b.volumeMl),
      );
      setVariantEdits((prev) => ({
        ...prev,
        [created.id]: {
          unitPrice: String(created.unitPrice),
          stockQuantity: String(created.stockQuantity),
          minStockThreshold: String(created.minStockThreshold),
        },
      }));
      setNewVariantPrice('');
      setNewVariantStock('0');
      setNewVariantThreshold('3');
      onSuccess(`${product.code} ürününe ${created.volumeMl}cc varyantı eklendi.`);
    } catch (err) {
      setApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border border-crm-border bg-white p-5 sm:max-w-2xl md:p-6">
        <DialogHeader className="pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-lg font-bold text-crm-primary">
              {isEditMode
                ? `${product.code} — Ürün, Fiyat & Stok Yönetimi`
                : 'Yeni D&P Parfüm Ürünü Ekle'}
            </DialogTitle>
            {isEditMode && (
              <FragranceBadge family={product.fragranceFamily} size="sm" />
            )}
          </div>
          <DialogDescription className="text-sm text-crm-muted">
            {isEditMode
              ? 'Yalnızca Dükkan Sahibi (OWNER) yetkisiyle varyant fiyatlarını, anlık stoğu ve ürün bilgilerini güncelleyebilirsiniz.'
              : 'D&P ürün kodu, koku ailesi, notalar ve başlangıç şişe varyantlarını (50cc / 55cc / 100cc) tanımlayın. Marka muadil adı tutulmaz.'}
          </DialogDescription>
        </DialogHeader>

        {/* Düzenleme modunda sekme çubuğu */}
        {isEditMode && (
          <div
            role="tablist"
            aria-label="Ürün yönetim sekmeleri"
            className="grid grid-cols-2 gap-2 rounded-xl border border-crm-border bg-crm-subtle p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'variants'}
              onClick={() => {
                setActiveTab('variants');
                setValidationError(null);
                setApiError(null);
              }}
              className={cn(
                'min-h-12 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10',
                activeTab === 'variants'
                  ? 'bg-white text-crm-primary shadow-xs'
                  : 'text-crm-muted hover:text-crm-ink',
              )}
            >
              Fiyat & Stok Varyantları ({managedVariants.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'details'}
              onClick={() => {
                setActiveTab('details');
                setValidationError(null);
                setApiError(null);
              }}
              className={cn(
                'min-h-12 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10',
                activeTab === 'details'
                  ? 'bg-white text-crm-primary shadow-xs'
                  : 'text-crm-muted hover:text-crm-ink',
              )}
            >
              Ürün Bilgileri & Notalar
            </button>
          </div>
        )}

        {/* Güvenli Hata ve Doğrulama Bildirimleri */}
        {validationError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm font-medium text-[#92400E]"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-[#D97706]"
              aria-hidden="true"
            />
            <span>{validationError}</span>
          </div>
        )}

        {Boolean(apiError) && <ErrorState error={apiError} compact />}

        {/* MOD A: DÜZENLEME -> VARYANTLAR, FİYAT & STOK */}
        {isEditMode && activeTab === 'variants' && (
          <div className="space-y-5">
            <div className="space-y-3">
              {managedVariants.length === 0 ? (
                <p className="rounded-xl border border-dashed border-crm-border bg-crm-canvas p-4 text-sm text-crm-muted">
                  Bu ürüne bağlı varyant bulunmuyor. Aşağıdan yeni bir 50cc,
                  55cc veya 100cc varyantı ekleyebilirsiniz.
                </p>
              ) : (
                managedVariants.map((variant) => {
                  const edit = variantEdits[variant.id] ?? {
                    unitPrice: String(variant.unitPrice),
                    stockQuantity: String(variant.stockQuantity),
                    minStockThreshold: String(variant.minStockThreshold),
                  };
                  const currentStockNum = Number(edit.stockQuantity);
                  const currentThresholdNum = Number(edit.minStockThreshold);
                  const previewStatus = getStockStatus(
                    Number.isFinite(currentStockNum)
                      ? currentStockNum
                      : variant.stockQuantity,
                    Number.isFinite(currentThresholdNum)
                      ? currentThresholdNum
                      : variant.minStockThreshold,
                    variant.isActive,
                  );
                  const isBusy = busyVariantId === variant.id;
                  const isConfirming = confirmDeactivateVariantId === variant.id;

                  return (
                    <div
                      key={variant.id}
                      className={cn(
                        'space-y-3 rounded-xl border p-4',
                        variant.isActive
                          ? 'border-crm-border bg-crm-canvas/50'
                          : 'border-crm-border bg-crm-subtle/60 opacity-85',
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-base font-bold text-crm-primary tabular-nums">
                            {variant.volumeMl}cc
                          </span>
                          <span className="rounded-md border border-crm-border bg-white px-2 py-0.5 font-mono text-xs text-crm-muted">
                            {variant.sku}
                          </span>
                          <StatusBadge status={previewStatus} size="sm" />
                        </div>

                        {variant.isActive ? (
                          isConfirming ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleToggleVariantActive(variant)
                                }
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#991B1B] px-3 text-xs font-semibold text-white hover:bg-[#7F1D1D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-9"
                              >
                                <Check className="size-3.5" aria-hidden="true" />
                                <span>Pasife Almayı Onayla</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setConfirmDeactivateVariantId(null)
                                }
                                className="inline-flex min-h-11 items-center rounded-lg border border-[#C7C3BA] bg-white px-3 text-xs font-medium text-crm-ink hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-9"
                              >
                                Vazgeç
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setConfirmDeactivateVariantId(variant.id)
                              }
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-9"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              <span>Pasife Al</span>
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleToggleVariantActive(variant)
                            }
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 text-xs font-semibold text-[#065F46] hover:bg-[#D1FAE5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-9"
                          >
                            <RotateCcw className="size-3.5" aria-hidden="true" />
                            <span>Aktifleştir</span>
                          </button>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label
                            htmlFor={`price-${variant.id}`}
                            className={LABEL_CLASS}
                          >
                            Birim Fiyat (TL)
                          </label>
                          <input
                            id={`price-${variant.id}`}
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            value={edit.unitPrice}
                            onChange={(e) =>
                              updateVariantField(
                                variant.id,
                                'unitPrice',
                                e.target.value,
                              )
                            }
                            className={cn(INPUT_CLASS, 'font-mono tabular-nums')}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`stock-${variant.id}`}
                            className={LABEL_CLASS}
                          >
                            Anlık Stok (Adet)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`${variant.volumeMl}cc stoğunu 1 azalt`}
                              onClick={() => adjustVariantStock(variant.id, -1)}
                              className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-[#C7C3BA] bg-white text-crm-ink hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:size-10"
                            >
                              <Minus className="size-4" aria-hidden="true" />
                            </button>
                            <input
                              id={`stock-${variant.id}`}
                              type="number"
                              min="0"
                              step="1"
                              inputMode="numeric"
                              value={edit.stockQuantity}
                              onChange={(e) =>
                                updateVariantField(
                                  variant.id,
                                  'stockQuantity',
                                  e.target.value,
                                )
                              }
                              className={cn(
                                INPUT_CLASS,
                                'text-center font-mono tabular-nums',
                              )}
                            />
                            <button
                              type="button"
                              aria-label={`${variant.volumeMl}cc stoğunu 1 artır`}
                              onClick={() => adjustVariantStock(variant.id, 1)}
                              className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-[#C7C3BA] bg-white text-crm-ink hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:size-10"
                            >
                              <Plus className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={`threshold-${variant.id}`}
                            className={LABEL_CLASS}
                          >
                            Kritik Stok Eşiği
                          </label>
                          <input
                            id={`threshold-${variant.id}`}
                            type="number"
                            min="0"
                            step="1"
                            inputMode="numeric"
                            value={edit.minStockThreshold}
                            onChange={(e) =>
                              updateVariantField(
                                variant.id,
                                'minStockThreshold',
                                e.target.value,
                              )
                            }
                            className={cn(INPUT_CLASS, 'font-mono tabular-nums')}
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleSaveVariant(variant)}
                          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-crm-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-[#2B364D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus disabled:opacity-60 xl:min-h-10"
                        >
                          <Save className="size-4" aria-hidden="true" />
                          <span>
                            {isBusy
                              ? 'Kaydediliyor...'
                              : `${variant.volumeMl}cc Güncelle`}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Mevcut ürüne yeni varyant ekleme formu */}
            <form
              onSubmit={(e) => void handleAddVariant(e)}
              className="space-y-3 rounded-xl border border-dashed border-[#C7C3BA] bg-crm-subtle/40 p-4"
            >
              <h3 className="text-sm font-semibold text-crm-primary">
                + Yeni Şişe Varyantı Ekle (50cc / 55cc / 100cc)
              </h3>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="new-variant-volume" className={LABEL_CLASS}>
                    Hacim
                  </label>
                  <select
                    id="new-variant-volume"
                    value={newVariantVolume}
                    onChange={(e) =>
                      setNewVariantVolume(Number(e.target.value) as BottleSizeMl)
                    }
                    className={INPUT_CLASS}
                  >
                    {BOTTLE_SIZES_ML.map((size) => (
                      <option key={size} value={size}>
                        {size}cc
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="new-variant-pkg" className={LABEL_CLASS}>
                    Ambalaj
                  </label>
                  <select
                    id="new-variant-pkg"
                    value={newVariantPackaging}
                    onChange={(e) =>
                      setNewVariantPackaging(e.target.value as PackagingType)
                    }
                    className={INPUT_CLASS}
                  >
                    {PACKAGING_TYPES.map((pkg) => (
                      <option key={pkg} value={pkg}>
                        {pkg === 'SPECIAL_BOXED' ? 'Özel Kutulu' : 'Standart'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="new-variant-price" className={LABEL_CLASS}>
                    Fiyat (TL)
                  </label>
                  <input
                    id="new-variant-price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    placeholder="Örn: 650"
                    value={newVariantPrice}
                    onChange={(e) => setNewVariantPrice(e.target.value)}
                    className={cn(INPUT_CLASS, 'font-mono tabular-nums')}
                  />
                </div>

                <div>
                  <label htmlFor="new-variant-stock" className={LABEL_CLASS}>
                    Stok / Eşik
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      id="new-variant-stock"
                      type="number"
                      min="0"
                      step="1"
                      aria-label="Yeni varyant stok adedi"
                      value={newVariantStock}
                      onChange={(e) => setNewVariantStock(e.target.value)}
                      className={cn(INPUT_CLASS, 'font-mono tabular-nums')}
                    />
                    <input
                      type="number"
                      min="0"
                      step="1"
                      aria-label="Yeni varyant kritik stok eşiği"
                      value={newVariantThreshold}
                      onChange={(e) => setNewVariantThreshold(e.target.value)}
                      className={cn(INPUT_CLASS, 'font-mono tabular-nums')}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-crm-primary bg-white px-4 text-sm font-semibold text-crm-primary transition-colors hover:bg-crm-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus disabled:opacity-60 xl:min-h-10"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{isSubmitting ? 'Ekleniyor...' : 'Varyant Ekle'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MOD B: YENİ ÜRÜN veya MEVCUT ÜRÜN BİLGİLERİ */}
        {(!isEditMode || activeTab === 'details') && (
          <form
            onSubmit={(e) =>
              void (isEditMode
                ? handleUpdateProductDetails(e)
                : handleCreateProduct(e))
            }
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="product-code-input" className={LABEL_CLASS}>
                  D&P Ürün Kodu *
                </label>
                <input
                  id="product-code-input"
                  type="text"
                  required
                  maxLength={16}
                  placeholder="Örn: A10, C20, U-C4"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className={cn(INPUT_CLASS, 'font-mono font-semibold uppercase')}
                />
                <p className="mt-1 text-xs text-[#6B7280]">
                  Yalnızca D&P kodu girilir; marka muadil adı kaydedilmez.
                </p>
              </div>

              <div>
                <label htmlFor="product-family-select" className={LABEL_CLASS}>
                  Koku Ailesi *
                </label>
                <select
                  id="product-family-select"
                  value={fragranceFamily}
                  onChange={(e) =>
                    setFragranceFamily(e.target.value as CatalogFragranceFamily)
                  }
                  className={INPUT_CLASS}
                >
                  {CATALOG_FRAGRANCE_FAMILIES.map((fam) => (
                    <option key={fam} value={fam}>
                      {fam}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="product-gender-select" className={LABEL_CLASS}>
                  Cinsiyet Kategorisi *
                </label>
                <select
                  id="product-gender-select"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as ProductGender)}
                  className={INPUT_CLASS}
                >
                  {PRODUCT_GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {PRODUCT_GENDER_LABELS[g]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="product-series-select" className={LABEL_CLASS}>
                  Seri Tipi *
                </label>
                <select
                  id="product-series-select"
                  value={seriesType}
                  onChange={(e) =>
                    handleSeriesTypeChange(e.target.value as ProductSeriesType)
                  }
                  className={INPUT_CLASS}
                >
                  {PRODUCT_SERIES_TYPES.map((s) => (
                    <option key={s} value={s}>
                      {PRODUCT_SERIES_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="product-top-notes" className={LABEL_CLASS}>
                  Üst Notalar
                </label>
                <input
                  id="product-top-notes"
                  type="text"
                  placeholder="Bergamot, Safran"
                  value={topNotesText}
                  onChange={(e) => setTopNotesText(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="product-middle-notes" className={LABEL_CLASS}>
                  Orta Notalar
                </label>
                <input
                  id="product-middle-notes"
                  type="text"
                  placeholder="Yasemin, Gül"
                  value={middleNotesText}
                  onChange={(e) => setMiddleNotesText(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="product-base-notes" className={LABEL_CLASS}>
                  Baz Notalar
                </label>
                <input
                  id="product-base-notes"
                  type="text"
                  placeholder="Vanilya, Sedir, Misk"
                  value={baseNotesText}
                  onChange={(e) => setBaseNotesText(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Yalnızca yeni ürün eklerken başlangıç şişe varyantları */}
            {!isEditMode && (
              <div className="space-y-3 rounded-xl border border-crm-border bg-crm-canvas/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-crm-primary">
                      Başlangıç Şişe Varyantları (50cc / 55cc / 100cc)
                    </h3>
                    <p className="text-xs text-crm-muted">
                      Ürünle birlikte tek işlemde oluşturulacak hacim, fiyat ve
                      stok bilgileri.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={draftVariants.length >= 6}
                    onClick={addDraftVariantRow}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#C7C3BA] bg-white px-3 text-xs font-semibold text-crm-primary hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus disabled:opacity-50 xl:min-h-9"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    <span>Varyant Satırı Ekle</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {draftVariants.map((row) => (
                    <div
                      key={row.localId}
                      className="grid items-end gap-2.5 rounded-lg border border-crm-border bg-white p-3 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-2">
                        <label className={LABEL_CLASS}>Hacim</label>
                        <select
                          aria-label="Varyant hacmi"
                          value={row.volumeMl}
                          onChange={(e) =>
                            updateDraftVariant(row.localId, {
                              volumeMl: Number(e.target.value) as BottleSizeMl,
                            })
                          }
                          className={INPUT_CLASS}
                        >
                          {BOTTLE_SIZES_ML.map((size) => (
                            <option key={size} value={size}>
                              {size}cc
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className={LABEL_CLASS}>Ambalaj</label>
                        <select
                          aria-label="Varyant ambalaj tipi"
                          value={row.packagingType}
                          onChange={(e) =>
                            updateDraftVariant(row.localId, {
                              packagingType: e.target.value as PackagingType,
                            })
                          }
                          className={INPUT_CLASS}
                        >
                          {PACKAGING_TYPES.map((pkg) => (
                            <option key={pkg} value={pkg}>
                              {pkg === 'SPECIAL_BOXED'
                                ? 'Özel Kutulu'
                                : 'Standart'}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className={LABEL_CLASS}>Fiyat (TL)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          aria-label="Varyant birim fiyatı"
                          value={row.unitPrice}
                          onChange={(e) =>
                            updateDraftVariant(row.localId, {
                              unitPrice: e.target.value,
                            })
                          }
                          className={cn(INPUT_CLASS, 'font-mono tabular-nums')}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className={LABEL_CLASS}>Stok</label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          required
                          aria-label="Varyant stok adedi"
                          value={row.stockQuantity}
                          onChange={(e) =>
                            updateDraftVariant(row.localId, {
                              stockQuantity: e.target.value,
                            })
                          }
                          className={cn(INPUT_CLASS, 'font-mono tabular-nums')}
                        />
                      </div>

                      <div className="flex items-end gap-1.5 sm:col-span-2">
                        <div className="flex-1">
                          <label className={LABEL_CLASS}>Eşik</label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            required
                            aria-label="Varyant kritik stok eşiği"
                            value={row.minStockThreshold}
                            onChange={(e) =>
                              updateDraftVariant(row.localId, {
                                minStockThreshold: e.target.value,
                              })
                            }
                            className={cn(INPUT_CLASS, 'font-mono tabular-nums')}
                          />
                        </div>
                        {draftVariants.length > 1 && (
                          <button
                            type="button"
                            aria-label="Varyant satırını kaldır"
                            onClick={() => removeDraftVariantRow(row.localId)}
                            className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:size-10"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Düzenleme modunda yıkıcı işlem (Pasife Al / Tekrar Aktifleştir) */}
            {isEditMode && (
              <div className="rounded-xl border border-crm-border bg-crm-subtle/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-crm-ink">
                      {product.isActive
                        ? 'Ürünü Satıştan Kaldır (Pasife Al)'
                        : 'Pasif Ürünü Tekrar Satışa Aç'}
                    </p>
                    <p className="text-xs text-crm-muted">
                      {product.isActive
                        ? 'Geçmiş sipariş kayıtları korunur; ürün ve tüm varyantları pasife alınır.'
                        : 'Ürün tekrar katalogda aktif olarak listelenir.'}
                    </p>
                  </div>

                  {product.isActive ? (
                    confirmDeactivateProduct ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => void handleToggleProductActive()}
                          className="inline-flex min-h-12 items-center gap-1.5 rounded-lg bg-[#991B1B] px-4 text-sm font-semibold text-white hover:bg-[#7F1D1D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10"
                        >
                          <Power className="size-4" aria-hidden="true" />
                          <span>Evet, Pasife Al</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => setConfirmDeactivateProduct(false)}
                          className="inline-flex min-h-12 items-center rounded-lg border border-[#C7C3BA] bg-white px-4 text-sm font-medium text-crm-ink hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10"
                        >
                          Vazgeç
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setConfirmDeactivateProduct(true)}
                        className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 text-sm font-semibold text-[#991B1B] hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10"
                      >
                        <Power className="size-4" aria-hidden="true" />
                        <span>Pasife Al</span>
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleToggleProductActive()}
                      className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 text-sm font-semibold text-[#065F46] hover:bg-[#D1FAE5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10"
                    >
                      <RotateCcw className="size-4" aria-hidden="true" />
                      <span>Aktifleştir</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2.5 border-t border-crm-border pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
                className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#C7C3BA] bg-white px-5 text-sm font-medium text-crm-ink transition-colors hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-11"
              >
                Kapat
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-crm-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2B364D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus disabled:opacity-60 xl:min-h-11"
              >
                <Save className="size-4" aria-hidden="true" />
                <span>
                  {isSubmitting
                    ? 'Kaydediliyor...'
                    : isEditMode
                      ? 'Ürün Bilgilerini Kaydet'
                      : 'Ürünü Kataloğa Ekle'}
                </span>
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
