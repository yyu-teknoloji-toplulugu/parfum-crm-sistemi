# D&P Perfumum CRM — PostgreSQL 17 Veritabanı Şeması ve İndeksleme Tasarımı

> **Durum:** İncelemeye Hazır (`v1.0` — Ürün Sahibi Diyar Türlü'nün `#8` kapsamındaki iş kurallarına göre tamamlandı)
> **Sorumlu:** Serhat Pulat (`@srhatplt0`) — Veritabanı Mimarı
> **İlgili Görevler:** Closes #3 · Önkoşul: #8 · Beslediği Görevler: #10 (Prisma Şeması & Migration), #11 (Seed & EXPLAIN ANALYZE Benchmark)
> **Onay Sorumluları:** Veysel Avcı (`@avciveysell` — Backend), Barış Someroğlu (`@barissomeroglu10` — Güvenlik / CODEOWNER)

---

## 1. Tasarım Hedefleri ve İş Kuralları Eşleştirmesi (`#8`)

Bu belge, Van şehir merkezindeki **D&P Perfumum** mağazasının günlük kasa, telefon, WhatsApp ve sosyal medya iletişim destekli satış operasyonları için tasarlanan **PostgreSQL 17 + Prisma ORM** veritabanı mimarisini tanımlar.

### 1.1. Temel Mimari İlkeler
- **Milisaniye Altı Arama (`< 10 ms`):** Kısmi telefon (`...5432`), Türkçe karakter duyarsız isim (`Oğuz` / `oguz`), D&P parfüm kodu (`A2`, `A10`, `C20`), koku notası (`vanilya`, `oud`, `sedir`) ve eksik ürün / tamamlandı durum sorgularının indeks destekli çalışması.
- **Veri Bütünlüğü (ACID):** Sipariş, sipariş kalemleri, anlık stok düşümü/iadesi ve müşteri özet sayaçlarının tek transaction içinde atomik güncellenmesi; satış anındaki birim fiyatın (`unit_price_snapshot`) dondurulması.
- **KVKK ve Güvenlik ([.antigravityrules](../.antigravityrules)):** Veri minimizasyonu, telefon maskeleme, RBAC (`OWNER` / `STAFF`) erişim sınırları, `audit_logs` içinde açık metin PII/telefon tutmama ve KVKK Madde 7 uyumlu anonimleştirme.
- **İsimlendirme Standardı:** Tüm PostgreSQL tablo, sütun, enum, fonksiyon ve indeks isimleri **`snake_case`** formatındadır (Prisma tarafında `@map` / `@@map` ile TypeScript `camelCase` eşlemesi yapılacaktır).

### 1.2. Ürün Sahibi Diyar Türlü (`#8`) İş Kuralları Eşleştirmesi

| # | D&P Perfumum Gerçek İş Kuralı (Diyar Türlü) | Veritabanı Karşılığı |
| --- | --- | --- |
| 1 | Parfüm kodları harf+sayı (`A2`, `A10`, `C20`) ve Unisex/Niche serilerde `U-` önekli (`U-C4`, `U-TY11`, `U-M5`) formattadır | `products.code` (`CHECK (code ~ '^(U-)?[A-Z]{1,2}[0-9]+$')`, büyük harf normalize) |
| 2 | Kadın ayrı; Erkek ve Unisex birleşik kategoridir | `product_gender` ENUM: `('WOMEN', 'MEN_UNISEX')` |
| 3 | Marka muadil adı tutulmaz; sadece D&P kodu yazılır | `inspired_by` sütunu bilinçli olarak şemaya alınmadı; ana tanımlayıcı `products.code` |
| 4 | Koku içeriklerinin sabit listesi mevcuttur | `products.fragrance_family`, `top_notes`, `middle_notes`, `base_notes` + `all_notes_normalized` (`GIN` indeks; başlangıç verisi `#9` ile yüklenecek) |
| 5 | Standart hacimler `50cc` ve `100cc`; Özel serilerde (Niche / Color Niche) `55cc` ve `100cc` seçenekleri bulunur | `product_variants.volume_ml` (`CHECK (volume_ml IN (50, 55, 100))`, `1 cc = 1 ml`) |
| 6–7 | Özel seriler kutulu ve özel paketlidir; fiyatları standart seriden farklıdır | `products.series_type` (`STANDARD` / `SPECIAL_SERIES`) + `product_variants.packaging_type` (`STANDARD` / `SPECIAL_BOXED`) + varyant bazlı `unit_price` |
| 8 | Sistemde anlık stok takibi yapılacaktır | `product_variants.stock_quantity` + `min_stock_threshold` + sipariş transaction'ında atomik stok düşümü/iadesi |
| 9 | Müşteriler Instagram ve TikTok üzerinden de iletişime geçmektedir | `customers.contact_channel` ve `orders.channel` içinde `IN_STORE`, `PHONE`, `WHATSAPP`, `INSTAGRAM`, `TIKTOK` desteği |
| 10 | Ödeme tipi, indirim tutarı ve hediye alınan kişi/notu tutulacaktır | `orders.payment_method`, `discount_amount` + `order_items.is_gift`, `gift_recipient` |
| 11 | Müşteri kartında en son alışveriş yaptığı tarih görünmelidir | `customers.last_order_at` (indeksli ve atomik güncellenen alan) |
| 12 | "Eksik ürün" ve "Tamamlandı" şeklinde aramalar yapılacaktır | `orders.status` (`MISSING_ITEM`, `COMPLETED`, `CANCELLED`, `REFUNDED`) + `order_items.fulfillment_status` (`MISSING`, `DELIVERED`) + düşük/tükenen stok indeksi |

---

## 2. Varlık İlişki Diyagramı (ER Diagram)

```mermaid
erDiagram
    users ||--o{ customers : "creates"
    users ||--o{ orders : "processes"
    users ||--o{ audit_logs : "performs"
    customers ||--o{ orders : "places"
    products ||--o{ product_variants : "has_variants"
    orders ||--|{ order_items : "contains"
    products ||--o{ order_items : "referenced_by"
    product_variants ||--o{ order_items : "sold_as"

    users {
        uuid id PK
        varchar full_name
        varchar email UK
        text password_hash
        user_role role
        text refresh_token_hash
        boolean is_active
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
    }

    customers {
        uuid id PK
        varchar full_name
        varchar phone UK
        contact_channel contact_channel
        text_array preferred_families
        text_array preferred_notes
        text loyalty_note
        timestamptz kvkk_consent_at
        timestamptz last_order_at
        integer total_orders_count
        uuid created_by_user_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    products {
        uuid id PK
        varchar code
        product_gender gender
        product_series_type series_type
        varchar fragrance_family
        text_array top_notes
        text_array middle_notes
        text_array base_notes
        text_array all_notes_normalized
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    product_variants {
        uuid id PK
        uuid product_id FK
        varchar sku UK
        integer volume_ml
        packaging_type packaging_type
        numeric unit_price
        integer stock_quantity
        integer min_stock_threshold
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    orders {
        uuid id PK
        varchar order_number UK
        uuid customer_id FK
        uuid created_by_user_id FK
        contact_channel channel
        order_status status
        payment_method payment_method
        numeric subtotal_amount
        numeric discount_amount
        numeric total_amount
        text order_note
        timestamptz ordered_at
        timestamptz created_at
        timestamptz updated_at
    }

    order_items {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        uuid product_variant_id FK
        integer quantity
        numeric unit_price_snapshot
        numeric line_total
        item_fulfillment_status fulfillment_status
        timestamptz fulfilled_at
        boolean is_gift
        varchar gift_recipient
        timestamptz created_at
    }

    audit_logs {
        bigint id PK
        uuid actor_user_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        jsonb metadata
        inet ip_address
        timestamptz created_at
    }
```

---

## 3. PostgreSQL 17 Eklentileri, Yardımcı Fonksiyonlar ve Enum Tipleri

### 3.1. Zorunlu Eklentiler

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid() desteği
CREATE EXTENSION IF NOT EXISTS pg_trgm;    -- GIN trigram kısmi arama (ILIKE '%...%')
CREATE EXTENSION IF NOT EXISTS unaccent;   -- Türkçe karakter duyarsız arama
```

### 3.2. Türkçe Karakter Duyarsız Arama Yardımcı Fonksiyonları (`IMMUTABLE`)

PostgreSQL'de `unaccent()` varsayılan olarak `STABLE` tanımlı olduğu için doğrudan expression index içinde kullanılamaz. Türkçe `İ` / `ı` dönüşümlerinin locale bağımsız ve deterministik çalışması için `IMMUTABLE` sarmalayıcı fonksiyonlar tanımlanır:

```sql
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
```

### 3.3. Enum Tanımları

```sql
CREATE TYPE user_role AS ENUM ('OWNER', 'STAFF');
CREATE TYPE product_gender AS ENUM ('WOMEN', 'MEN_UNISEX');
CREATE TYPE product_series_type AS ENUM ('STANDARD', 'SPECIAL_SERIES');
CREATE TYPE packaging_type AS ENUM ('STANDARD', 'SPECIAL_BOXED');
CREATE TYPE contact_channel AS ENUM ('IN_STORE', 'PHONE', 'WHATSAPP', 'INSTAGRAM', 'TIKTOK');
CREATE TYPE order_status AS ENUM ('COMPLETED', 'MISSING_ITEM', 'CANCELLED', 'REFUNDED');
CREATE TYPE item_fulfillment_status AS ENUM ('DELIVERED', 'MISSING');
CREATE TYPE payment_method AS ENUM ('CASH', 'CARD', 'TRANSFER', 'MIXED');
```

---

## 4. Tablo ve Sütun Tanımları (`snake_case`)

### 4.1. `users` — Personel ve Yönetici Hesapları

Dükkan sahibi (`OWNER`) ve kasa/satış personelinin (`STAFF`) kimlik doğrulama ve yetkilendirme bilgilerini tutar.

| Sütun | Tip | Kısıtlama | Açıklama |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Benzersiz kullanıcı kimliği |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | Personel ad-soyad |
| `email` | `VARCHAR(255)` | `NOT NULL UNIQUE` | Giriş e-posta adresi (küçük harf normalize) |
| `password_hash` | `TEXT` | `NOT NULL` | Argon2id parola özeti (asla düz metin saklanmaz) |
| `role` | `user_role` | `NOT NULL DEFAULT 'STAFF'` | RBAC rolü (`OWNER` / `STAFF`) |
| `refresh_token_hash` | `TEXT` | `NULL` | Aktif HttpOnly refresh token özeti (çıkışta sıfırlanır) |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` | Pasife alınan personelin erişimini anında keser |
| `last_login_at` | `TIMESTAMPTZ` | `NULL` | Son başarılı giriş zamanı |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Kayıt zamanı |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Güncelleme zamanı |

---

### 4.2. `customers` — Müşteri Kartları (CRM)

Gerçek müşterilerin yalnızca iş süreci için zorunlu asgari bilgilerini (KVKK veri minimizasyonu) tutar. T.C. kimlik numarası, açık ev adresi veya özel nitelikli kişisel veriler kesinlikle tutulmaz.

| Sütun | Tip | Kısıtlama | Açıklama |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Benzersiz müşteri kimliği |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | Müşteri ad-soyad |
| `phone` | `VARCHAR(20)` | `NOT NULL`, Partial `UNIQUE (WHERE deleted_at IS NULL)` | Normalize edilmiş rakam formatı (`905XXXXXXXXX`), boşluk/tire içermez |
| `contact_channel` | `contact_channel` | `NOT NULL DEFAULT 'IN_STORE'` | Müşterinin birincil iletişim kanalı (`IN_STORE`, `PHONE`, `WHATSAPP`, `INSTAGRAM`, `TIKTOK`) |
| `preferred_families` | `TEXT[]` | `NOT NULL DEFAULT '{}'` | Müşterinin sevdiği koku aileleri (normalize küçük harf, ör. `{'odunsu', 'baharatli'}`) |
| `preferred_notes` | `TEXT[]` | `NOT NULL DEFAULT '{}'` | Müşterinin sevdiği koku notaları (normalize küçük harf, ör. `{'vanilya', 'oud'}`) |
| `loyalty_note` | `TEXT` | `NULL` | Sadakat / beğeni / servis notu (KVKK: özel nitelikli hassas veri yazılmaz) |
| `kvkk_consent_at` | `TIMESTAMPTZ` | `NULL` | KVKK aydınlatma / iletişim onayı tarihi |
| `last_order_at` | `TIMESTAMPTZ` | `NULL` | Müşterinin en son alışveriş yaptığı tarih (müşteri kartı & pasif müşteri sorgusu için) |
| `total_orders_count` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (total_orders_count >= 0)` | Tamamlanan/aktif toplam sipariş sayısı (alışveriş sıklığı filtresi için) |
| `created_by_user_id` | `UUID` | `NOT NULL REFERENCES users(id) ON DELETE RESTRICT` | Kaydı oluşturan personel |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Kayıt zamanı |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Güncelleme zamanı |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete / KVKK anonimleştirme zamanı |

> **Tasarım Notu (`last_order_at` & `total_orders_count`):** Sipariş oluşturma/iptal transaction'ı içinde atomik güncellenir. Hem müşteri kartında **en son aldığı tarihi** anında gösterir hem de "son 3 aydır gelmeyen müşteriler" sorgusunun `< 3 ms` hızında çalışmasını sağlar.

---

### 4.3. `products` — D&P Parfüm ve Koku Kataloğu

Diyar Türlü'nün iş kuralları gereği **marka muadil adı tutulmaz**; ürünler yalnızca D&P harf+rakam kodu (`A2`, `A10`, `C20` vb.), cinsiyet kategorisi (`WOMEN` ayrı, `MEN_UNISEX` birleşik), seri tipi ve koku içerikleriyle yönetilir.

| Sütun | Tip | Kısıtlama | Açıklama |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Benzersiz ürün kimliği |
| `code` | `VARCHAR(16)` | `NOT NULL CHECK (code ~ '^(U-)?[A-Z]{1,2}[0-9]+$')` | D&P ürün kodu (`A1`, `A10`, `C20`, Unisex/Niche: `U-C4`, `U-TY11`, büyük harf normalize) |
| `gender` | `product_gender` | `NOT NULL` | `WOMEN` (Kadın) veya `MEN_UNISEX` (Erkek & Unisex birleşik) |
| `series_type` | `product_series_type` | `NOT NULL DEFAULT 'STANDARD'` | `STANDARD` (normal seri) veya `SPECIAL_SERIES` (özel kutulu/paketli seri) |
| `fragrance_family` | `VARCHAR(64)` | `NOT NULL` | Ana koku ailesi (Odunsu, Çiçeksi, Oryantal, Ferah, Baharatlı vb.) |
| `top_notes` | `TEXT[]` | `NOT NULL DEFAULT '{}'` | Üst notalar (ör. `{'Bergamot', 'Limon'}`) |
| `middle_notes` | `TEXT[]` | `NOT NULL DEFAULT '{}'` | Orta / kalp notalar (ör. `{'Lavanta', 'Yasemin'}`) |
| `base_notes` | `TEXT[]` | `NOT NULL DEFAULT '{}'` | Baz / dip notalar (ör. `{'Vanilya', 'Sedir', 'Oud'}`) |
| `all_notes_normalized` | `TEXT[]` | `GENERATED ALWAYS AS (public.normalize_tr_text_array(top_notes, middle_notes, base_notes)) STORED` | Tüm notaların Türkçe-normalize birleşimi (tek `GIN` indeksiyle anlık nota araması) |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` | Satışta olma durumu (geçmiş siparişlerin bozulmaması için fiziksel silme yapılmaz) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Kayıt zamanı |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Güncelleme zamanı |

- **Bileşik Tekillik Kısıtı:** `UNIQUE (code, gender)` *(Aynı harf+sayı kodunun hem `WOMEN` hem `MEN_UNISEX` listesinde bulunabilme ihtimalini güvenle destekler.)*

---

### 4.4. `product_variants` — Hacim (`50cc` / `100cc`), Ambalaj, Fiyat ve Anlık Stok

Her D&P parfümünün **50cc** ve **100cc** hacim seçeneklerini, standart/özel kutulu paketleme tipini, farklılaşan birim fiyatını ve anlık stok adedini tutar.

| Sütun | Tip | Kısıtlama | Açıklama |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Benzersiz varyant kimliği |
| `product_id` | `UUID` | `NOT NULL REFERENCES products(id) ON DELETE RESTRICT` | Bağlı olduğu parfüm |
| `sku` | `VARCHAR(64)` | `NOT NULL UNIQUE` | Stok kodu (ör. `W-A2-50CC-STD`, `MU-C20-100CC-SPC`) |
| `volume_ml` | `INTEGER` | `NOT NULL CHECK (volume_ml IN (50, 55, 100))` | Hacim (`50` = 50cc, `55` = 55cc Niche/Color, `100` = 100cc) |
| `packaging_type` | `packaging_type` | `NOT NULL DEFAULT 'STANDARD'` | `STANDARD` veya `SPECIAL_BOXED` (özel seri kutulu/özel paketli) |
| `unit_price` | `NUMERIC(10, 2)` | `NOT NULL CHECK (unit_price >= 0)` | Güncel birim satış fiyatı (özel serilerde normallerden farklı fiyatlanır) |
| `stock_quantity` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0)` | Anlık stok adedi (satışta atomik düşer, iptalde/tedarikte artar) |
| `min_stock_threshold` | `INTEGER` | `NOT NULL DEFAULT 3 CHECK (min_stock_threshold >= 0)` | Kritik/eksik stok uyarı eşiği |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` | Varyant satışta mı |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Kayıt zamanı |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Güncelleme zamanı |

- **Bileşik Tekillik Kısıtları:**
  - `UNIQUE (product_id, volume_ml, packaging_type)`
  - `UNIQUE (id, product_id)` *(Bileşik FK hedefi olarak `order_items` satırında `product_id` ile `product_variant_id`'nin her zaman aynı ürüne ait olmasını garanti eder.)*

---

### 4.5. `orders` — Sipariş Başlıkları

Kasada, telefonda, WhatsApp veya sosyal medya iletişimi sonrasında oluşturulan her satışı ve **Eksik Ürün / Tamamlandı** durumunu yönetir.

| Sütun | Tip | Kısıtlama | Açıklama |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Benzersiz sipariş kimliği |
| `order_number` | `VARCHAR(32)` | `NOT NULL UNIQUE` | İnsan okunabilir sipariş kodu (ör. `DP-2026-000142`) |
| `customer_id` | `UUID` | `NOT NULL REFERENCES customers(id) ON DELETE RESTRICT` | Siparişi veren müşteri |
| `created_by_user_id` | `UUID` | `NOT NULL REFERENCES users(id) ON DELETE RESTRICT` | Satışı sisteme giren personel |
| `channel` | `contact_channel` | `NOT NULL DEFAULT 'IN_STORE'` | Satış/iletişim kanalı (`IN_STORE`, `PHONE`, `WHATSAPP`, `INSTAGRAM`, `TIKTOK`) |
| `status` | `order_status` | `NOT NULL DEFAULT 'COMPLETED'` | `COMPLETED` (Tamamlandı), `MISSING_ITEM` (Eksik Ürün Var), `CANCELLED`, `REFUNDED` |
| `payment_method` | `payment_method` | `NOT NULL DEFAULT 'CASH'` | Ödeme yöntemi (`CASH`, `CARD`, `TRANSFER`, `MIXED`) |
| `subtotal_amount` | `NUMERIC(10, 2)` | `NOT NULL CHECK (subtotal_amount >= 0)` | İndirim öncesi toplam tutar |
| `discount_amount` | `NUMERIC(10, 2)` | `NOT NULL DEFAULT 0 CHECK (discount_amount >= 0)` | Uygulanan indirim tutarı |
| `total_amount` | `NUMERIC(10, 2)` | `NOT NULL CHECK (total_amount >= 0)` | Net sipariş tutarı (`subtotal_amount - discount_amount`) |
| `order_note` | `TEXT` | `NULL` | Siparişe özel genel not |
| `ordered_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Gerçek satış tarihi |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Sisteme kayıt zamanı |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Güncelleme zamanı |

- **Tutarlılık Kısıtı:** `CHECK (total_amount = subtotal_amount - discount_amount)`

---

### 4.6. `order_items` — Sipariş Kalemleri

Bir siparişteki her parfüm/varyant satırını, satış anındaki fiyatını, **eksik ürün / teslim edildi** durumunu ve hediye bilgisini saklar.

| Sütun | Tip | Kısıtlama | Açıklama |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Benzersiz sipariş kalemi kimliği |
| `order_id` | `UUID` | `NOT NULL REFERENCES orders(id) ON DELETE CASCADE` | Bağlı sipariş |
| `product_id` | `UUID` | `NOT NULL REFERENCES products(id) ON DELETE RESTRICT` | Doğrudan ürün referansı (kod/nota bazlı müşteri aramalarını hızlandırır) |
| `product_variant_id` | `UUID` | `NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT` | Satılan `50cc` / `100cc` varyantı |
| `quantity` | `INTEGER` | `NOT NULL CHECK (quantity > 0)` | Adet |
| `unit_price_snapshot` | `NUMERIC(10, 2)` | `NOT NULL CHECK (unit_price_snapshot >= 0)` | Satış anındaki dondurulmuş birim fiyat |
| `line_total` | `NUMERIC(10, 2)` | `NOT NULL CHECK (line_total >= 0)` | Satır toplamı (`quantity * unit_price_snapshot`) |
| `fulfillment_status` | `item_fulfillment_status` | `NOT NULL DEFAULT 'DELIVERED'` | `DELIVERED` (teslim edildi / tamamlandı) veya `MISSING` (eksik ürün, tedarik bekleniyor) |
| `fulfilled_at` | `TIMESTAMPTZ` | `NULL` | Eksik ürün sonradan teslim edildiğinde doldurulan zaman damgası |
| `is_gift` | `BOOLEAN` | `NOT NULL DEFAULT false` | Hediye amaçlı mı alındı? (Müşterinin kendi koku profilini kirletmemek için) |
| `gift_recipient` | `VARCHAR(120)` | `NULL` | Hediye alınan kişi notu (ör. "Eşi", "Kardeşi") |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Kayıt zamanı |

- **Tutarlılık Kısıtları:**
  - `CHECK (line_total = quantity * unit_price_snapshot)`
  - `FOREIGN KEY (product_variant_id, product_id) REFERENCES product_variants(id, product_id) ON DELETE RESTRICT` *(Varyant ile ürün tutarsızlığını veritabanı seviyesinde engeller.)*

> **Eksik Ürün → Tamamlandı İş Akışı:** Bir siparişte en az bir kalemin `fulfillment_status = 'MISSING'` olması durumunda sipariş başlığı `orders.status = 'MISSING_ITEM'` olarak işaretlenir. Eksik ürün dükkana ulaşıp müşteriye teslim edildiğinde tek transaction içinde kalem `DELIVERED` (`fulfilled_at = NOW()`) yapılır, stok düşülür ve siparişte başka `MISSING` kalem kalmadıysa `orders.status = 'COMPLETED'` olarak güncellenir.

---

### 4.7. `audit_logs` — KVKK ve Güvenlik Denetim Kayıtları

Yetkili işlemlerin (giriş, maskesiz telefon görüntüleme, müşteri anonimleştirme, sipariş oluşturma/iptal, stok/fiyat güncelleme, dışa aktarım) değiştirilemez (append-only) denetim izini tutar.

| Sütun | Tip | Kısıtlama | Açıklama |
| --- | --- | --- | --- |
| `id` | `BIGINT` | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Yüksek hacimli loglar için kompakt sıralı kimlik |
| `actor_user_id` | `UUID` | `NULL REFERENCES users(id) ON DELETE SET NULL` | İşlemi yapan personel |
| `action` | `VARCHAR(64)` | `NOT NULL` | Olay kodu (`AUTH_LOGIN`, `CUSTOMER_UNMASK_PHONE`, `CUSTOMER_ANONYMIZE`, `ORDER_CREATE`, `ORDER_COMPLETE_MISSING`, `STOCK_UPDATE` vb.) |
| `entity_type` | `VARCHAR(50)` | `NOT NULL` | Etkilenen kaynak tipi (`customer`, `order`, `product`, `product_variant`, `user`) |
| `entity_id` | `UUID` | `NULL` | Etkilenen kaydın UUID'si |
| `metadata` | `JSONB` | `NOT NULL DEFAULT '{}'::jsonb` | **KVKK:** Asla açık metin telefon, ad-soyad veya parola içermez; yalnızca değişen alan listesi/neden kodu tutulur |
| `ip_address` | `INET` | `NULL` | İstek kaynağı IP adresi |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Olay zaman damgası |

---

## 5. PostgreSQL 17 İndeksleme Stratejisi (`< 10 ms` Hedefi)

```sql
-- =====================================================================
-- 1. CUSTOMERS — Kısmi Telefon, Son 4 Hane, Türkçe İsim & Son Alışveriş
-- =====================================================================

-- Aktif müşterilerde tekil telefon numarası
CREATE UNIQUE INDEX uq_customers_phone_active
  ON customers (phone)
  WHERE deleted_at IS NULL;

-- Kısmi telefon araması (LIKE '%5432%', '%532%') — pg_trgm GIN
CREATE INDEX idx_customers_phone_trgm
  ON customers USING GIN (phone gin_trgm_ops)
  WHERE deleted_at IS NULL;

-- Son 4 haneden nokta atışı arama — B-Tree
CREATE INDEX idx_customers_phone_last4
  ON customers (right(phone, 4))
  WHERE deleted_at IS NULL;

-- Türkçe karakter duyarsız kısmi ad-soyad araması (Oğuz / oguz / oğ) — unaccent + pg_trgm GIN
CREATE INDEX idx_customers_full_name_trgm
  ON customers USING GIN (public.normalize_tr_search(full_name) gin_trgm_ops)
  WHERE deleted_at IS NULL;

-- "Son 3 aydır gelmeyen müşteriler", son alışveriş tarihi ve sıklık — Composite B-Tree
CREATE INDEX idx_customers_last_order_activity
  ON customers (last_order_at DESC NULLS LAST, total_orders_count DESC)
  WHERE deleted_at IS NULL;

-- Müşteri koku tercihleri (nota ve koku ailesi) araması — GIN
CREATE INDEX idx_customers_preferred_notes_gin
  ON customers USING GIN (preferred_notes);

CREATE INDEX idx_customers_preferred_families_gin
  ON customers USING GIN (preferred_families);

-- =====================================================================
-- 2. PRODUCTS & VARIANTS — D&P Kodu, Koku Notaları & Eksik Stok
-- =====================================================================

-- D&P parfüm kodu kısmi araması (ör. 'A2', 'A10', 'C20') — pg_trgm GIN
CREATE INDEX idx_products_code_trgm
  ON products USING GIN (code gin_trgm_ops);

-- Kategori (WOMEN / MEN_UNISEX) ve seri tipi (STANDARD / SPECIAL_SERIES) filtresi
CREATE INDEX idx_products_gender_series_active
  ON products (gender, series_type)
  WHERE is_active = true;

-- Koku ailesi filtresi — B-Tree (normalize)
CREATE INDEX idx_products_fragrance_family_norm
  ON products (public.normalize_tr_search(fragrance_family))
  WHERE is_active = true;

-- Tüm notalar (üst/orta/baz birleşik normalize) üzerinde anlık nota araması — GIN
CREATE INDEX idx_products_all_notes_gin
  ON products USING GIN (all_notes_normalized);

-- Ürün varyantlarını ürüne ve hacme (50cc / 100cc) göre hızlı getirme
CREATE INDEX idx_product_variants_product_active
  ON product_variants (product_id, volume_ml)
  WHERE is_active = true;

-- Eksik / kritik seviyedeki stokları anında listeleme — Partial B-Tree
CREATE INDEX idx_product_variants_low_stock
  ON product_variants (stock_quantity ASC, product_id)
  WHERE is_active = true AND stock_quantity <= min_stock_threshold;

-- =====================================================================
-- 3. ORDERS & ORDER_ITEMS — Zaman Çizelgesi, Eksik Ürün/Tamamlandı & Ürün Filtresi
-- =====================================================================

-- Müşteri geçmiş sipariş zaman çizelgesi (timeline) — Composite B-Tree
CREATE INDEX idx_orders_customer_ordered_at_desc
  ON orders (customer_id, ordered_at DESC);

-- "Eksik Ürün" (MISSING_ITEM) ve "Tamamlandı" (COMPLETED) sipariş filtreleri
CREATE INDEX idx_orders_status_ordered_at_desc
  ON orders (status, ordered_at DESC);

CREATE INDEX idx_orders_missing_items
  ON orders (ordered_at DESC)
  WHERE status = 'MISSING_ITEM';

-- İletişim / satış kanalına göre filtreleme
CREATE INDEX idx_orders_channel_ordered_at_desc
  ON orders (channel, ordered_at DESC);

-- Belirli bir parfümü (product_id) satın almış müşterileri anında bulma
CREATE INDEX idx_order_items_product_order
  ON order_items (product_id, order_id);

CREATE INDEX idx_order_items_order_id
  ON order_items (order_id);

CREATE INDEX idx_order_items_variant_id
  ON order_items (product_variant_id);

-- Eksik ürün olarak bekleyen kalemleri ürün bazında anında listeleme — Partial B-Tree
CREATE INDEX idx_order_items_missing
  ON order_items (product_id, product_variant_id)
  WHERE fulfillment_status = 'MISSING';

-- =====================================================================
-- 4. AUDIT_LOGS — Güvenlik ve KVKK Denetim Sorguları
-- =====================================================================

CREATE INDEX idx_audit_logs_entity_created_at
  ON audit_logs (entity_type, entity_id, created_at DESC);

CREATE INDEX idx_audit_logs_actor_created_at
  ON audit_logs (actor_user_id, created_at DESC);
```

---

## 6. Örnek Parametreli SQL Sorguları (SQL Injection Korumalı)

> Tüm sorgular `$1, $2, ...` parametreli (prepared statement) yapıdadır. Ham string birleştirme kesinlikle yasaktır. Listeleme ve arama sorguları ham telefon yerine maskeli telefon (`public.mask_phone`) döndürür.

### 6.1. Kasa Hızlı Arama: Son 4 Haneden veya Kısmi Telefon / Türkçe İsimle Müşteri Bulma

```sql
-- $1: arama metni (ör. '5432' veya 'oguz' veya 'Oğuz')
-- $2: limit (ör. 20)
SELECT
  c.id,
  c.full_name,
  public.mask_phone(c.phone) AS masked_phone,
  c.contact_channel,
  c.preferred_families,
  c.preferred_notes,
  c.last_order_at,
  c.total_orders_count
FROM customers c
WHERE c.deleted_at IS NULL
  AND (
    (length($1) = 4 AND $1 ~ '^[0-9]{4}$' AND right(c.phone, 4) = $1)
    OR ($1 ~ '^[0-9]+$' AND c.phone LIKE '%' || $1 || '%')
    OR public.normalize_tr_search(c.full_name) LIKE '%' || public.normalize_tr_search($1) || '%'
  )
ORDER BY c.last_order_at DESC NULLS LAST
LIMIT $2;
```
- **Kullanılan İndeksler:** `idx_customers_phone_last4`, `idx_customers_phone_trgm`, `idx_customers_full_name_trgm`.

---

### 6.2. Müşteri Geçmiş Sipariş Zaman Çizelgesi (Timeline)

```sql
-- $1: customer_id (UUID), $2: limit, $3: offset
SELECT
  o.id AS order_id,
  o.order_number,
  o.ordered_at,
  o.channel,
  o.status,
  o.payment_method,
  o.discount_amount,
  o.total_amount,
  u.full_name AS staff_name,
  jsonb_agg(
    jsonb_build_object(
      'product_code', p.code,
      'gender', p.gender,
      'series_type', p.series_type,
      'fragrance_family', p.fragrance_family,
      'volume_ml', pv.volume_ml,
      'packaging_type', pv.packaging_type,
      'quantity', oi.quantity,
      'unit_price', oi.unit_price_snapshot,
      'fulfillment_status', oi.fulfillment_status,
      'is_gift', oi.is_gift,
      'gift_recipient', oi.gift_recipient
    )
    ORDER BY oi.created_at ASC
  ) AS items
FROM orders o
JOIN users u ON u.id = o.created_by_user_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id
JOIN product_variants pv ON pv.id = oi.product_variant_id
WHERE o.customer_id = $1
GROUP BY o.id, u.full_name
ORDER BY o.ordered_at DESC
LIMIT $2 OFFSET $3;
```
- **Kullanılan İndeksler:** `idx_orders_customer_ordered_at_desc`, `idx_order_items_order_id`.

---

### 6.3. Belirli Bir D&P Parfüm Kodunu (`A2`, `A10`, `C20`) Daha Önce Satın Almış Müşterileri Listeleme

```sql
-- $1: D&P parfüm kodu (ör. 'A10')
-- $2: cinsiyet filtresi (product_gender, NULL ise hepsi)
-- $3: hediyeleri hariç tut (boolean, ör. true)
SELECT
  c.id AS customer_id,
  c.full_name,
  public.mask_phone(c.phone) AS masked_phone,
  c.last_order_at,
  COUNT(DISTINCT o.id) AS purchase_count,
  SUM(oi.quantity) AS total_bottles,
  MAX(o.ordered_at) AS last_code_purchased_at
FROM products p
JOIN order_items oi ON oi.product_id = p.id
JOIN orders o ON o.id = oi.order_id
JOIN customers c ON c.id = o.customer_id
WHERE p.code = upper($1)
  AND ($2::product_gender IS NULL OR p.gender = $2)
  AND o.status IN ('COMPLETED', 'MISSING_ITEM')
  AND c.deleted_at IS NULL
  AND ($3::boolean = false OR oi.is_gift = false)
GROUP BY c.id, c.full_name, c.phone, c.last_order_at
ORDER BY last_code_purchased_at DESC;
```
- **Kullanılan İndeksler:** `products_code_gender_key`, `idx_order_items_product_order`.

---

### 6.4. Belirli Bir Koku Notasını (ör. `vanilya`) Satın Almış Müşterileri Listeleme

```sql
-- $1: koku notası (ör. 'Vanilya' veya 'vanilya')
WITH target_products AS (
  SELECT id
  FROM products
  WHERE all_notes_normalized @> ARRAY[public.normalize_tr_search($1)]
)
SELECT
  c.id AS customer_id,
  c.full_name,
  public.mask_phone(c.phone) AS masked_phone,
  c.last_order_at,
  MAX(o.ordered_at) AS last_note_purchase_at,
  COUNT(oi.id) AS matching_item_count
FROM target_products tp
JOIN order_items oi ON oi.product_id = tp.id
JOIN orders o ON o.id = oi.order_id AND o.status IN ('COMPLETED', 'MISSING_ITEM')
JOIN customers c ON c.id = o.customer_id AND c.deleted_at IS NULL
WHERE oi.is_gift = false
GROUP BY c.id, c.full_name, c.phone, c.last_order_at
ORDER BY matching_item_count DESC, last_note_purchase_at DESC;
```
- **Kullanılan İndeksler:** `idx_products_all_notes_gin`, `idx_order_items_product_order`.

---

### 6.5. Son 3 Aydır Alışveriş Yapmayan (Pasif / Geri Kazanım) Müşteriler

```sql
-- $1: gün sayısı (ör. 90), $2: minimum geçmiş sipariş sayısı (ör. 1), $3: limit
SELECT
  c.id,
  c.full_name,
  public.mask_phone(c.phone) AS masked_phone,
  c.contact_channel,
  c.last_order_at,
  c.total_orders_count,
  c.preferred_families,
  c.loyalty_note
FROM customers c
WHERE c.deleted_at IS NULL
  AND c.total_orders_count >= $2
  AND c.last_order_at IS NOT NULL
  AND c.last_order_at < NOW() - make_interval(days => $1)
ORDER BY c.last_order_at ASC
LIMIT $3;
```
- **Kullanılan İndeks:** `idx_customers_last_order_activity`.

---

### 6.6. "Eksik Ürün" ve "Tamamlandı" Durumuna Göre Sipariş & Müşteri Arama

```sql
-- $1: sipariş durumu ('MISSING_ITEM' = Eksik Ürün, 'COMPLETED' = Tamamlandı)
-- $2: opsiyonel D&P parfüm kodu (ör. 'C20', NULL ise tümü)
-- $3: limit, $4: offset
SELECT
  o.id AS order_id,
  o.order_number,
  o.status,
  o.ordered_at,
  c.id AS customer_id,
  c.full_name AS customer_name,
  public.mask_phone(c.phone) AS masked_phone,
  p.code AS product_code,
  p.gender,
  pv.volume_ml,
  pv.packaging_type,
  oi.quantity,
  oi.fulfillment_status,
  oi.fulfilled_at
FROM orders o
JOIN customers c ON c.id = o.customer_id AND c.deleted_at IS NULL
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id
JOIN product_variants pv ON pv.id = oi.product_variant_id
WHERE o.status = $1::order_status
  AND ($1::order_status <> 'MISSING_ITEM' OR oi.fulfillment_status = 'MISSING')
  AND ($2::text IS NULL OR p.code = upper($2))
ORDER BY o.ordered_at DESC
LIMIT $3 OFFSET $4;
```
- **Kullanılan İndeksler:** `idx_orders_missing_items`, `idx_orders_status_ordered_at_desc`, `idx_order_items_missing`.

---

### 6.7. Dükkan Rafında Eksik / Kritik Seviyedeki Stokları Listeleme

```sql
-- $1: sadece stoğu tamamen 0 olanlar mı? (boolean, false ise min_stock_threshold altı dahil)
SELECT
  p.code,
  p.gender,
  p.series_type,
  pv.sku,
  pv.volume_ml,
  pv.packaging_type,
  pv.stock_quantity,
  pv.min_stock_threshold,
  pv.unit_price
FROM product_variants pv
JOIN products p ON p.id = pv.product_id
WHERE pv.is_active = true
  AND p.is_active = true
  AND (
    ($1::boolean = true AND pv.stock_quantity = 0)
    OR ($1::boolean = false AND pv.stock_quantity <= pv.min_stock_threshold)
  )
ORDER BY pv.stock_quantity ASC, p.code ASC;
```
- **Kullanılan İndeks:** `idx_product_variants_low_stock`.

---

### 6.8. Tarih Aralığı, Kanal ve Duruma Göre Çoklu Filtreli Sipariş Arama

```sql
-- $1: start_date (TIMESTAMPTZ, NULL olabilir)
-- $2: end_date (TIMESTAMPTZ, NULL olabilir)
-- $3: channel (contact_channel, NULL olabilir)
-- $4: status (order_status, NULL olabilir)
-- $5: limit, $6: offset
SELECT
  o.id,
  o.order_number,
  o.ordered_at,
  o.channel,
  o.status,
  o.payment_method,
  o.total_amount,
  c.full_name AS customer_name,
  public.mask_phone(c.phone) AS masked_phone
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE ($1::timestamptz IS NULL OR o.ordered_at >= $1)
  AND ($2::timestamptz IS NULL OR o.ordered_at <= $2)
  AND ($3::contact_channel IS NULL OR o.channel = $3)
  AND ($4::order_status IS NULL OR o.status = $4)
ORDER BY o.ordered_at DESC
LIMIT $5 OFFSET $6;
```
- **Kullanılan İndeksler:** `idx_orders_status_ordered_at_desc`, `idx_orders_channel_ordered_at_desc`.

---

## 7. KVKK (6698 Sayılı Kanun), Maskeleme ve Erişim Kontrolü Tasarımı

### 7.1. Telefon Maskeleme Fonksiyonu ve Güvenli Görünüm (`VIEW`)

Listeleme ve genel arama ekranlarında gereksiz açık telefon ifşasını önlemek için veritabanı seviyesinde deterministik maskeleme fonksiyonu ve güvenli görünüm tanımlanır:

```sql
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
-- Örnek çıktı (sentetik numara): '905321115432' -> '905 *** *** 5432'

-- Genel listeleme ve raporlama için telefon numarasını maskeli sunan güvenli görünüm
CREATE OR REPLACE VIEW public.v_customers_masked AS
SELECT
  id,
  full_name,
  public.mask_phone(phone) AS masked_phone,
  contact_channel,
  preferred_families,
  preferred_notes,
  loyalty_note,
  kvkk_consent_at,
  last_order_at,
  total_orders_count,
  created_at,
  updated_at
FROM customers
WHERE deleted_at IS NULL;
```

### 7.2. RBAC (`OWNER` vs `STAFF`) Veritabanı Veri Erişim Matrisi

| İşlem / Veri Alanı | `STAFF` (Kasa / Satış Personeli) | `OWNER` (Dükkan Sahibi) | Audit Log Zorunlu mu? |
| --- | --- | --- | --- |
| Müşteri listeleme & arama | Maskeli telefon (`905 *** *** 5432`) | Maskeli (istek üzerine tam) | Hayır |
| Tekil müşteri tam telefon görüntüleme | Yalnızca aktif telefon/WhatsApp/eksik ürün bilgilendirmesi için kontrollü erişim | Tam erişim | **Evet** (`CUSTOMER_UNMASK_PHONE`) |
| Müşteri oluşturma / not güncelleme | İzinli | İzinli | Evet (`CUSTOMER_CREATE` / `UPDATE`) |
| Sipariş oluşturma / eksik ürün tamamlama | İzinli | İzinli | Evet (`ORDER_CREATE` / `ORDER_COMPLETE_MISSING`) |
| Müşteri anonimleştirme (KVKK Madde 7) | **Yasak** | İzinli | **Evet** (`CUSTOMER_ANONYMIZE`) |
| Toplu müşteri/sipariş dışa aktarım (CSV/Export) | **Yasak** | İzinli | **Evet** (`DATA_EXPORT`) |
| Ürün fiyat/katalog yönetimi & personel yönetimi | **Yasak** | İzinli | **Evet** (`PRODUCT_UPDATE` / `USER_ROLE_CHANGE`) |
| `audit_logs` kayıtlarını görüntüleme | **Yasak** | Salt okunur | Hayır |

### 7.3. KVKK Madde 7 — Müşteri Silme / Anonimleştirme Prosedürü

Bir müşteri kişisel verilerinin silinmesini talep ettiğinde geçmiş muhasebe/satış tutarlılığını bozmadan kişisel verileri geri döndürülemez biçimde tek transaction içinde anonimleştirilir:

```sql
-- Yalnızca OWNER rolü tarafından tek transaction içinde çalıştırılır ($1: customer_id)
BEGIN;

UPDATE customers
SET
  full_name = 'Anonim Müşteri',
  phone = 'ANON-' || id::text,
  preferred_families = '{}',
  preferred_notes = '{}',
  loyalty_note = NULL,
  deleted_at = NOW(),
  updated_at = NOW()
WHERE id = $1
  AND deleted_at IS NULL;

-- Sipariş ve hediye notlarında kalabilecek kişisel ifadeleri temizle
UPDATE orders
SET order_note = NULL, updated_at = NOW()
WHERE customer_id = $1 AND order_note IS NOT NULL;

UPDATE order_items oi
SET gift_recipient = NULL
FROM orders o
WHERE oi.order_id = o.id
  AND o.customer_id = $1
  AND oi.gift_recipient IS NOT NULL;

COMMIT;
```

### 7.4. Loglama, Saklama Süresi ve Yedekleme Güvenliği
- `audit_logs.metadata` içine ve uygulama konsol/hata loglarına müşteri adı, telefon numarası veya şifre **kesinlikle yazılmaz**.
- `audit_logs.ip_address` yalnızca güvenlik denetimi amacıyla tutulur, yalnızca `OWNER` tarafından salt okunur incelenir ve belirlenen saklama süresi (180 gün) sonunda anonimleştirilir/temizlenir.
- Üretim PostgreSQL yedeği (`pg_dump`) yalnızca şifreli olarak saklanır ve hiçbir `.dump` / `.sql.bak` / `.sqlite` dosyası Git reposuna eklenmez.

---

## 8. Sonraki Adım (`#10` ve `#11` Geçiş Notları)

- **Issue `#10` (Prisma Şeması & Migration):** Bu belgedeki 7 tablo, enum'lar ve kısıtlar `schema.prisma` dosyasına birebir `@@map` / `@map` (`snake_case`) ile aktarılacak; `pg_trgm`, `unaccent`, `normalize_tr_search`, `mask_phone`, `v_customers_masked` ve tüm özel `GIN` / partial indeksler ilk SQL migration'a eklenecektir.
- **Issue `#11` (Seed & Benchmark):** Diyar Türlü'nün `#9` kapsamında paylaşacağı D&P başlangıç koku/ürün listesi ve tamamen **sentetik/anonim** müşteri-sipariş verileriyle idempotent seed scripti hazırlanacak; 6. bölümdeki tüm sorgular `EXPLAIN ANALYZE` ile `< 10 ms` hedefine göre ölçülecektir.
