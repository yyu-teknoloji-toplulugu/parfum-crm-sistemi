# D&P Perfumum CRM — Mimari ve Teknoloji Yığını Karar Dokümanı

## 1. Sistem Gereksinimleri ve Tasarım Hedefleri
- **Gerçek Dükkan Operasyonu:** Van şehir merkezindeki D&P Perfumum dükkanında hem kasa bilgisayarı hem tablet üzerinden saniyeler içinde arama ve sipariş girişi.
- **Milisaniye Altında Arama:** Binlerce müşteri ve sipariş kaydı içinde kısmi telefon (`...5432`), Türkçe karakterli isim (`Oğuz` / `oguz`), D&P parfüm kodu (`A-12`) ve koku notası (`oud`, `vanilya`, `sedir`) aramalarının `<10ms` içinde yanıtlanması.
- **KVKK ve Kurumsal Güvenlik:** Gerçek müşteri verileri için rol bazlı erişim kontrolü (RBAC), IDOR koruması, parametreli ORM sorguları, parola için Argon2id, HttpOnly cookie refresh akışı ve şifreli günlük yedekleme.

## 2. Monorepo Klasör Yapısı (`pnpm` + `Turborepo`)

```text
parfum-crm-sistemi/
├── apps/
│   ├── web/                  # Next.js 15 (App Router), React 19, Tailwind v4, shadcn/ui
│   └── api/                  # NestJS (Fastify), Prisma ORM, Swagger, Argon2id + JWT
├── packages/
│   └── shared/               # Ortak Zod şemaları, TypeScript tipleri, koku/rol sabitleri
├── docs/                     # İş kuralları, DB şeması, wireframe ve yedekleme dokümanları
├── infra/                    # Docker Compose, backup scriptleri
├── .github/workflows/        # CI pipeline (lint, typecheck, prisma validate, build, secret scan)
├── .antigravityrules        # Zorunlu güvenlik, KVKK ve kodlama kuralları
└── .env.example              # Örnek ortam değişkenleri (gizli anahtar içermez)
```

## 3. Veritabanı Mimarisi (PostgreSQL 17 + Prisma)
- **Temel Tablolar:** `users`, `customers`, `products`, `product_variants`, `orders`, `order_items`, `audit_logs`
- **Eklentiler ve İndeksler:**
  - `pg_trgm`: Telefon ve ad/kod üzerinde `GIN` trigram indeksleri ile hızlı `ILIKE '%...%'` aramaları.
  - `unaccent`: Türkçe karakter (`ğ, ü, ş, ı, ö, ç`) duyarsız arama desteği.
  - B-Tree Composite İndeksler: `(customer_id, created_at DESC)` ile müşteri sipariş zaman çizelgesi; `(product_id)` ve koku notaları için `GIN` dizin/JSONB indeksleri.

## 4. Güvenlik Katmanları
1. **Kimlik Doğrulama:** `Argon2id` parola özeti + `15dk` JWT Access Token + `HttpOnly; SameSite=Strict` Refresh Token.
2. **Yetkilendirme:** `@Roles('OWNER', 'STAFF')` NestJS RBAC Guard; kritik yönetim/dışa aktarım/yedek işlemleri yalnızca `OWNER` rolüne açıktır.
3. **Girdi Doğrulama & SQLi:** Tüm DTO'lar `Zod` ile doğrulanır; ham SQL string birleştirme yasaktır.
4. **KVKK & Loglama:** Telefon numarası ve müşteri adları konsol/hata loglarına yazılmaz; üretim ortamında stack trace gizlenir.
