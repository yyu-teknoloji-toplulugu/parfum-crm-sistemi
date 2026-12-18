# D&P Perfumum — Müşteri Yönetimi (CRM) ve Geçmiş Sipariş Sorgulama Sistemi

Van Yüzüncü Yıl Üniversitesi (YYÜ) Teknoloji Topluluğu Yazılım Geliştirme Komitesi tarafından geliştirilen; **D&P Perfumum** dükkanının gerçek müşteri ve satış operasyonlarında kullanılmak üzere tasarlanmış, yüksek performanslı ve KVKK uyumlu CRM & Geçmiş Sipariş Sorgulama sistemidir.

---

## Proje Amacı ve Temel Modüller

Dükkana gelen veya telefonla/mesajla sipariş veren gerçek müşterilerin geçmişte hangi D&P parfüm kodlarını, hangi koku notalarını ve hangi mililitre (`ml`) seçeneklerini ne zaman satın aldıklarını **milisaniyeler içinde** sorgulayarak müşteri sadakatini ve doğru ürün önerisini veri tabanlı hale getirmek hedeflenir. Sistem için gerekli tüm dükkan kuralları, koku notaları ve gerçek sorgu senaryoları Ürün Sahibi **Diyar Türlü**'den alınmaktadır.

- **Personel Girişi ve RBAC Yetkilendirme:** Argon2id + JWT tabanlı güvenli giriş; `OWNER` (Dükkan Sahibi) ve `STAFF` (Kasa/Satış Personeli) rolleri.
- **Müşteri Yönetimi (CRM):** Müşteri adı, telefon numarası, koku tercihleri ve özel notların KVKK ilkelerine uygun kaydı ve güncellenmesi.
- **Ürün ve Koku Kataloğu:** D&P parfüm kodları/adları, koku aileleri (odunsu, çiçeksi, oryantal, ferah vb.), üst/orta/baz notalar, `ml` varyantları ve stok/fiyat bilgileri.
- **Hızlı Sipariş Kayıt Ekranı:** Kasada veya telefonla satış anında yeni siparişin tek ekrandan hızlıca sisteme işlenmesi.
- **Gelişmiş Geçmiş Sipariş Sorgulama Motoru:** Kısmi telefon/ad aramasıyla müşteri zaman çizelgesi (`timeline`), parfüm kodu veya koku notasına göre müşteri listeleme, tarih aralığı ve alışveriş sıklığı filtreleme.

---

## Onaylanan Teknoloji Yığını (Technology Stack)

Sektör standartlarının üzerinde hız, uçtan uca tip güvenliği (`end-to-end type safety`) ve kurumsal güvenlik için aşağıdaki mimari seçilmiştir (detaylar için bkz. [`docs/architecture-and-stack.md`](./docs/architecture-and-stack.md)):

| Katman | Teknoloji Seçimi | Seçim Gerekçesi |
| --- | --- | --- |
| **Monorepo** | `pnpm` Workspaces + `Turborepo` | Frontend (`apps/web`), Backend (`apps/api`) ve ortak şemalar (`packages/shared`) arasında tek komutla çalışma ve tip paylaşımı |
| **Frontend (Kasa Paneli)** | **Next.js 15 (App Router)** + React 19 + TypeScript + **Tailwind CSS v4** + **shadcn/ui** + **TanStack Table & Query** + Zod | Tablet/masaüstü kasada sıfır gecikme hissi, klavye kısayollu (`Cmd/Ctrl + K`) anlık arama, sıkı form doğrulama |
| **Backend & API** | **NestJS (Fastify Adapter)** + TypeScript + **Prisma ORM** + Zod/DTO + **Swagger (OpenAPI)** + Helmet + Throttler | Modüler kurumsal mimari, otomatik API sözleşmesi (`/api/docs`), rate limiting ve katmanlı güvenlik |
| **Auth & Güvenlik** | **Argon2id** + Short-Lived **JWT** + HttpOnly Refresh Token + **RBAC Guards** | OWASP standartlarında parola güvenliği, IDOR ve yetkisiz erişim koruması |
| **Veritabanı** | **PostgreSQL 17** (`pg_trgm` + `unaccent` eklentileri) | ACID veri bütünlüğü, Türkçe karakter duyarsız ve kısmi telefon/kod aramalarında `<10ms` sorgu hızı |
| **DevOps & CI/CD** | **Docker & Docker Compose** + **GitHub Actions** + Otomatik Şifreli `pg_dump` | Her bilgisayarda birebir aynı ortam, her PR'da otomatik lint/typecheck/build/secret taraması ve düzenli KVKK uyumlu yedekleme |

---

## Proje Ekibi ve Görev Dağılımı

| Rol | Sorumlu | GitHub | Görev Kapsamı |
| --- | --- | --- | --- |
| **Proje Lideri, Siber Güvenlik & QA Tek Yetkilisi** | Barış Someroğlu | `@barissomeroglu10` | Koordinasyon, mimari onay, GitHub yönetimi, PR/CODEOWNER onayları, KVKK/RBAC/SQLi güvenlik ve QA denetimi |
| **Ürün Sahibi (PO) & İş/Veri Analisti** | Diyar Türlü | `@Diyarturlu` | D&P Perfumum gerçek iş kuralları, koku notası sınıflandırmaları, başlangıç veri/katalog seti ve sorgu senaryoları |
| **Veritabanı Mimarı** | Serhat Pulat | `@srhatplt0` | PostgreSQL 17 + Prisma şeması, `pg_trgm`/`unaccent` indeksleme, seed scriptleri ve sorgu optimizasyonu |
| **Backend & API Geliştiricisi** | Veysel Avcı | `@avciveysell` | Argon2id/JWT/RBAC Auth, müşteri/katalog CRUD, atomik sipariş kaydı, gelişmiş arama API ve Swagger sözleşmesi |
| **Frontend Geliştiricisi (Müşteri & Sipariş Akışları)** | Rabia Taşdemir | `@efsaannn` | Next.js 15 kasa/yönetim paneli, korumalı oturum, filtrelenebilir sorgulama tabloları, zaman çizelgesi ve sipariş formu |
| **Frontend & Tasarım Mühendisi (UI Engineering)** | Zeynep Gülsoy | `@gulsoyzeynep13-wq` | AI destekli doğrudan Next.js/Tailwind v4 arayüz kodlama; D&P Parfüm Kataloğu ekranı, ortak CRM/rozet bileşenleri, sistem durumları ve tablet/erişilebilirlik ergonomisi |
| **DevOps, Sunucu & Deployment** | Bulut Sarıtaş | `@bulutsrttt` | Monorepo + Docker Compose kurulumu, GitHub Actions CI/CD, otomatik `pg_dump` yedekleme ve canlı dağıtım |

---

## Yeni Başlayanlar İçin Kurulum ve Çalışma Rehberi

Ekibimize yeni katılan arkadaşlarımız için Google Antigravity IDE kurulumundan Google AI Pro hesap bağlamaya, Git/GitHub PR akışına kadar tüm adımlar [`ANTIGRAVITY_EKIP_REHBERI.txt`](./ANTIGRAVITY_EKIP_REHBERI.txt) dosyasında adım adım anlatılmıştır.

---

## Çalışma Akışı ve Git/Güvenlik Kuralları

Tüm görevler organizasyonun 1 numaralı Master Board panosu üzerinden takip edilir:

`Backlog` → `Todo` → `Üzerinde çalışılanlar` → `In Review (PR)` → `Done`

1. `main` branch'ine doğrudan push yapılmaz; tüm geliştirmeler `feat/<ozellik-adi>` veya `fix/<hata-adi>` branch'lerinde yürütülür.
2. Açılan her Pull Request açıklamasında ilgili issue referansı (`Closes #<issue_no>`) yer alır.
3. Tüm PR'lar `.github/CODEOWNERS` kapsamında `@barissomeroglu10` inceleme ve güvenlik onayından sonra `main` branch'ine birleştirilir.
4. Tüm geliştirme süreçlerinde [`.antigravityrules`](./.antigravityrules) dosyasında tanımlı KVKK, RBAC, SQL Injection ve kod standartlarına uyulması zorunludur.
