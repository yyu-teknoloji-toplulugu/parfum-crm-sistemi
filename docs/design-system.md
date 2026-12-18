# D&P Perfumum CRM — Tasarım Sistemi ve Sayfa Akışları

> **Durum:** Onaylandı (`v1.1` — Figma aşaması iptal edilerek doğrudan AI destekli kodlamaya geçildi)  
> **Sorumlu:** Zeynep Gülsoy (`@gulsoyzeynep13-wq` — Frontend & Tasarım Mühendisi)  
> **İlgili Görev:** `#14` (Tamamlandı) · Uygulama Görevleri: `#19` (`@efsaannn`), `#20` (`@efsaannn`), `#37` (`@gulsoyzeynep13-wq`)  
> **Referans Dokümanlar:** [`docs/architecture-and-stack.md`](./architecture-and-stack.md) · [`docs/crm-database.md`](./crm-database.md) (`#8` İş Kuralları) · [`.antigravityrules`](../.antigravityrules)  
> **Hedef Uygulama:** `apps/web` (Next.js 15 App Router, Tailwind CSS v4, shadcn/ui) — Kasa Masaüstü (`1280px+`) & Mağaza Tableti (`768px+`)

---

## 1. Tasarım İlkeleri ve Dükkan İş Kuralları Hizalaması (`#8`)

D&P Perfumum Van mağazasında personel gün boyu yoğun kasa ve müşteri trafiği içinde çalışır. Bu tasarım sistemi aşağıdaki gerçek operasyon ve güvenlik kurallarını arayüz kararlarına dönüştürür:

1. **Göz Yormayan Gün Boyu Konfor:** Parlak mağaza aydınlatması altında 8–10 saat ekran başında kalan personel için keskin saf beyaz (`#FFFFFF`) parlama yerine sıcak taş/krem zemin (`#F8F7F4`) ve yüksek kontrastlı kömür metin (`#18181B`) kullanılır.
2. **Saniyeler İçinde Sorgulama:** Üst çubuktaki sabit hızlı arama alanı, kısmi telefon (`...5432`), Türkçe karakter duyarsız isim (`Oğuz` / `oguz`), D&P kodu (`A2`, `A10`, `C20`) ve koku notası (`vanilya`, `oud`, `sedir`) sorgularına tek adımda erişim verir.
3. **Sadece D&P Kodu (Muadil Adı Yok):** `#8` iş kuralı gereği arayüzde hiçbir marka muadil adı gösterilmez; ürünün birincil kimliği büyük harfli monospaced D&P kodudur (`A2`, `C20`).
4. **Hacim, Seri ve Cinsiyet Netliği:** Yalnızca **`50cc`** ve **`100cc`** seçicileri, **`Kadın` (`WOMEN`)** ve **`Erkek / Unisex` (`MEN_UNISEX`)** etiketleri ile **`Standart`** / **`Özel Seri (Kutulu)`** rozetleri net görsel ayrım taşır.
5. **Eksik Ürün ve Kritik Stok Görünürlüğü:** `MISSING_ITEM` (Eksik Ürün Var) siparişleri ve `stock_quantity <= min_stock_threshold` stokları anında fark edilen yüksek kontrastlı uyarı rozetleriyle vurgulanır.
6. **KVKK Varsayılan Gizlilik ([`.antigravityrules`](../.antigravityrules)):** Listeleme ve genel arama ekranlarında müşteri telefonları maskeli (`905 *** *** 5432`) gösterilir; açık numara yalnızca yetkili tıklama ile geçici olarak açılır ve `audit_logs` kaydı oluşturur.

---

## 2. Renk Belirteçleri (Color Tokens)

Tüm renk çiftleri **WCAG 2.1 AA (en az 4.5:1 metin kontrastı, 3:1 arayüz bileşeni kontrastı)** şartını karşılayacak şekilde seçilmiştir.

### 2.1. Marka, Birincil Aksiyon ve Yüzey (Surface) Renkleri

| Rol / Token | HEX | Kullanım Alanı | Kontrast Notu |
| --- | --- | --- | --- |
| `--color-brand-primary` | `#1C2434` | Sol menü aktif vurgu, birincil başlıklar, ana aksiyon butonları | `#FFFFFF` metinle **15.1:1 (AAA)** |
| `--color-brand-primary-hover` | `#2B364D` | Birincil buton hover durumu | `#FFFFFF` metinle **11.8:1 (AAA)** |
| `--color-brand-accent` | `#A16207` | Sıcak kehribar/parfüm vurgusu, özel seri (`SPECIAL_SERIES`) etiketi, aktif sekme göstergesi | `#FFFFFF` metinle **4.9:1 (AA)** |
| `--color-brand-accent-soft` | `#FEF3C7` | Özel seri kutulu ürün arka plan vurgusu | `#78350F` metinle **8.9:1 (AAA)** |
| `--color-surface-canvas` | `#F8F7F4` | Ana sayfa arka planı (göz yormayan sıcak açık taş tonu) | Parlama azaltıcı ana zemin |
| `--color-surface-card` | `#FFFFFF` | Müşteri kartı, sipariş tablosu, form panelleri | `#F8F7F4` üzerinde temiz derinlik |
| `--color-surface-subtle` | `#F1EFEA` | Tablo başlıkları, pasif filtre alanları, yan bilgi kutuları | `#18181B` metinle **15.6:1 (AAA)** |
| `--color-surface-sidebar` | `#151B28` | Sol navigasyon rayı/menüsü (çalışma alanıyla net görsel ayrım) | `#F4F4F5` metinle **15.8:1 (AAA)** |
| `--color-border-default` | `#E4E2DC` | Kart kenarlıkları, tablo satır çizgileri, ayırıcılar | Yumuşak ama net yapısal sınır |
| `--color-border-strong` | `#C7C3BA` | Form input kenarlıkları, pasif buton kenarları | 3:1+ UI bileşen sınırı |
| `--color-focus-ring` | `#1D4ED8` | Klavye odak halkası (`:focus-visible`, 2px + 2px offset) | Kasa klavye gezintisinde yüksek görünürlük |
| `--color-text-primary` | `#18181B` | Ana başlıklar, müşteri adları, tutar ve D&P kodları | `#FFFFFF` üzerinde **17.7:1 (AAA)** |
| `--color-text-secondary` | `#4B5563` | İkincil açıklamalar, zaman çizelgesi detayları, tablo alt bilgileri | `#FFFFFF` üzerinde **7.5:1 (AAA)** |
| `--color-text-muted` | `#6B7280` | Yardımcı etiketler, input ipuçları, maskeli veri notları | `#FFFFFF` üzerinde **4.8:1 (AA)** |

### 2.2. Koku Ailesi Rozet Renkleri (`packages/shared/src/constants/fragrance.ts`)

Sistemdeki 8 resmi koku ailesinin her biri, kasa personelinin müşterinin koku profilini ve ürün kartını milisaniyeler içinde ayırt edebilmesi için **yumuşak pastel zemin + koyu yüksek kontrastlı metin + ince kenarlık** üçlüsüyle tanımlanır. Renk körlüğü erişilebilirliği için rozetler her zaman metin etiketiyle birlikte kullanılır.

| Enum Kodu | Türkçe Etiket | Zemin (`bg`) | Metin (`text`) | Kenarlık (`border`) | Kontrast |
| --- | --- | --- | --- | --- | --- |
| `WOODY` | Odunsu | `#F5EFE6` | `#6B3F1D` | `#DFCBB3` | **7.6:1 (AAA)** |
| `FLORAL` | Çiçeksi | `#FDF2F8` | `#9D174D` | `#FBCFE8` | **7.4:1 (AAA)** |
| `ORIENTAL` | Oryantal | `#F5F3FF` | `#5B21B6` | `#DDD6FE` | **8.2:1 (AAA)** |
| `FRESH` | Ferah | `#ECFEFF` | `#155E75` | `#A5F3FC` | **7.3:1 (AAA)** |
| `SPICY` | Baharatlı | `#FFF7ED` | `#9A3412` | `#FED7AA` | **6.9:1 (AA+)** |
| `FRUITY` | Meyveli | `#FFF1F2` | `#9F1239` | `#FECDD3` | **7.2:1 (AAA)** |
| `CITRUS` | Turunçgil | `#FEFCE8` | `#854D0E` | `#FEF08A` | **6.7:1 (AA+)** |
| `AROMATIC` | Aromatik | `#ECFDF5` | `#065F46` | `#A7F3D0` | **7.8:1 (AAA)** |

> **Cinsiyet & Seri Yardımcı Rozetleri:**
> - `WOMEN` (Kadın): Zemin `#FAF5FF`, Metin `#6B21A8`, Kenarlık `#E9D5FF`
> - `MEN_UNISEX` (Erkek / Unisex): Zemin `#EFF6FF`, Metin `#1E40AF`, Kenarlık `#BFDBFE`
> - `SPECIAL_SERIES` / `SPECIAL_BOXED` (Özel Seri · Kutulu): Zemin `#FEF3C7`, Metin `#78350F`, Kenarlık `#FCD34D`

### 2.3. Durum (Semantic Status) Renkleri — Sipariş, Stok ve Sistem Geri Bildirimi

| Durum | Zemin (`bg`) | Metin (`text`) | Kenarlık (`border`) | İkon / Vurgu | CRM Kullanım Karşılıkları |
| --- | --- | --- | --- | --- | --- |
| **Başarı (`Success`)** | `#ECFDF5` | `#065F46` | `#A7F3D0` | `#059669` | Sipariş `COMPLETED` (Tamamlandı), kalem `DELIVERED`, stok yeterli, kayıt başarılı |
| **Uyarı (`Warning`)** | `#FFFBEB` | `#92400E` | `#FDE68A` | `#D97706` | Sipariş `MISSING_ITEM` (Eksik Ürün Var), kalem `MISSING`, kritik stok (`<= min_stock_threshold`) |
| **Hata (`Error`)** | `#FEF2F2` | `#991B1B` | `#FECACA` | `#DC2626` | Stok tükendi (`0`), sipariş `CANCELLED`, form doğrulama hatası, yetkisiz erişim (`403`) |
| **Bilgi (`Info`)** | `#EFF6FF` | `#1E40AF` | `#BFDBFE` | `#2563EB` | Sipariş `REFUNDED` (İade), `is_gift` (Hediye Sipariş), KVKK bilgilendirme, iletişim kanalı rozetleri |

### 2.4. Tailwind CSS v4 `@theme` Token Şablonu (`apps/web/src/app/globals.css`)

```css
@theme {
  --color-crm-canvas: #f8f7f4;
  --color-crm-surface: #ffffff;
  --color-crm-subtle: #f1efea;
  --color-crm-sidebar: #151b28;
  --color-crm-primary: #1c2434;
  --color-crm-accent: #a16207;
  --color-crm-border: #e4e2dc;
  --color-crm-ink: #18181b;
  --color-crm-muted: #4b5563;
  --color-crm-focus: #1d4ed8;
}
```

---

## 3. Tipografi Ölçeği, Boşluk (Spacing) ve Kasa Ergonomisi

### 3.1. Önerilen Font Aileleri

- **Arayüz & Başlık Fontu:** `Inter` *(alternatif: `Plus Jakarta Sans`)* — Türkçe karakter desteği (`ğ, ü, ş, ı, İ, ö, ç`) kusursuz, küçük boyutlarda ve yoğun tablolarda yüksek seçilebilirlik sunar.
- **Kod, Telefon & Fiyat Fontu:** `JetBrains Mono` *(fallback: `ui-monospace, monospace`)* — D&P ürün kodları (`A2`, `A10`, `C20`), sipariş numaraları (`DP-2026-000142`), maskeli telefonlar (`905 *** *** 5432`) ve `font-variant-numeric: tabular-nums` ile dikey hizalı fiyat/stok sütunları için kullanılır.

### 3.2. Tipografi Ölçeği

| Rol | Font Ailesi | Boyut (`px / rem`) | Ağırlık | Satır Yüksekliği | Kullanım Yeri |
| --- | --- | --- | --- | --- | --- |
| `Page Title (H1)` | `Inter` | `24px / 1.5rem` | `700 Bold` | `32px (1.33)` | Sayfa başlığı, Müşteri kartı adı |
| `Section Title (H2)` | `Inter` | `18px / 1.125rem` | `600 SemiBold` | `26px (1.44)` | Zaman çizelgesi, Sipariş kalemleri, Koku profili |
| `Card Title (H3)` | `Inter` | `15px / 0.9375rem` | `600 SemiBold` | `22px (1.46)` | KPI başlıkları, sipariş kartı başlığı |
| `Body Default` | `Inter` | `14px / 0.875rem` | `400 Regular` | `22px (1.57)` | Tablo hücreleri, form alanları, sadakat notu |
| `Body Compact / Label` | `Inter` | `13px / 0.8125rem` | `500 Medium` | `18px (1.38)` | Form etiketleri, ikincil tarih/kanal bilgisi |
| `Badge / Micro` | `Inter` | `12px / 0.75rem` | `600 SemiBold` | `16px (1.33)` | Koku ailesi, durum, kanal, cinsiyet rozetleri |
| `Code / KPI Figure` | `JetBrains Mono` | `14px–20px` | `600–700` | `1.2` | `A10`, `C20`, `50cc`, `100cc`, stok adedi, tutar (`tabular-nums`) |

### 3.3. Boşluk (Spacing), Köşe Yuvarlatma ve Derinlik Sistemi (`4px` Tabanlı)

| Token | Değer | Kullanım Alanı |
| --- | --- | --- |
| `space-1` | `4px` | Rozet içi ikon–metin aralığı |
| `space-2` | `8px` | Yan yana rozetler ve dokunma hedefleri arası minimum boşluk |
| `space-3` | `12px` | Form etiketi–input, liste içi kompakt aralık |
| `space-4` | `16px` | Kart içi standart dolgu (tablet), tablo hücre yatay boşluğu |
| `space-5` | `20px` | Kart içi dolgu (masaüstü), grid sütun aralığı |
| `space-6` | `24px` | Sayfa bölümleri arası boşluk, ana içerik kenar boşluğu |
| `space-8` | `32px` | Büyük bölüm ayrımları |
| `radius-sm` | `8px` | Input, buton, tablo filtre seçici |
| `radius-md` | `12px` | Ana kartlar, sipariş zaman çizelgesi öğeleri, çekmece panelleri |
| `radius-pill` | `9999px` | Koku ailesi, durum ve kanal rozetleri |
| `shadow-card` | `0 1px 2px rgba(24,24,27,0.06)` | Düz ve temiz kasa görünümü; ağır gölge kullanılmaz |

### 3.4. Kasa ve Tablet Ergonomisi (Dokunma / Tıklama & Klavye Standartları)

| Bileşen / Etkileşim | Masaüstü (`1280px+`) | Tablet (`768px+`) | Ergonomi Gerekçesi |
| --- | --- | --- | --- |
| Standart buton & menü öğesi | `min-height: 40px` | `min-height: 44px` | WCAG 2.5.8 / Apple & Material dokunma standardı |
| Birincil kasa aksiyonları (`+ Yeni Sipariş`, `Siparişi Kaydet`, `Teslim Edildi`) | `min-height: 44px` | `min-height: 52px` | Ayakta veya kasada tek dokunuşla sıfır hata |
| Hızlı seçim segmentleri (`50cc` / `100cc`, `Nakit` / `Kart` / `Havale`) | `min-height: 42px` | `min-height: 48px` | Dropdown açmak yerine tek tıkla seçim |
| Adet artır/azalt (`-` / `+`) butonları | `36 × 36px` | `44 × 44px` | Ardışık dokunuşta yanlış basımı önler |
| Dokunma hedefleri arası boşluk | `>= 8px` | `>= 12px` | Bitişik satır/buton karışmasını engeller |
| Üst Hızlı Arama Çubuğu | `height: 42px` | `height: 48px` | Kasada ilk odak noktası; temizle (`×`) butonu `>= 40px` |
| Tablo satır yüksekliği | `48px` | `56px` | Satıra dokunarak müşteri kartını açmayı kolaylaştırır |

**Kasa Klavye Kısayolları (Masaüstü Hızlandırmaları):**
- `/` veya `Ctrl + K`: Üst hızlı arama kutusuna anında odaklan.
- `↑` / `↓` + `Enter`: Hızlı arama açılır listesindeki müşteriyi veya D&P kodunu fare kullanmadan aç.
- `Alt + N`: Yeni Sipariş ekranını/çekmecesini aç.
- `Esc`: Açık çekmece, modal veya arama öneri listesini kapat.

**Hareket ve Erişilebilirlik:**
- Geçişler kısa ve işlevsel tutulur (`150ms–200ms ease-out`); dikkati dağıtan dekoratif animasyon kullanılmaz.
- `@media (prefers-reduced-motion: reduce)` aktifken tüm geçiş ve kaydırma animasyonları kapatılır.
- Yıkıcı işlemler (sipariş iptali, KVKK anonimleştirme) tek tıkla çalışmaz; açık onay diyalogu gerektirir.

---

## 4. Yerleşim Düzeni (Layout) Şemaları — Masaüstü (`1280px+`) & Tablet (`768px+`)

### 4.1. Masaüstü Yerleşimi (`1280px+` — Kasa Bilgisayarı)

- **Sol Menü (`240px` sabit, isteğe bağlı `72px` ikon moduna daraltılabilir):** Az sayıda, net navigasyon öğesi.
- **Üst Hızlı Arama Çubuğu (`64px` sabit):** Sayfa kaydırılsa bile erişilebilir; kısmi telefon, isim, D&P kodu (`A10`) veya koku notası (`vanilya`) araması + `+ Yeni Sipariş` birincil CTA + aktif personel rol rozeti.
- **Ana Çalışma Alanı (`flex: 1`, `max-width: 1440px`, `padding: 24px`):** Müşteri detayında 2 sütunlu görünüm (Sol `340px` sabit özet kartı + Sağ akışkan sipariş zaman çizelgesi).

```text
+--------------------+-------------------------------------------------------------------------+
| SOL MENÜ (240px)   | ÜST HIZLI ARAMA ÇUBUĞU (64px - Sticky)                                  |
| #151B28            | [🔍 Ad, son 4 hane (5432), D&P kodu (A10) veya nota...  Ctrl+K]         |
|                    |                         [+ Yeni Sipariş]   [STAFF · Kullanıcı Adı ▼]    |
| D&P PERFUMUM       +-------------------------------------------------------------------------+
| CRM Paneli         | ANA ÇALIŞMA ALANI (#F8F7F4, padding: 24px)                              |
|                    |                                                                         |
| > Hızlı Bakış      |  [Breadcrumb: Müşteriler / Ayşe Yılmaz]         [+ Bu Müşteriye Satış]  |
|   Müşteriler       |                                                                         |
|   Siparişler       |  +---------------------------+  +-------------------------------------+ |
|   Eksik Ürünler (3)|  | MÜŞTERİ ÖZET KARTI (340px)|  | SİPARİŞ ZAMAN ÇİZELGESİ (Timeline)  | |
|   Parfüm Kataloğu  |  |---------------------------|  |-------------------------------------| |
|                    |  | Ayşe Yılmaz               |  | Filtre: [Tümü] [Eksik Ürün] [Tamam] | |
| --- YÖNETİM ---    |  | 905 *** *** 5432 [Göster] |  |                                     | |
|   Stok & Kritik*   |  | Kanal: WhatsApp           |  | ● 14 Ara 2026 · DP-2026-000142      | |
|   Rapor & İhracat* |  | Son Alışveriş: 2 gün önce |  |   [Tamamlandı] · Kart · 650 TL      | |
|   Personel & Log*  |  | Toplam Sipariş: 6         |  |   - A10 · Kadın · 100cc · [Çiçeksi] | |
|                    |  |                           |  |   - C20 · Erkek/U · 50cc [🎁 Hediye]| |
|                    |  | Sevdiği Koku Aileleri:    |  |     [Aynı Ürünleri Tekrar Sipariş]  | |
|                    |  | [Çiçeksi] [Ferah]         |  |                                     | |
|                    |  | Notalar: vanilya, yasemin |  | ● 20 Eyl 2026 · DP-2026-000098      | |
| [Çıkış Yap]        |  | Not: 100cc tercih ediyor  |  |   [Eksik Ürün Var] · Nakit · 380 TL | |
| *Sadece OWNER      |  +---------------------------+  |   - A2 · 50cc [Bekliyor -> Teslim]  | |
+--------------------+---------------------------------+-------------------------------------+
```

### 4.2. Tablet Yerleşimi (`768px – 1279px` — Mağaza İçi Dokunmatik Kullanım)

- **Sol İkon Rayı (`72px`) veya Açılır Çekmece (`Drawer`):** Ekran genişliğini korumak için menü etiketleri gizlenir; üst soldaki menü ikonuyla tam etiketli çekmece açılır.
- **Üst Hızlı Arama (`68px`):** Arama kutusu tam dokunma yüksekliğinde (`48px`), sağda kompakt `+ Satış` butonu.
- **İçerik Akışı:** Müşteri kartı üstte kompakt özet şeridi olarak yerleşir, hemen altında tam genişlikte dokunma dostu sipariş zaman çizelgesi yer alır. Yeni Sipariş ekranında sepet özeti ve `Siparişi Tamamla` butonu ekranın altında sabit (`sticky bottom bar`) kalır.

```text
+------+-------------------------------------------------------------------+
| 72px | [☰] [🔍 Ad, son 4 hane, D&P kodu (A10), nota ara... ] [+ Satış]   |
| RAY  +-------------------------------------------------------------------+
|      | ANA ALAN (padding: 16px, tek sütun dokunma dostu akış)            |
| [🏠] |                                                                   |
| [👥] | +---------------------------------------------------------------+ |
| [🧾] | | Ayşe Yılmaz · 905 *** *** 5432 [Göster]   Son: 2 gün önce     | |
| [⚠️] | | Kanal: WhatsApp · 6 Sipariş · [Çiçeksi] [Ferah] · vanilya     | |
| [🧴] | +---------------------------------------------------------------+ |
|      |                                                                   |
|      | +---------------------------------------------------------------+ |
|      | | SİPARİŞ ZAMAN ÇİZELGESİ   [Tümü] [Eksik Ürün (1)] [Tamamlandı]| |
|      | |---------------------------------------------------------------| |
|      | | ● 14 Ara 2026 · DP-2026-000142  [Tamamlandı]  650 TL          | |
|      | |   A10 (Kadın · 100cc) · C20 (Erkek/Unisex · 50cc · Hediye)    | |
|      | |   [        Tekrar Sipariş Oluştur (48px dokunma)        ]     | |
|      | +---------------------------------------------------------------+ |
|      | ================================================================= |
|      | [Sticky Alt Kasa Çubuğu: + Yeni Sipariş (52px) | Eksik Ürün (3)]  |
+------+-------------------------------------------------------------------+
```

### 4.3. RBAC Menü ve Aksiyon Görünürlük Matrisi (`OWNER` vs `STAFF`)

| Ekran / Aksiyon | `STAFF` (Kasa / Satış) | `OWNER` (Dükkan Sahibi) | Güvenlik Notu |
| --- | --- | --- | --- |
| Hızlı Arama, Müşteri Kartı, Zaman Çizelgesi | Evet | Evet | Telefonlar listede maskeli |
| Yeni Sipariş & Eksik Ürün Teslim Etme | Evet | Evet | Atomik stok düşümü |
| Parfüm Kataloğu Görüntüleme (Stok & Fiyat) | Salt Okunur | Tam Yönetim (CRUD) | Fiyat/stok düzenleme `OWNER` |
| Maskesiz Telefon Görüntüleme (`Göster`) | Yetkili + Audit Log | Yetkili + Audit Log | 10 sn sonra otomatik maskeleme |
| Sipariş İptal / İade (`CANCELLED`/`REFUNDED`) | Hayır | Evet | Onay diyalogu + `audit_logs` |
| Müşteri Anonimleştirme (KVKK Madde 7) | Hayır | Evet | Çift onaylı `OWNER` işlemi |
| Personel Yönetimi, Rapor / Dışa Aktarım, Audit Log | Hayır | Evet | Menü bölümü `STAFF` için gizlenir |

---

## 5. Kullanıcı Akış Diyagramları (Mermaid)

### 5.1. Ana Kasa Operasyon Akışı: Giriş → Hızlı Arama → Müşteri Kartı & Zaman Çizelgesi → Yeni Sipariş

```mermaid
flowchart TD
    A["Personel Giriş Ekranı (/login)"] --> B{"Argon2id + JWT Doğrulama"}
    B -- "Hatalı Bilgi / Pasif Hesap" --> A1["Genel Hata Mesajı (Stack Trace Yok)"] --> A
    B -- "Başarılı (OWNER / STAFF)" --> C["Ana Panel & Sabit Üst Hızlı Arama (Ctrl+K)"]

    C --> D["Arama Girişi: Son 4 Hane / İsim / D&P Kodu / Nota"]
    D --> E{"Müşteri Bulundu mu?"}

    E -- "Hayır" --> F["Hızlı Yeni Müşteri Formu (Ad, Telefon, Kanal, KVKK Onayı)"]
    F --> G["Müşteri Kartı (/customers/:id)"]

    E -- "Evet (Maskeli Liste)" --> G

    G --> G1["Müşteri Özeti: Son Alışveriş Tarihi, Koku Aileleri, Notalar, Maskeli Tel"]
    G --> G2["Geçmiş Sipariş Zaman Çizelgesi (Kod, 50cc/100cc, Hediye, Durum)"]

    G1 --> H["+ Yeni Sipariş Akışı (/orders/new)"]
    G2 -- "Tekrar Sipariş / Eksik Ürün Tamamlama" --> H

    H --> H1["D&P Kodu Ara (A2, C20) -> Cinsiyet (Kadın / Erkek-Unisex)"]
    H1 --> H2["Hacim (50cc / 100cc), Seri (Standart / Özel Kutulu) ve Adet Seç"]
    H2 --> H3{"Stok Yeterli mi?"}

    H3 -- "Evet" --> H4["Kalem Durumu: DELIVERED (Teslim Edildi)"]
    H3 -- "Hayır (Stok 0)" --> H5["Kalem Durumu: MISSING (Eksik Ürün İşaretle)"]

    H4 --> H6["Opsiyonel: Hediye Kutusu (is_gift + Kişi Notu), Kanal, İndirim, Ödeme Tipi"]
    H5 --> H6

    H6 --> I["Siparişi Kaydet (Tek Atomik Transaction)"]
    I --> J{"Siparişte MISSING Kalem Var mı?"}
    J -- "Hayır" --> K["Sipariş Durumu: COMPLETED · Stok Düşüldü · Son Alışveriş Güncellendi"]
    J -- "Evet" --> L["Sipariş Durumu: MISSING_ITEM · Eksik Ürün Listesine Düştü"]

    K --> G
    L --> G
```

### 5.2. Eksik Ürün → Tamamlandı ve KVKK Telefon Görüntüleme Yan Akışları

```mermaid
flowchart LR
    subgraph E1["Eksik Ürün Takip Akışı"]
        M1["Eksik Ürünler Listesi (MISSING_ITEM)"] --> M2["Tedarik Geldi / Müşteriye Ulaşıldı"]
        M2 --> M3["Kalemi 'Teslim Edildi' İşaretle"]
        M3 --> M4["Atomik Stok Düşümü + fulfilled_at Kaydı"]
        M4 --> M5{"Başka Eksik Kalem Var mı?"}
        M5 -- "Hayır" --> M6["Sipariş Durumu -> COMPLETED (Yeşil Rozet)"]
        M5 -- "Evet" --> M1
    end

    subgraph K1["KVKK Telefon Görüntüleme Akışı"]
        P1["Müşteri Kartı: 905 *** *** 5432"] --> P2["Personel 'Numarayı Göster' Tıklar"]
        P2 --> P3["Sunucu RBAC Kontrolü + audit_logs Kaydı"]
        P3 --> P4["Açık Numara Ekranda Gösterilir (Loga Yazılmaz)"]
        P4 --> P5["10 sn Sonra veya Sayfadan Çıkınca Otomatik Maskele"]
    end
```

---

## 6. Temel Bileşen Envanteri (shadcn/ui Eşleşmesi)

Frontend geliştiricisinin (`@efsaannn`) bu tasarım sistemini `apps/web` üzerinde doğrudan uygulayabilmesi için bileşen eşleşmesi:

| CRM Bileşeni | `shadcn/ui` Karşılığı | Önemli UX / Erişilebilirlik Kuralı |
| --- | --- | --- |
| Üst Hızlı Arama | `Command` (`cmdk`) + `Input` | `Ctrl+K` / `/` kısayolu; 150ms debounce; sonuçlarda maskeli telefon + son alışveriş tarihi |
| Koku Ailesi & Durum Rozetleri | `Badge` (özel varyantlar) | Bölüm 2.2 ve 2.3 HEX tokenları; `aria-label` ve ikon destekli |
| Müşteri & Sipariş Tabloları | `TanStack Table` + `Table` | `tabular-nums` fiyat/stok; satır yüksekliği `48px` (masaüstü) / `56px` (tablet) |
| Yeni Sipariş & Hızlı Müşteri | `Sheet` (tablet/kasa çekmecesi) + `Form` (`React Hook Form` + `Zod`) | `50cc`/`100cc` ve ödeme tipi için `ToggleGroup` (tek tık); hata mesajları `role="alert"` |
| Sipariş Zaman Çizelgesi | Özel `Timeline` + `Card` | En yeni üstte (`ordered_at DESC`); `is_gift` satırlarında hediye ikonu ve kişi notu |
| Onay Diyalogları (İptal / KVKK) | `AlertDialog` | Odak tuzağı (focus trap), `Esc` ile iptal, yıkıcı buton `#991B1B` / `#DC2626` |
| Bildirimler | `Sonner` (`Toast`) | `aria-live="polite"`, 4 sn görünürlük, ham API/stack trace metni asla gösterilmez |

---

## 7. AI-Öncelikli Tasarım ve Doğrudan Kodlama Kararı (Figma İptali)

> **Ekip Kararı:** Arayüz tasarımları ve prototipler yapay zekâ (Google Antigravity IDE) ile doğrudan `apps/web` (`Next.js 15 + Tailwind CSS v4 + shadcn/ui`) içinde çok daha hızlı ve hatasız üretildiği için **ayrı bir Figma bağlantı/prototip aşaması iptal edilmiştir**.

Bu dokümandaki renk belirteçleri (`@theme`), tipografi ölçeği, `shadcn/ui` bileşen eşleşmeleri ve kasa ergonomisi kuralları doğrudan aşağıdaki Frontend görevleri kapsamında kodlanır:

| Uygulama Modülü | Sorumlu | Görev | Durum |
| --- | --- | --- | --- |
| Tema Tokenları (`globals.css`), Giriş (`/login`) & Korumalı Dashboard Layout | Rabia Taşdemir (`@efsaannn`) | `#19` | `Tamamlandı` |
| D&P Parfüm Kataloğu (`/products`), Ortak CRM/Rozet Bileşenleri, Sistem Durumları & Tablet Ergonomisi | Zeynep Gülsoy (`@gulsoyzeynep13-wq`) | `#37` | `Aktif (Todo)` |
| Hızlı Arama (`Cmd/Ctrl+K`), Müşteri Sorgu Tablosu, Zaman Çizelgesi (`/customers`) & Yeni Sipariş (`/orders`) | Rabia Taşdemir (`@efsaannn`) | `#20` | `Aktif (Todo)` |
