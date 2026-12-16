-- D&P Perfumum gerçek katalog uyumu (Issue #9 / #11):
-- 1. Unisex & Niche ürün kodlarını (ör. U-C4, U-TY11, U-M5) destekler.
-- 2. Özel seri 55cc (Niche 1450 TL / Color Niche 1700 TL) şişe hacmini destekler.
ALTER TABLE "products"
  DROP CONSTRAINT IF EXISTS "chk_products_code_format",
  ADD CONSTRAINT "chk_products_code_format"
    CHECK ("code" ~ '^(U-)?[A-Z]{1,2}[0-9]+$');

ALTER TABLE "product_variants"
  DROP CONSTRAINT IF EXISTS "chk_product_variants_volume_ml",
  ADD CONSTRAINT "chk_product_variants_volume_ml"
    CHECK ("volume_ml" IN (50, 55, 100));
