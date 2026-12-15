# D&P Perfumum CRM — Kasa Hızlı Arama, Müşteri Zaman Çizelgesi ve Yeni Sipariş Wireframe'leri

> **Durum:** Taslak v1.0 — İncelemeye Hazır  
> **Sorumlu:** Zeynep Gülsoy (`@gulsoyzeynep13-wq` — UI / UX Tasarımcısı)  
> **İlgili Görev:** `#15` (`[UI/UX - Zeynep] Kasa Hızlı Arama, Müşteri Zaman Çizelgesi ve Yeni Sipariş Modalı Wireframe'leri`)  
> **Referans Dokümanlar:** `#14` Tasarım Sistemi (`docs/design-system.md`) · `#8` İş Kuralları & Veritabanı Şeması ([`docs/crm-database.md`](./crm-database.md)) · [`docs/architecture-and-stack.md`](./architecture-and-stack.md) · [`.antigravityrules`](../.antigravityrules)  
> **Hedef Ekranlar:** Masaüstü Kasa (`1280px+`) & Mağaza İçi Tablet (`768px+`)

---

## 0. Ortak Wireframe Kuralları ve Tasarım Sistemi Hizalaması (`#14` & `#8`)

Tüm ekran çizimleri aşağıdaki tasarım ve operasyon standartlarına bağlı kalır:

- **Görsel Dil (`#14`):** Sıcak açık taş zemin (`#F8F7F4`), beyaz kart yüzeyi (`#FFFFFF`), koyu sol navigasyon (`#151B28`), birincil aksiyon (`#1C2434`), sıcak kehribar özel seri vurgusu (`#A16207`) ve `JetBrains Mono` (`tabular-nums`) ile D&P kodu / telefon / fiyat gösterimi.
- **D&P İş Kuralları (`#8`):**
  - Marka muadil adı hiçbir ekranda yer almaz; birincil tanımlayıcı yalnızca **D&P parfüm kodudur** (`A2`, `A10`, `C20`).
  - Hacim seçenekleri yalnızca **`50cc`** ve **`100cc`**, cinsiyet kategorileri **`Kadın` (`WOMEN`)** ve **`Erkek / Unisex` (`MEN_UNISEX`)**, seri seçenekleri **`Standart`** ve **`Özel Seri (Kutulu)`** şeklindedir.
  - Sipariş durumları **`Tamamlandı` (`COMPLETED`)**, **`Eksik Ürün Var` (`MISSING_ITEM`)**, **`İptal` (`CANCELLED`)**, **`İade` (`REFUNDED`)** olarak gösterilir.
- **KVKK & Erişilebilirlik ([`.antigravityrules`](../.antigravityrules)):**
  - Tüm listelerde telefonlar maskeli (`905 *** *** 5432`) gösterilir; açık numara yalnızca yetkili tıklamayla geçici açılır ve `audit_logs` kaydı düşülür.
  - Dokunma hedefleri masaüstünde `>= 40px`, tablette `>= 44–52px`; tüm etkileşimli alanlar görünür `:focus-visible` (`#1D4ED8`) halkasına sahiptir.

---

## 1. Ekran 1 — Kasa Hızlı Sorgu & Filtre Paneli (`/customers` · `Cmd/Ctrl+K`)

Kasada müşteri geldiğinde, telefon çaldığında veya WhatsApp/Instagram/TikTok mesajı geldiğinde personelin **3 saniye içinde** doğru müşteriye, parfüm koduna veya koku notasına ulaşması için tasarlanmıştır.

### 1.1. Masaüstü (`1280px+`) ASCII Wireframe

```text
+------------------+-------------------------------------------------------------------------------+
| SOL MENÜ (240px) | ÜST SABİT HIZLI ARAMA ÇUBUĞU (64px)                                           |
| #151B28          | [ 🔍 Ad, son 4 hane (5432), D&P kodu (A10) veya nota ara...    ⌘K / Ctrl+K ]  |
|                  |                                        [ + Yeni Sipariş (Alt+N) ] [ STAFF ▼ ] |
| D&P PERFUMUM     +-------------------------------------------------------------------------------+
|                  | HIZLI SORGU & FİLTRE PANELİ (padding: 24px, #F8F7F4)                          |
| > Hızlı Sorgu    |                                                                               |
|   Müşteriler     | +---------------------------------------------------------------------------+ |
|   Siparişler     | | FİLTRE ÇİPLERİ (Tek tıkla aç/kapat, yatay kaydırmalı tablet uyumlu)       | |
|   Eksik Ürün (3) | |                                                                           | |
|   Parfüm Katalog | | Koku Ailesi: [Tümü] [Odunsu] [Çiçeksi ✓] [Oryantal] [Ferah] [Baharatlı]   | |
|                  | |              [Meyveli] [Turunçgil] [Aromatik]                             | |
| -- YÖNETİM --    | | Koku Notası: [🔍 Nota ekle: vanilya ×] [yasemin ×] [oud] [sedir]          | |
|   Kritik Stok*   | | Tarih:       [Tümü] [Bugün] [Son 7 Gün] [Son 30 Gün] [Son 3 Ay Gelmeyen]  | |
|   Denetim Log*   | |              [📅 Özel Tarih Aralığı ▼]                                    | |
|                  | | Durum/Kanal: [Tümü] [⚠️ Eksik Ürün Var] [✅ Tamamlandı] | [Kanal: Tümü ▼] | |
|                  | |                                                                           | |
|                  | | 18 eşleşen kayıt · < 8 ms                      [Tüm Filtreleri Temizle ×] | |
|                  | +---------------------------------------------------------------------------+ |
|                  |                                                                               |
|                  | +---------------------------------------------------------------------------+ |
|                  | | MÜŞTERİ / SİPARİŞ SONUÇ TABLOSU (Satır yüksekliği: 48px masaüstü / 56px)  | |
|                  | |---------------------------------------------------------------------------| |
|                  | | Müşteri & Kanal       | Telefon (KVKK)    | Koku Profili | Son Alışveriş  | |
|                  | |-----------------------|-------------------|--------------|----------------| |
|                  | | Ayşe Yılmaz           | 905 *** *** 5432  | [Çiçeksi]    | 14 Ara 2026    | |
|                  | | WhatsApp · 6 sipariş  | Son: A10 · 100cc  | vanilya      | [Kart] [+Satış]| |
|                  | |-----------------------|-------------------|--------------|----------------| |
|                  | | Oğuz Kaya             | 905 *** *** 8810  | [Odunsu]     | 02 Ara 2026    | |
|                  | | Mağaza · 4 sipariş    | ⚠️ Eksik: C20 50cc| sedir, oud   | [Kart] [+Satış]| |
|                  | |-----------------------|-------------------|--------------|----------------| |
|                  | | Selin Demir           | 905 *** *** 1924  | [Ferah]      | 11 Eyl 2026    | |
|                  | | Instagram · 2 sipariş | Son: B4 · 50cc    | bergamot     | [Kart] [+Satış]| |
|                  | +---------------------------------------------------------------------------+ |
+------------------+-------------------------------------------------------------------------------+
```

### 1.2. `Cmd/Ctrl + K` Anlık Komut Paleti Açılır Penceresi (Overlay)

Herhangi bir sayfadayken `Cmd+K`, `Ctrl+K` veya `/` tuşuna basıldığında açılır:

```text
+-------------------------------------------------------------------+
| 🔍  5432                                              [Temizle ×] |
|-------------------------------------------------------------------|
| MÜŞTERİLER (Telefon son 4 hane eşleşmesi)                         |
|  > Ayşe Yılmaz · 905 *** *** 5432 · Son: 14 Ara · A10 (100cc) ↵   |
|-------------------------------------------------------------------|
| D&P PARFÜM KODLARI                                                |
|  • A10 · Kadın · Çiçeksi · 50cc (Stok: 8) · 100cc (Stok: 4)       |
|-------------------------------------------------------------------|
| HIZLI AKSİYONLAR                                                  |
|  + "5432" ile yeni müşteri ekle                    [Alt + M]      |
|  + Yeni sipariş başlat                             [Alt + N]      |
|-------------------------------------------------------------------|
| ↑↓ Gezin   ↵ Aç   Esc Kapat                                       |
+-------------------------------------------------------------------+
```

### 1.3. Ekran 1 — Bileşen ve Davranış Açıklamaları

| Bileşen | `shadcn/ui` / Teknoloji | İşlev & Davranış Detayı | DB / Güvenlik Eşlemesi |
| --- | --- | --- | --- |
| **Üst Hızlı Arama** | `Command` (`cmdk`) + `Input` | `Cmd/Ctrl+K` ve `/` ile odaklanır; 150 ms debounce ile kısmi telefon, Türkçe duyarsız isim, D&P kodu ve nota arar. | `idx_customers_phone_last4`, `idx_customers_full_name_trgm`, `idx_products_code_trgm` |
| **Koku Ailesi Çipleri** | `Badge` / `ToggleGroup` | 8 resmi aile (`WOODY`, `FLORAL`, `ORIENTAL`, `FRESH`, `SPICY`, `FRUITY`, `CITRUS`, `AROMATIC`) `#14` pastel/koyu kontrast renkleriyle listelenir. | `idx_products_fragrance_family_norm`, `idx_customers_preferred_families_gin` |
| **Koku Notası Filtresi** | `Popover` + Çoklu Çip | `vanilya`, `oud`, `sedir` gibi notalar Türkçe-normalize eşleşir; seçili notalar `×` ile kaldırılır. | `idx_products_all_notes_gin` |
| **Tarih Aralığı Çipleri** | `ToggleGroup` + `Calendar` | `Bugün`, `Son 7 Gün`, `Son 30 Gün`, `Son 3 Ay Gelmeyenler` (pasif müşteri geri kazanım) ve özel tarih seçici. | `idx_customers_last_order_activity`, `idx_orders_status_ordered_at_desc` |
| **Durum & Kanal Filtresi** | `ToggleGroup` + `Select` | `Eksik Ürün Var` (`MISSING_ITEM`) ve `Tamamlandı` (`COMPLETED`) hızlı filtreleri + 5 iletişim kanalı (`IN_STORE`, `PHONE`, `WHATSAPP`, `INSTAGRAM`, `TIKTOK`). | `idx_orders_missing_items`, `idx_orders_channel_ordered_at_desc` |
| **Sonuç Satırı** | `TanStack Table` | Telefonda her zaman maskeli format (`905 *** *** 5432`), son alışveriş tarihi ve tek tıkla `[+Satış]` kısayolu. Tablet (`768px+`) görünümünde satırlar dokunma dostu kartlara dönüşür. | `public.mask_phone()`, `customers.last_order_at` |

---

## 2. Ekran 2 — Müşteri Detay & Sipariş Zaman Çizelgesi (`/customers/[id]`)

Personel müşteriyi seçtiğinde tek ekranda **müşterinin koku kimliğini** (ne sevdiğini, en son ne zaman geldiğini) ve **kronolojik tüm sipariş geçmişini** görür; tek tıkla aynı parfümleri tekrar siparişe aktarabilir veya eksik ürünü teslim edebilir.

### 2.1. Masaüstü (`1280px+`) 2 Sütunlu ASCII Wireframe

```text
+--------------------------------------------------------------------------------------------------+
| ← Müşteriler / Ayşe Yılmaz                                      [ Düzenle ]  [ + Yeni Sipariş ]  |
+---------------------------------+----------------------------------------------------------------+
| MÜŞTERİ & KOKU PROFİLİ (340px)  | SİPARİŞ ZAMAN ÇİZELGESİ (Timeline · ordered_at DESC)           |
|---------------------------------|----------------------------------------------------------------|
| AYŞE YILMAZ                     | Filtre: [Tümü (6)] [⚠️ Eksik Ürün (1)] [✅ Tamamlandı (5)]      |
| Kanal: [WhatsApp]               |         [🎁 Sadece Hediyeler]                                   |
|                                 |                                                                |
| Telefon (KVKK):                 | ● 14 Aralık 2026 · 15:40           DP-2026-000142              |
| 905 *** *** 5432  [👁 Göster]   |   [✅ Tamamlandı] · Mağaza · Kart · Personel: Rabia T.         |
| (Açık gösterim 10 sn sürer)     |   +----------------------------------------------------------+ |
|                                 |   | A10 · Kadın · 100cc · Standart        [Çiçeksi]          | |
| +-------------+ +-------------+ |   | 1 adet × 450,00 TL = 450,00 TL        [Teslim Edildi]    | |
| | SON ALIŞVERİŞ| |TOPLAM SİPARİŞ|   |----------------------------------------------------------| |
| | 14 Ara 2026 | |   6 Sipariş | |   | C20 · Erkek/Unisex · 50cc · Özel Kutulu [Odunsu]         | |
| | (2 gün önce)| | 9 şişe aldı | |   | 1 adet × 320,00 TL = 320,00 TL   [🎁 Hediye: Kardeşi]    | |
| +-------------+ +-------------+ |   +----------------------------------------------------------+ |
|                                 |   Ara Toplam: 770 TL · İndirim: -70 TL · NET: 700,00 TL        |
| EN ÇOK TERCİH ETTİĞİ AİLELER    |   Not: "Hediye paketi ve küçük kart eklendi."                  |
| (Kendi alışverişleri · Hediye   |   [ ↻ Aynı Ürünleri Tekrar Sipariş Ver ]                       |
|  satırları profili kirletmez)   |                                                                |
|  1. [Çiçeksi]  ████████░░ %67   | ● 02 Kasım 2026 · 12:15            DP-2026-000118              |
|  2. [Ferah]    ████░░░░░░ %33   |   [⚠️ Eksik Ürün Var] · WhatsApp · Havale · Personel: Diyar T. |
|                                 |   +----------------------------------------------------------+ |
| SIK SEÇTİĞİ KOKU NOTALARI       |   | A2 · Kadın · 100cc · Standart         [Oryantal]         | |
|  [vanilya] [yasemin] [bergamot] |   | 1 adet × 450,00 TL = 450,00 TL        [⚠️ Eksik / Bekler]  | |
|  [beyaz misk]                   |   |                  [ ✓ Tedarik Geldi -> Teslim Edildi ]    | |
|                                 |   +----------------------------------------------------------+ |
| SADAKAT / SERVİS NOTU           |   Not: "100cc stok gelince WhatsApp'tan bilgi verilecek."      |
| "Genelde 100cc alıyor, ağır     |                                                                |
|  baharatlı kokuları sevmiyor."  | ● 18 Ağustos 2026 · 17:05          DP-2026-000074              |
|                                 |   [✅ Tamamlandı] · Mağaza · Nakit · 420,00 TL                 |
| KVKK Onay: 18 Ağu 2026 ✓        |   - A10 · Kadın · 100cc · Standart · [Çiçeksi]                 |
| [KVKK Anonimleştir]* (OWNER)    |                                                                |
+---------------------------------+----------------------------------------------------------------+
```

### 2.2. Tablet (`768px+`) Adaptasyon Kuralları

- Sol `340px` kart üstte tam genişlikte **Kompakt Müşteri Özet Bandı** olarak konumlanır (Ad, maskeli telefon + `48px` `[Göster]` butonu, Son Alışveriş Tarihi, en çok tercih edilen 2 koku ailesi ve `[+ Yeni Sipariş]`).
- Koku notaları ve sadakat notu tek dokunuşla genişleyen akordeon (`Koku Profili Detayı ▾`) içine alınır; böylece tablette ilk ekranda doğrudan **Sipariş Zaman Çizelgesi** görünür.

### 2.3. Ekran 2 — Bileşen ve Veri Açıklamaları

| Bileşen | İçerdiği Alanlar | Özel İş Kuralı & UX Notu |
| --- | --- | --- |
| **KVKK Telefon Alanı** | `masked_phone`, `[Göster]` butonu | Varsayılan `905 *** *** 5432`; tıklandığında sunucu RBAC kontrolü + `audit_logs` (`CUSTOMER_UNMASK_PHONE`) kaydı üretir, 10 sn sonra otomatik yeniden maskeler. |
| **Koku Profili Özeti** | `preferred_families`, `preferred_notes`, geçmiş `order_items` | Yalnızca `is_gift = false` (müşterinin kendisi için aldığı) kalemlerden hesaplanır; hediye alınan erkek/kadın parfümleri müşterinin koku profilini bozmaz. |
| **Son Alışveriş & Sıklık** | `last_order_at`, `total_orders_count` | `#8` iş kuralı (Madde 11) gereği üst özet blokta sabit ve belirgin gösterilir; 90 günden eskiyse yumuşak uyarı etiketi (`3+ aydır gelmedi`) belirir. |
| **Zaman Çizelgesi Kartı** | `order_number`, `ordered_at`, `channel`, `status`, `payment_method`, `discount_amount`, `total_amount`, `order_note`, `items[]` | Her kalem D&P kodu (`JetBrains Mono`), cinsiyet, `50cc`/`100cc`, seri/ambalaj, koku ailesi rozeti, hediye kişi notu (`gift_recipient`) ve kalem durumunu içerir. |
| **Tek Tıkla Eksik Ürün Teslimi** | `[✓ Teslim Edildi]` aksiyonu | `MISSING` kalemini `DELIVERED` yapar, stoğu atomik düşürür ve başka eksik kalem kalmadıysa sipariş durumunu `COMPLETED` olarak günceller. |
| **Tekrar Sipariş Kısayolu** | `[↻ Aynı Ürünleri Tekrar Sipariş Ver]` | Ekran 3 (Yeni Sipariş Modalı) açılırken müşteri + aynı D&P kodları/hacimler güncel birim fiyat ve güncel stok kontrolüyle ön-doldurulur. |

---

## 3. Ekran 3 — Hızlı Yeni Sipariş Modalı / Çekmecesi (3 Tıklamada Sipariş)

Kasada kuyruk oluşmasını önlemek için yeni sipariş girişi **3 ana adımda (3 tıklama akışında)** tamamlanacak şekilde kurgulanır. Masaüstünde ortalanmış geniş modal (`760px`), tablette sağdan/alttan açılan tam yükseklikli çekmece (`Sheet`) olarak çalışır.

### 3.1. 3 Tıklama Akış Özeti (Mermaid)

```mermaid
flowchart LR
    S1["1. Tık: Müşteri Seç / Hızlı Ekle"] --> S2["2. Tık: D&P Kodu + 50cc/100cc Seç"]
    S2 --> S3["3. Tık: Ödeme Tipi & Siparişi Kaydet"]
    S3 --> R["Atomik Kayıt + Stok Düşümü + Zaman Çizelgesi Güncelleme"]
```

### 3.2. Masaüstü Modal (`760px`) / Tablet Çekmece ASCII Wireframe

```text
+------------------------------------------------------------------------------+
| YENİ SİPARİŞ OLUŞTUR                                              [ Esc × ]  |
| Adımlar: [1. Müşteri ✓] ──▶ [2. Parfüm & Hacim] ──▶ [3. Ödeme & Kaydet]      |
+------------------------------------------------------------------------------+
| 1) MÜŞTERİ & SATIŞ KANALI                                                    |
| +--------------------------------------------------+  +--------------------+ |
| | 🔍 Müşteri seçili: Ayşe Yılmaz (905 *** *** 5432)|  | [+ Hızlı Müşteri]  | |
| |    [Değiştir]                                    |  |                    | |
| +--------------------------------------------------+  +--------------------+ |
| Kanal: [● Mağaza] [ Telefon ] [ WhatsApp ] [ Instagram ] [ TikTok ]          |
|------------------------------------------------------------------------------|
| 2) PARFÜM KODU, HACİM (50cc / 100cc) & SERİ SEÇİMİ                           |
| +--------------------------------------------------------------------------+ |
| | 🔍 D&P Kodu veya Nota Ara: [ A10                                      ]  | |
| | Cinsiyet: [● Kadın (WOMEN)]  [ Erkek / Unisex (MEN_UNISEX) ]             | |
| |                                                                          | |
| | Seçilen Ürün: A10 · Kadın · [Çiçeksi] · Notalar: yasemin, vanilya        | |
| | Hacim:  [ 50cc · 280 TL (Stok: 8) ]   [ ● 100cc · 450 TL (Stok: 4) ]     | |
| | Seri:   [ ● Standart ]                [ Özel Seri · Kutulu (+90 TL) ]    | |
| | Adet:   [ - ]  1  [ + ]               [ ☐ Hediye olarak işaretle ]       | |
| |         (Hediye seçilirse açılır -> Hediye Kişi Notu: [ Örn. Eşi      ]) | |
| |                                                                          | |
| | [ + Sipariş Listesine Ekle (48px) ]   *(Stok 0 ise: "Eksik Ürün Ekle")*  | |
| +--------------------------------------------------------------------------+ |
|                                                                              |
| SİPARİŞ KALEMLERİ (2 kalem)                                                  |
|  1. A10 · Kadın · 100cc · Standart · 1 ad · 450 TL · [Teslim]         [×]    |
|  2. C20 · Erkek/U · 50cc · Özel Kutulu · 1 ad · 320 TL · [🎁 Eşi]    [×]    |
|------------------------------------------------------------------------------|
| 3) ÖDEME, İNDİRİM & NOT                                                      |
| Ödeme: [ ● Nakit ] [ Kart ] [ Havale/EFT ] [ Karma ]                         |
| İndirim (TL): [ 70,00        ]   Sipariş Notu: [ Kısa servis notu...      ]  |
+==============================================================================+
| Ara Toplam: 770,00 TL · İndirim: -70,00 TL · NET TOPLAM: 700,00 TL           |
| [ Vazgeç ]                                     [ ✓ SİPARİŞİ KAYDET (52px) ]  |
+==============================================================================+
```

### 3.3. Ekran 3 — Akıllı Kasa Davranışları & Doğrulama Kuralları

| Özellik | Davranış Kuralı |
| --- | --- |
| **3 Tıklamada Tamamlama** | Müşteri kartından açıldıysa **Adım 1** ön-doludur; personel kodu seçip (`100cc` varsayılan/tek dokunuş) ekler ve `Siparişi Kaydet` ile işlemi tamamlar. |
| **Stok = 0 Durumu (`MISSING`)** | Seçilen `50cc`/`100cc` varyantında `stock_quantity = 0` ise kırmızı stok uyarısı gösterilir; personel yine de kaydetmek isterse kalem otomatik `MISSING` işaretlenir ve sipariş başlığı `MISSING_ITEM` (Eksik Ürün Var) olarak kaydedilir. |
| **Özel Seri Farklı Fiyat** | `SPECIAL_SERIES` / `SPECIAL_BOXED` seçildiğinde varyantın kendi `unit_price` değeri anında yansır ve kayıt anında `unit_price_snapshot` olarak dondurulur. |
| **Hediye Koruması (`is_gift`)** | Hediye kutusu işaretlendiğinde `gift_recipient` alanı açılır; bu kalem müşterinin kişisel koku profiline eklenmez. |
| **Anlık Tutar Tutarlılığı** | `discount_amount > subtotal_amount` girişi hem istemci (`Zod`) hem sunucu tarafında engellenir; `total_amount = subtotal_amount - discount_amount` garantilenir. |
| **Tablet Sticky Alt Çubuk** | Tablet ekranında net tutar ve `52px` yüksekliğindeki `Siparişi Kaydet` butonu klavye/kaydırma altında kaybolmadan sabit kalır. |

---

## 4. Sistem Durumları Wireframe'leri (Boş Sonuç, Hata, Yükleme / Skeleton)

### 4.1. Boş Sonuç Durumu — `"Müşteri bulunamadı -> Hızlı müşteri ekle"`

Arama kutusuna yazılan isim veya telefon numarasıyla eşleşen kayıt yoksa, personeli sıfırdan başka sayfaya yönlendirmeden **aynı metni ön-doldurarak** tek tıkla hızlı müşteri ekleme akışını başlatır:

```text
+------------------------------------------------------------------------------+
|                          [ 🔍 Eşleşme Bulunamadı ]                           |
|                                                                              |
|             "0532 999 4120" için kayıtlı müşteri bulunamadı.                 |
|     Yazım hatasını kontrol edebilir veya tek adımda yeni kayıt açabilirsin.  |
|                                                                              |
|      [ + "0532 999 4120" ile Hızlı Müşteri Ekle (48px) ]  [ Aramayı Temizle ]|
+------------------------------------------------------------------------------+

--- "Hızlı Müşteri Ekle" tıklandığında aynı alanda açılan kompakt form ---
+------------------------------------------------------------------------------+
| HIZLI MÜŞTERİ EKLE (KVKK Veri Minimizasyonu)                                 |
| Ad Soyad *: [ ______________________ ]   Telefon *: [ 905329994120         ] |
| Kanal:      [● Mağaza] [Telefon] [WhatsApp] [Instagram] [TikTok]             |
| [☑] Müşteriye KVKK aydınlatma bilgisi verildi (kvkk_consent_at kaydedilir)   |
|                                       [ İptal ]  [ Kaydet ve Siparişe Geç → ]|
+------------------------------------------------------------------------------+
```

### 4.2. Hata Durumları (Ağ / Sunucu Hatası, Yetki ve Stok Çakışması)

`.antigravityrules` Madde 3 gereği hiçbir hata durumunda sunucu stack trace'i, SQL metni veya açık telefon numarası ekrana yazdırılmaz.

```text
A) Sunucu / Bağlantı Hatası (500 / Network Timeout)
+------------------------------------------------------------------------------+
| [ ⛔ ]  Veriler şu an alınamadı.                                             |
|         Bağlantı geçici olarak kesildi. Kayıtlarınız güvende; lütfen         |
|         tekrar deneyin. (Hata Kodu: ERR_CRM_FETCH)                           |
|                                                      [ ↻ Tekrar Dene (44px) ]|
+------------------------------------------------------------------------------+

B) Stok Çakışma Hatası (409 — Sipariş Kaydetme Anında Başka Kasa Stoğu Bitirdi)
+------------------------------------------------------------------------------+
| [ ⚠️ ]  A10 (100cc) için güncel stok yetersiz (Kalan: 0).                    |
|         Bu ürünü "Eksik Ürün" olarak kaydedip siparişi tamamlayabilir        |
|         veya 50cc (Stok: 8) seçeneğine geçebilirsiniz.                       |
|         [ 50cc Olarak Değiştir ]   [ Eksik Ürün Olarak Kaydet ]   [ Kapat ]  |
+------------------------------------------------------------------------------+

C) Yetki Sınırı (403 — STAFF Kullanıcısı OWNER Ekranına Erişirse)
+------------------------------------------------------------------------------+
| [ 🔒 ]  Bu işlem yalnızca Dükkan Sahibi (OWNER) yetkisine açıktır.           |
|                                                    [ ← Hızlı Sorguya Dön ]   |
+------------------------------------------------------------------------------+
```

### 4.3. Yükleme (`Skeleton`) Durumları

Veriler gelirken sayfa zıplamasını (CLS — Cumulative Layout Shift) önlemek için içerikle aynı yükseklikte yumuşak iskelet blokları (`#E4E2DC` / `#F1EFEA`) kullanılır. `@media (prefers-reduced-motion: reduce)` aktifken parıltı (shimmer) animasyonu kapatılır ve statik yer tutucu gösterilir.

```text
A) Hızlı Arama Tablosu Skeleton (aria-busy="true", role="status")
+------------------------------------------------------------------------------+
| ▓▓▓▓▓▓▓▓▓▓▓▓▓▓        | ▓▓▓▓▓▓▓▓▓▓▓▓▓    | ▓▓▓▓▓▓▓▓    | ▓▓▓▓▓▓▓▓▓  [▓▓▓]    |
| ▓▓▓▓▓▓▓▓▓             | ▓▓▓▓▓▓▓▓▓▓       | ▓▓▓▓▓▓      |                     |
|-----------------------|------------------|-------------|---------------------|
| ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓      | ▓▓▓▓▓▓▓▓▓▓▓▓▓    | ▓▓▓▓▓▓▓▓▓   | ▓▓▓▓▓▓▓▓▓  [▓▓▓]    |
| ▓▓▓▓▓▓▓▓▓▓            | ▓▓▓▓▓▓▓▓         | ▓▓▓▓▓▓▓     |                     |
+------------------------------------------------------------------------------+

B) Müşteri Detay & Zaman Çizelgesi Skeleton
+----------------------------+  +----------------------------------------------+
| ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓           |  | ● ▓▓▓▓▓▓▓▓▓▓▓             ▓▓▓▓▓▓▓▓▓▓         |
| ▓▓▓▓▓▓▓▓▓▓▓▓               |  |   [▓▓▓▓▓▓]  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓          |
| [▓▓▓▓▓▓▓▓▓]  [▓▓▓▓▓▓▓▓▓]   |  |   ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓           |
| ▓▓▓▓▓  ▓▓▓▓▓▓  ▓▓▓▓▓▓      |  |----------------------------------------------|
| ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓     |  | ● ▓▓▓▓▓▓▓▓▓▓▓             ▓▓▓▓▓▓▓▓▓▓         |
+----------------------------+  +----------------------------------------------+
```

---

## 5. Figma Wireframe & Prototip Bağlantıları (Yer Tutucu Tablo)

> **Not:** Figma üzerinde yüksek sadakatli ekranlar ve tıklanabilir prototipler hazırlandıkça aşağıdaki bağlantılar güncellenerek `#15` ve ilgili Frontend görevlerinin (`@efsaannn`) altına eklenecektir.

| Ekran / Durum | Boyut / Varyant | Durum | Figma Bağlantısı |
| --- | --- | --- | --- |
| Ekran 1 — Kasa Hızlı Sorgu, Filtre Çipleri & `Cmd/Ctrl+K` | Masaüstü (`1440px` / `1280px`) | `Wireframe Hazır (Doküman)` | `[FIGMA_WIREFRAME_QUICK_SEARCH_DESKTOP]` |
| Ekran 1 — Kasa Hızlı Sorgu & Filtre Çekmecesi | Tablet (`768px` – `1024px`) | `Wireframe Hazır (Doküman)` | `[FIGMA_WIREFRAME_QUICK_SEARCH_TABLET]` |
| Ekran 2 — Müşteri Koku Profili & Sipariş Zaman Çizelgesi | Masaüstü (`1440px` / `1280px`) | `Wireframe Hazır (Doküman)` | `[FIGMA_WIREFRAME_CUSTOMER_TIMELINE_DESKTOP]` |
| Ekran 2 — Müşteri Özeti & Zaman Çizelgesi | Tablet (`768px` – `1024px`) | `Wireframe Hazır (Doküman)` | `[FIGMA_WIREFRAME_CUSTOMER_TIMELINE_TABLET]` |
| Ekran 3 — 3 Tıklamada Yeni Sipariş Modalı & Hızlı Müşteri | Masaüstü Modal (`760px`) | `Wireframe Hazır (Doküman)` | `[FIGMA_WIREFRAME_NEW_ORDER_MODAL]` |
| Ekran 3 — Yeni Sipariş Tam Boy Çekmece + Sticky Kasa Bar | Tablet (`768px` `Sheet`) | `Wireframe Hazır (Doküman)` | `[FIGMA_WIREFRAME_NEW_ORDER_SHEET]` |
| Sistem Durumları (Boş Sonuç, Hata `403`/`409`/`500`, Skeleton) | Masaüstü & Tablet | `Wireframe Hazır (Doküman)` | `[FIGMA_WIREFRAME_SYSTEM_STATES]` |

---

## 6. Frontend (`@efsaannn`) & QA/Güvenlik (`@barissomeroglu10`) El Teslim Kontrol Listesi

- [ ] **KVKK Maskeleme:** Ekran 1 tablosunda ve Ekran 2 varsayılan açılışında telefonlar maskeli (`905 *** *** 5432`) görünür; açık numara hiçbir loga yazılmaz.
- [ ] **D&P İş Kuralları:** Arayüzde muadil marka adı alanı yoktur; hacimler yalnızca `50cc` / `100cc`, cinsiyet `Kadın` / `Erkek & Unisex` olarak sunulur.
- [ ] **Hediye & Profil Ayrımı:** `is_gift = true` kalemleri zaman çizelgesinde hediye rozetiyle görünür ancak müşterinin kişisel koku profili özetini etkilemez.
- [ ] **Eksik Ürün Akışı:** Stok `0` olduğunda satış bloke edilmeden `MISSING` kalem olarak kaydedilebilir ve sonradan tek tıkla `DELIVERED` / `COMPLETED` yapılabilir.
- [ ] **Kasa & Tablet Ergonomisi:** `Cmd/Ctrl+K`, `Alt+N`, `Esc` kısayolları çalışır; tablette tüm birincil butonlar `48–52px` yüksekliğindedir ve yatay taşma oluşmaz.
- [ ] **Erişilebilirlik:** `aria-busy` skeleton, `role="alert"` hata kutuları, görünür `:focus-visible` odak halkası ve `prefers-reduced-motion` uyumu sağlanır.
