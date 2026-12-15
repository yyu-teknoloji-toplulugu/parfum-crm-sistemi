-- =============================================================================
-- D&P Perfumum CRM — PostgreSQL 17 Eklentiler, Türkçe Arama, İndeksler & KVKK
-- Referans: docs/crm-database.md (Issue #10)
-- =============================================================================

-- 1. PostgreSQL 17 Eklentileri (kısmi arama & Türkçe karakter duyarsız arama)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- 2. IMMUTABLE Türkçe Karakter Normalizasyon Fonksiyonları
-- unaccent() varsayılan olarak STABLE olduğu için expression index'te
-- kullanılabilmek üzere IMMUTABLE sarmalayıcı tanımlanır.
CREATE OR REPLACE FUNCTION public.normalize_tr_search(input TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$
  SELECT lower(
    replace(
      public.unaccent('public.unaccent', input),
      'ı',
      'i'
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.normalize_tr_text_array(
  arr1 TEXT[],
  arr2 TEXT[],
  arr3 TEXT[]
)
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT public.normalize_tr_search(trim(val))
      FROM unnest(
        COALESCE(arr1, '{}') || COALESCE(arr2, '{}') || COALESCE(arr3, '{}')
      ) AS val
      WHERE trim(val) <> ''
      ORDER BY 1
    ),
    '{}'
  );
$$;

-- 3. products.all_notes_normalized Otomatik Senkronizasyon Trigger'ı
-- Prisma Client üzerinden yapılan create/update işlemlerinde tüm notaların
-- normalize edilmiş halini otomatik hesaplar.
CREATE OR REPLACE FUNCTION public.sync_product_all_notes_normalized()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.all_notes_normalized := public.normalize_tr_text_array(
    NEW.top_notes,
    NEW.middle_notes,
    NEW.base_notes
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_sync_all_notes_normalized ON "products";

CREATE TRIGGER trg_products_sync_all_notes_normalized
BEFORE INSERT OR UPDATE OF top_notes, middle_notes, base_notes
ON "products"
FOR EACH ROW
EXECUTE FUNCTION public.sync_product_all_notes_normalized();

-- 4. Veri Bütünlüğü ve D&P İş Kuralları CHECK Kısıtları
ALTER TABLE "customers"
  ADD CONSTRAINT "chk_customers_total_orders_count_non_negative"
    CHECK ("total_orders_count" >= 0);

ALTER TABLE "products"
  ADD CONSTRAINT "chk_products_code_format"
    CHECK ("code" ~ '^[A-Z][0-9]+$');

ALTER TABLE "product_variants"
  ADD CONSTRAINT "chk_product_variants_volume_ml"
    CHECK ("volume_ml" IN (50, 100)),
  ADD CONSTRAINT "chk_product_variants_unit_price_non_negative"
    CHECK ("unit_price" >= 0),
  ADD CONSTRAINT "chk_product_variants_stock_non_negative"
    CHECK ("stock_quantity" >= 0),
  ADD CONSTRAINT "chk_product_variants_min_stock_non_negative"
    CHECK ("min_stock_threshold" >= 0);

ALTER TABLE "orders"
  ADD CONSTRAINT "chk_orders_subtotal_non_negative"
    CHECK ("subtotal_amount" >= 0),
  ADD CONSTRAINT "chk_orders_discount_non_negative"
    CHECK ("discount_amount" >= 0),
  ADD CONSTRAINT "chk_orders_total_non_negative"
    CHECK ("total_amount" >= 0),
  ADD CONSTRAINT "chk_orders_total_equals_subtotal_minus_discount"
    CHECK ("total_amount" = "subtotal_amount" - "discount_amount");

ALTER TABLE "order_items"
  ADD CONSTRAINT "chk_order_items_quantity_positive"
    CHECK ("quantity" > 0),
  ADD CONSTRAINT "chk_order_items_unit_price_non_negative"
    CHECK ("unit_price_snapshot" >= 0),
  ADD CONSTRAINT "chk_order_items_line_total_non_negative"
    CHECK ("line_total" >= 0),
  ADD CONSTRAINT "chk_order_items_line_total_consistency"
    CHECK ("line_total" = "quantity" * "unit_price_snapshot");

-- 5. Yüksek Performanslı Arama ve Operasyon İndeksleri (< 10 ms hedefi)

-- 5.1. CUSTOMERS: Aktif tekil telefon, kısmi telefon, son 4 hane, Türkçe isim, pasif müşteri & koku tercihleri
CREATE UNIQUE INDEX "uq_customers_phone_active"
  ON "customers" ("phone")
  WHERE "deleted_at" IS NULL;

CREATE INDEX "idx_customers_phone_trgm"
  ON "customers" USING GIN ("phone" gin_trgm_ops)
  WHERE "deleted_at" IS NULL;

CREATE INDEX "idx_customers_phone_last4"
  ON "customers" (right("phone", 4))
  WHERE "deleted_at" IS NULL;

CREATE INDEX "idx_customers_full_name_trgm"
  ON "customers" USING GIN (public.normalize_tr_search("full_name") gin_trgm_ops)
  WHERE "deleted_at" IS NULL;

CREATE INDEX "idx_customers_last_order_activity"
  ON "customers" ("last_order_at" DESC NULLS LAST, "total_orders_count" DESC)
  WHERE "deleted_at" IS NULL;

CREATE INDEX "idx_customers_preferred_notes_gin"
  ON "customers" USING GIN ("preferred_notes");

CREATE INDEX "idx_customers_preferred_families_gin"
  ON "customers" USING GIN ("preferred_families");

-- 5.2. PRODUCTS & VARIANTS: D&P kod trigram, kategori/seri, koku ailesi, notalar GIN & eksik stok
CREATE INDEX "idx_products_code_trgm"
  ON "products" USING GIN ("code" gin_trgm_ops);

CREATE INDEX "idx_products_gender_series_active"
  ON "products" ("gender", "series_type")
  WHERE "is_active" = true;

CREATE INDEX "idx_products_fragrance_family_norm"
  ON "products" (public.normalize_tr_search("fragrance_family"))
  WHERE "is_active" = true;

CREATE INDEX "idx_products_all_notes_gin"
  ON "products" USING GIN ("all_notes_normalized");

CREATE INDEX "idx_product_variants_product_active"
  ON "product_variants" ("product_id", "volume_ml")
  WHERE "is_active" = true;

CREATE INDEX "idx_product_variants_low_stock"
  ON "product_variants" ("stock_quantity" ASC, "product_id")
  WHERE "is_active" = true AND "stock_quantity" <= "min_stock_threshold";

-- 5.3. ORDERS & ORDER_ITEMS: Eksik ürün bekleyen sipariş ve kalemler (Partial B-Tree)
CREATE INDEX "idx_orders_missing_items"
  ON "orders" ("ordered_at" DESC)
  WHERE "status" = 'MISSING_ITEM';

CREATE INDEX "idx_order_items_missing"
  ON "order_items" ("product_id", "product_variant_id")
  WHERE "fulfillment_status" = 'MISSING';

-- 6. KVKK Telefon Maskeleme Fonksiyonu ve Güvenli Müşteri Görünümü
CREATE OR REPLACE FUNCTION public.mask_phone(raw_phone TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$
  SELECT CASE
    WHEN length(raw_phone) >= 10 THEN
      left(raw_phone, 3) || ' *** *** ' || right(raw_phone, 4)
    ELSE
      '***' || right(raw_phone, 2)
  END;
$$;

CREATE OR REPLACE VIEW public.v_customers_masked AS
SELECT
  "id",
  "full_name",
  public.mask_phone("phone") AS "masked_phone",
  "contact_channel",
  "preferred_families",
  "preferred_notes",
  "loyalty_note",
  "kvkk_consent_at",
  "last_order_at",
  "total_orders_count",
  "created_at",
  "updated_at"
FROM "customers"
WHERE "deleted_at" IS NULL;
