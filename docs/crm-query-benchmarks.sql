-- =============================================================================
-- D&P Perfumum CRM — PostgreSQL 17 EXPLAIN (ANALYZE, BUFFERS) Sorgu Benchmarkları
-- Görev: Issue #11 (Serhat Pulat — @srhatplt0)
-- =============================================================================
-- Test Ortamı & Veri Hacmi (pnpm db:seed — gerçek 204 ürünlü D&P kataloğu +
-- tamamı KVKK uyumlu anonim/sentetik müşteri ve sipariş verileri):
--   Motor      : PostgreSQL 17 (postgres:17-alpine, Docker)
--   Kayıtlar   : users=2 | products=204 | product_variants=397
--                customers=1.200 | orders=3.600 | order_items=5.400
--   Hedef      : Tüm kritik CRM ve kasa sorgularında < 10 ms çalışma süresi
--
-- ÖZET BENCHMARK TABLOSU:
--   1. Telefon son 4 hane araması ('5432')         : 0.339 ms (Index Scan — idx_customers_phone_last4)
--   2. Türkçe duyarsız ad arama ('oguz' -> 'Oğuz') : 1.345 ms (Bitmap Index Scan — idx_customers_full_name_trgm)
--   3. D&P parfüm kodu alan müşteriler ('A10')     : 0.858 ms (Index Scan — products_code_gender_key + idx_order_items_product_order)
--   4. Koku notası filtresi ('Vanilya')            : 0.559 ms (ürün: 61/204 eşleşme) / 0.258 ms (müşteri)
--   5. Tarih aralığı sipariş araması (30 gün)      : 0.688 ms (Index Scan — idx_orders_status_ordered_at_desc)
--   6. (Bonus) Eksik ürün bekleyen siparişler      : 1.464 ms (Bitmap Index Scan — idx_order_items_missing)
--
-- Not: Uygulama (NestJS/Prisma) tarafında bu sorguların tamamı $1, $2 parametreli
--      (prepared statement) olarak çalıştırılır; burada EXPLAIN ANALYZE doğrulaması
--      için sentetik sabit değerler kullanılmıştır.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- SENARYO 1: Telefon Numarası Son 4 Haneden Müşteri Bulma
-- Kullanılan İndeks: idx_customers_phone_last4 (Partial B-Tree on right(phone, 4))
-- Ölçülen Süre     : Execution Time 0.339 ms (< 10 ms HEDEFİ SAĞLANDI)
-- -----------------------------------------------------------------------------
EXPLAIN (ANALYZE, BUFFERS)
SELECT
  c.id,
  c.full_name,
  public.mask_phone(c.phone) AS masked_phone,
  c.last_order_at,
  c.total_orders_count
FROM customers c
WHERE c.deleted_at IS NULL
  AND right(c.phone, 4) = '5432'
ORDER BY c.last_order_at DESC NULLS LAST
LIMIT 20;

/*
--- CANLI POSTGRESQL 17 ÇIKTISI ---
Limit  (cost=8.54..10.12 rows=6 width=79) (actual time=0.238..0.239 rows=1 loops=1)
  Buffers: shared hit=6
  ->  Result  (cost=8.54..10.12 rows=6 width=79) (actual time=0.237..0.238 rows=1 loops=1)
        Buffers: shared hit=6
        ->  Sort  (cost=8.54..8.56 rows=6 width=60) (actual time=0.148..0.148 rows=1 loops=1)
              Sort Key: last_order_at DESC NULLS LAST
              Sort Method: quicksort  Memory: 25kB
              Buffers: shared hit=6
              ->  Index Scan using idx_customers_phone_last4 on customers c  (cost=0.28..8.46 rows=6 width=60) (actual time=0.086..0.087 rows=1 loops=1)
                    Index Cond: ("right"((phone)::text, 4) = '5432'::text)
                    Buffers: shared hit=3
Planning:
  Buffers: shared hit=308
Planning Time: 1.935 ms
Execution Time: 0.339 ms
*/


-- -----------------------------------------------------------------------------
-- SENARYO 2: Türkçe Karakter Duyarsız Müşteri Adı Araması ('oguz' -> 'Oğuz')
-- Kullanılan İndeks: idx_customers_full_name_trgm (GIN pg_trgm + IMMUTABLE unaccent)
-- Ölçülen Süre     : Execution Time 1.345 ms (< 10 ms HEDEFİ SAĞLANDI)
-- -----------------------------------------------------------------------------
EXPLAIN (ANALYZE, BUFFERS)
SELECT
  c.id,
  c.full_name,
  public.mask_phone(c.phone) AS masked_phone,
  c.last_order_at
FROM customers c
WHERE c.deleted_at IS NULL
  AND public.normalize_tr_search(c.full_name) LIKE '%' || public.normalize_tr_search('oguz') || '%'
ORDER BY c.last_order_at DESC NULLS LAST
LIMIT 20;

/*
--- CANLI POSTGRESQL 17 ÇIKTISI ---
Limit  (cost=47.36..49.99 rows=10 width=75) (actual time=1.131..1.173 rows=20 loops=1)
  Buffers: shared hit=43
  ->  Result  (cost=47.36..49.99 rows=10 width=75) (actual time=1.130..1.170 rows=20 loops=1)
        Buffers: shared hit=43
        ->  Sort  (cost=47.36..47.39 rows=10 width=56) (actual time=1.064..1.066 rows=20 loops=1)
              Sort Key: last_order_at DESC NULLS LAST
              Sort Method: top-N heapsort  Memory: 29kB
              Buffers: shared hit=43
              ->  Bitmap Heap Scan on customers c  (cost=21.54..47.20 rows=10 width=56) (actual time=0.821..1.017 rows=50 loops=1)
                    Recheck Cond: ((normalize_tr_search((full_name)::text) ~~ '%oguz%'::text) AND (deleted_at IS NULL))
                    Heap Blocks: exact=38
                    Buffers: shared hit=43
                    ->  Bitmap Index Scan on idx_customers_full_name_trgm  (cost=0.00..21.54 rows=10 width=0) (actual time=0.381..0.381 rows=50 loops=1)
                          Index Cond: (normalize_tr_search((full_name)::text) ~~ '%oguz%'::text)
                          Buffers: shared hit=5
Planning:
  Buffers: shared hit=23
Planning Time: 2.518 ms
Execution Time: 1.345 ms
*/


-- -----------------------------------------------------------------------------
-- SENARYO 3: Belirli D&P Parfüm Kodunu ('A10' - MEN_UNISEX) Satın Almış Müşteriler
-- Kullanılan İndeks: products_code_gender_key + idx_order_items_product_order + orders_pkey + customers_pkey
-- Ölçülen Süre     : Execution Time 0.858 ms (< 10 ms HEDEFİ SAĞLANDI)
-- -----------------------------------------------------------------------------
EXPLAIN (ANALYZE, BUFFERS)
SELECT
  c.id AS customer_id,
  c.full_name,
  public.mask_phone(c.phone) AS masked_phone,
  COUNT(DISTINCT o.id) AS purchase_count,
  MAX(o.ordered_at) AS last_purchased_at
FROM products p
JOIN order_items oi ON oi.product_id = p.id
JOIN orders o ON o.id = oi.order_id
JOIN customers c ON c.id = o.customer_id
WHERE p.code = 'A10'
  AND p.gender = 'MEN_UNISEX'
  AND o.status IN ('COMPLETED', 'MISSING_ITEM')
  AND c.deleted_at IS NULL
  AND oi.is_gift = false
GROUP BY c.id, c.full_name, c.phone
ORDER BY last_purchased_at DESC
LIMIT 20;

/*
--- CANLI POSTGRESQL 17 ÇIKTISI ---
Limit  (cost=90.88..96.13 rows=20 width=96) (actual time=0.554..0.600 rows=20 loops=1)
  Buffers: shared hit=168
  ->  Result  (cost=90.88..97.18 rows=24 width=96) (actual time=0.553..0.597 rows=20 loops=1)
        Buffers: shared hit=168
        ->  Sort  (cost=90.88..90.94 rows=24 width=64) (actual time=0.461..0.464 rows=20 loops=1)
              Sort Key: (max(o.ordered_at)) DESC
              Sort Method: quicksort  Memory: 28kB
              Buffers: shared hit=168
              ->  GroupAggregate  (cost=89.85..90.33 rows=24 width=64) (actual time=0.419..0.433 rows=24 loops=1)
                    Group Key: c.id
                    Buffers: shared hit=168
                    ->  Sort  (cost=89.85..89.91 rows=24 width=72) (actual time=0.408..0.411 rows=24 loops=1)
                          Sort Key: c.id, o.id
                          Sort Method: quicksort  Memory: 27kB
                          Buffers: shared hit=168
                          ->  Nested Loop  (cost=5.19..89.30 rows=24 width=72) (actual time=0.125..0.283 rows=24 loops=1)
                                Buffers: shared hit=165
                                ->  Nested Loop  (cost=4.91..80.98 rows=24 width=40) (actual time=0.113..0.230 rows=24 loops=1)
                                      Buffers: shared hit=93
                                      ->  Nested Loop  (cost=4.63..71.96 rows=24 width=16) (actual time=0.095..0.132 rows=24 loops=1)
                                            Buffers: shared hit=21
                                            ->  Index Scan using products_code_gender_key on products p  (cost=0.14..8.16 rows=1 width=16) (actual time=0.015..0.016 rows=1 loops=1)
                                                  Index Cond: (((code)::text = 'A10'::text) AND (gender = 'MEN_UNISEX'::product_gender))
                                                  Buffers: shared hit=2
                                            ->  Bitmap Heap Scan on order_items oi  (cost=4.48..63.55 rows=24 width=32) (actual time=0.078..0.111 rows=24 loops=1)
                                                  Recheck Cond: (product_id = p.id)
                                                  Filter: (NOT is_gift)
                                                  Rows Removed by Filter: 3
                                                  Heap Blocks: exact=17
                                                  Buffers: shared hit=19
                                                  ->  Bitmap Index Scan on idx_order_items_product_order  (cost=0.00..4.48 rows=26 width=0) (actual time=0.063..0.063 rows=27 loops=1)
                                                        Index Cond: (product_id = p.id)
                                                        Buffers: shared hit=2
                                      ->  Index Scan using orders_pkey on orders o  (cost=0.28..0.38 rows=1 width=40) (actual time=0.004..0.004 rows=1 loops=24)
                                            Index Cond: (id = oi.order_id)
                                            Filter: (status = ANY ('{COMPLETED,MISSING_ITEM}'::order_status[]))
                                            Buffers: shared hit=72
                                ->  Index Scan using customers_pkey on customers c  (cost=0.28..0.35 rows=1 width=48) (actual time=0.002..0.002 rows=1 loops=24)
                                      Index Cond: (id = o.customer_id)
                                      Filter: (deleted_at IS NULL)
                                      Buffers: shared hit=72
Planning:
  Buffers: shared hit=424
Planning Time: 4.308 ms
Execution Time: 0.858 ms
*/


-- -----------------------------------------------------------------------------
-- SENARYO 4A: Koku Notası Filtresi — Gerçek D&P Kataloğunda 'Vanilya' Notalı Ürünler (61/204)
-- İndeks Altyapısı: idx_products_all_notes_gin (GIN; 204 satırın ~%30'u eşleştiği için
--                   planlayıcı 10 blokluk tarama ile 0.559 ms'de sonuç döner; daha seçici
--                   notalarda ve büyüyen katalogda otomatik GIN Bitmap Index Scan kullanır)
-- Ölçülen Süre    : Execution Time 0.559 ms (< 10 ms HEDEFİ SAĞLANDI)
-- -----------------------------------------------------------------------------
EXPLAIN (ANALYZE, BUFFERS)
SELECT
  p.id,
  p.code,
  p.gender,
  p.series_type,
  p.fragrance_family
FROM products p
WHERE p.all_notes_normalized @> ARRAY[public.normalize_tr_search('Vanilya')]
ORDER BY p.code ASC;

/*
--- CANLI POSTGRESQL 17 ÇIKTISI ---
Sort  (cost=14.36..14.51 rows=61 width=35) (actual time=0.532..0.535 rows=61 loops=1)
  Sort Key: code
  Sort Method: quicksort  Memory: 28kB
  Buffers: shared hit=13
  ->  Seq Scan on products p  (cost=0.00..12.55 rows=61 width=35) (actual time=0.391..0.475 rows=61 loops=1)
        Filter: (all_notes_normalized @> '{vanilya}'::text[])
        Rows Removed by Filter: 143
        Buffers: shared hit=10
Planning:
  Buffers: shared hit=73
Planning Time: 0.875 ms
Execution Time: 0.559 ms
*/


-- -----------------------------------------------------------------------------
-- SENARYO 4B: Koku Notası Filtresi — 'Vanilya' Notasını Seven Müşteriler
-- Kullanılan İndeks: idx_customers_last_order_activity (B-Tree) / idx_customers_preferred_notes_gin (GIN)
-- Ölçülen Süre     : Execution Time 0.258 ms (< 10 ms HEDEFİ SAĞLANDI)
-- -----------------------------------------------------------------------------
EXPLAIN (ANALYZE, BUFFERS)
SELECT
  c.id,
  c.full_name,
  public.mask_phone(c.phone) AS masked_phone,
  c.preferred_notes,
  c.last_order_at
FROM customers c
WHERE c.deleted_at IS NULL
  AND c.preferred_notes @> ARRAY[public.normalize_tr_search('Vanilya')]
ORDER BY c.last_order_at DESC NULLS LAST
LIMIT 20;

/*
--- CANLI POSTGRESQL 17 ÇIKTISI ---
Limit  (cost=0.28..21.69 rows=20 width=119) (actual time=0.153..0.239 rows=20 loops=1)
  Buffers: shared hit=87
  ->  Index Scan using idx_customers_last_order_activity on customers c  (cost=0.28..257.18 rows=240 width=119) (actual time=0.153..0.237 rows=20 loops=1)
        Filter: (preferred_notes @> '{vanilya}'::text[])
        Rows Removed by Filter: 65
        Buffers: shared hit=87
Planning:
  Buffers: shared hit=6
Planning Time: 0.193 ms
Execution Time: 0.258 ms
*/


-- -----------------------------------------------------------------------------
-- SENARYO 5: Tarih Aralığına Göre Tamamlanan Siparişleri Listeleme (30 Günlük Aralık)
-- Kullanılan İndeks: idx_orders_status_ordered_at_desc (Composite B-Tree) + customers_pkey
-- Ölçülen Süre     : Execution Time 0.688 ms (< 10 ms HEDEFİ SAĞLANDI)
-- -----------------------------------------------------------------------------
EXPLAIN (ANALYZE, BUFFERS)
SELECT
  o.id,
  o.order_number,
  o.ordered_at,
  o.channel,
  o.status,
  o.total_amount,
  c.full_name AS customer_name,
  public.mask_phone(c.phone) AS masked_phone
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'COMPLETED'
  AND o.ordered_at >= TIMESTAMPTZ '2026-11-15 00:00:00+00'
  AND o.ordered_at <= TIMESTAMPTZ '2026-12-15 23:59:59+00'
ORDER BY o.ordered_at DESC
LIMIT 20;

/*
--- CANLI POSTGRESQL 17 ÇIKTISI ---
Limit  (cost=0.57..28.48 rows=20 width=103) (actual time=0.206..0.308 rows=20 loops=1)
  Buffers: shared hit=82
  ->  Nested Loop  (cost=0.57..528.08 rows=378 width=103) (actual time=0.206..0.306 rows=20 loops=1)
        Buffers: shared hit=82
        ->  Index Scan using idx_orders_status_ordered_at_desc on orders o  (cost=0.28..158.25 rows=378 width=68) (actual time=0.091..0.107 rows=20 loops=1)
              Index Cond: ((status = 'COMPLETED'::order_status) AND (ordered_at >= '2026-11-15 00:00:00+00'::timestamp with time zone) AND (ordered_at <= '2026-12-15 23:59:59+00'::timestamp with time zone))
              Buffers: shared hit=22
        ->  Memoize  (cost=0.29..0.79 rows=1 width=48) (actual time=0.004..0.004 rows=1 loops=20)
              Cache Key: o.customer_id
              Cache Mode: logical
              Hits: 0  Misses: 20  Evictions: 0  Overflows: 0  Memory Usage: 4kB
              Buffers: shared hit=60
              ->  Index Scan using customers_pkey on customers c  (cost=0.28..0.78 rows=1 width=48) (actual time=0.002..0.002 rows=1 loops=20)
                    Index Cond: (id = o.customer_id)
                    Buffers: shared hit=60
Planning:
  Buffers: shared hit=32
Planning Time: 0.551 ms
Execution Time: 0.688 ms
*/


-- -----------------------------------------------------------------------------
-- SENARYO 6 (BONUS — D&P İş Kuralı): "Eksik Ürün" (MISSING_ITEM) Bekleyen Siparişler
-- Kullanılan İndeks: idx_order_items_missing + idx_orders_status_ordered_at_desc + PK indeksleri
-- Ölçülen Süre     : Execution Time 1.464 ms (< 10 ms HEDEFİ SAĞLANDI)
-- -----------------------------------------------------------------------------
EXPLAIN (ANALYZE, BUFFERS)
SELECT
  o.id AS order_id,
  o.order_number,
  o.ordered_at,
  c.full_name,
  public.mask_phone(c.phone) AS masked_phone,
  p.code AS product_code,
  pv.volume_ml,
  oi.quantity
FROM orders o
JOIN customers c ON c.id = o.customer_id AND c.deleted_at IS NULL
JOIN order_items oi ON oi.order_id = o.id AND oi.fulfillment_status = 'MISSING'
JOIN products p ON p.id = oi.product_id
JOIN product_variants pv ON pv.id = oi.product_variant_id
WHERE o.status = 'MISSING_ITEM'
ORDER BY o.ordered_at DESC
LIMIT 20;

/*
--- CANLI POSTGRESQL 17 ÇIKTISI ---
Limit  (cost=181.96..182.23 rows=1 width=101) (actual time=0.933..0.982 rows=20 loops=1)
  Buffers: shared hit=607
  ->  Result  (cost=181.96..182.23 rows=1 width=101) (actual time=0.932..0.979 rows=20 loops=1)
        Buffers: shared hit=607
        ->  Sort  (cost=181.96..181.97 rows=1 width=82) (actual time=0.743..0.750 rows=20 loops=1)
              Sort Key: o.ordered_at DESC
              Sort Method: top-N heapsort  Memory: 29kB
              Buffers: shared hit=607
              ->  Nested Loop  (cost=85.80..181.95 rows=1 width=82) (actual time=0.331..0.718 rows=60 loops=1)
                    Buffers: shared hit=607
                    ->  Nested Loop  (cost=85.52..180.86 rows=1 width=94) (actual time=0.321..0.634 rows=60 loops=1)
                          Buffers: shared hit=425
                          ->  Nested Loop  (cost=85.38..179.89 rows=1 width=107) (actual time=0.312..0.562 rows=60 loops=1)
                                Buffers: shared hit=303
                                ->  Hash Join  (cost=85.10..176.86 rows=1 width=91) (actual time=0.295..0.422 rows=60 loops=1)
                                      Hash Cond: (oi.order_id = o.id)
                                      Buffers: shared hit=123
                                      ->  Bitmap Heap Scan on order_items oi  (cost=8.46..100.05 rows=60 width=52) (actual time=0.077..0.181 rows=60 loops=1)
                                            Recheck Cond: (fulfillment_status = 'MISSING'::item_fulfillment_status)
                                            Heap Blocks: exact=60
                                            Buffers: shared hit=61
                                            ->  Bitmap Index Scan on idx_order_items_missing  (cost=0.00..8.44 rows=60 width=0) (actual time=0.059..0.059 rows=60 loops=1)
                                                  Buffers: shared hit=1
                                      ->  Hash  (cost=75.90..75.90 rows=60 width=55) (actual time=0.144..0.147 rows=60 loops=1)
                                            Buckets: 1024  Batches: 1  Memory Usage: 14kB
                                            Buffers: shared hit=62
                                            ->  Bitmap Heap Scan on orders o  (cost=4.75..75.90 rows=60 width=55) (actual time=0.058..0.123 rows=60 loops=1)
                                                  Recheck Cond: (status = 'MISSING_ITEM'::order_status)
                                                  Heap Blocks: exact=60
                                                  Buffers: shared hit=62
                                                  ->  Bitmap Index Scan on idx_orders_status_ordered_at_desc  (cost=0.00..4.73 rows=60 width=0) (actual time=0.048..0.048 rows=60 loops=1)
                                                        Index Cond: (status = 'MISSING_ITEM'::order_status)
                                                        Buffers: shared hit=2
                                ->  Index Scan using customers_pkey on customers c  (cost=0.28..3.03 rows=1 width=48) (actual time=0.002..0.002 rows=1 loops=60)
                                      Index Cond: (id = o.customer_id)
                                      Filter: (deleted_at IS NULL)
                                      Buffers: shared hit=180
                          ->  Index Scan using products_pkey on products p  (cost=0.14..0.96 rows=1 width=19) (actual time=0.001..0.001 rows=1 loops=60)
                                Index Cond: (id = oi.product_id)
                                Buffers: shared hit=121
                    ->  Index Scan using uq_product_variants_id_product on product_variants pv  (cost=0.27..1.09 rows=1 width=20) (actual time=0.001..0.001 rows=1 loops=60)
                          Index Cond: (id = oi.product_variant_id)
                          Buffers: shared hit=181
Planning:
  Buffers: shared hit=164
Planning Time: 2.247 ms
Execution Time: 1.464 ms
*/
