# Parfüm Dükkanı Müşteri Yönetimi (CRM) ve Geçmiş Sipariş Sorgulama Sistemi

Van Yüzüncü Yıl Üniversitesi (YYÜ) Teknoloji Topluluğu Yazılım Geliştirme Komitesi tarafından geliştirilen; bir parfüm dükkanının günlük satış operasyonlarında müşteri ilişkilerini yönetmek ve geçmiş siparişleri saniyeler içinde sorgulamak için tasarlanmış CRM projesidir.

## Proje Amacı ve Temel Modüller

Dükkana gelen veya telefonla/mesajla sipariş veren müşterilerin geçmişte hangi parfümleri, koku notalarını ve mililitre (`ml`) seçeneklerini ne zaman satın aldıklarını hızlıca sorgulayarak müşteri sadakatini ve veri tabanlı ürün önerisini güçlendirmek hedeflenir.

- **Personel Girişi ve RBAC Yetkilendirme:** Yalnızca yetkili dükkan sahibi ve satış personelinin erişebileceği güvenli kimlik doğrulama ve rol bazlı yetkilendirme.
- **Müşteri Yönetimi (CRM):** Müşteri adı, telefon numarası, koku tercihleri ve özel notların güvenli kaydı ve güncellenmesi.
- **Ürün ve Koku Kataloğu:** Parfüm kodları/adları, koku aileleri (odunsu, çiçeksi, oryantal, ferah vb.), `ml` seçenekleri ve stok/fiyat bilgileri.
- **Hızlı Sipariş Kayıt Ekranı:** Kasada veya satış anında yeni siparişlerin hızlıca sisteme işlenmesi.
- **Gelişmiş Geçmiş Sipariş Sorgulama Motoru:** Ad/telefon ile müşteri zaman çizelgesi, parfüm/koku notası bazlı müşteri listeleme, tarih aralığı ve alışveriş sıklığı filtreleme.

## Proje Ekibi ve Görev Dağılımı

| Rol | Sorumlu | Görev Kapsamı |
| --- | --- | --- |
| **Proje Lideri, Siber Güvenlik & QA Tek Yetkilisi** | Barış Someroğlu (`@barissomeroglu10`) | Koordinasyon, mimari onay, GitHub yönetimi, PR/CODEOWNER onayları, KVKK/RBAC/SQLi güvenlik ve QA denetimi |
| **Ürün Sahibi (PO) & İş/Veri Analisti** | Diyar Türlü | Gerçek dükkan iş kuralları, koku notası sınıflandırmaları ve öncelikli sorgu senaryoları |
| **Veritabanı Mimarı** | Pulat Alemdar | İlişkisel veritabanı şeması, indeksleme stratejisi ve sorgu optimizasyonu |
| **Backend & API Geliştiricisi** | Veysel Avcı (`@avciveysell`) | Kimlik doğrulama (Auth), RBAC, müşteri/sipariş CRUD ve gelişmiş arama API servisleri |
| **Frontend Geliştiricisi** | Rabia Taşdemir | Kasa ve yönetim paneli arayüzleri, sorgulama tabloları ve sipariş kayıt formları |
| **UI / UX Tasarımcısı** | Zeynep Gülsoy | Yüksek okunabilirlikli yönetim paneli wireframe ve arayüz tasarımları |
| **DevOps, Sunucu & Deployment** | Bulut Sarıtaş (`@bulutsrttt`) | CI/CD süreçleri, Docker yapılandırması, otomatik veritabanı yedekleme ve canlı dağıtım |

## Çalışma Akışı ve Git Kuralları

Tüm görevler organizasyonun 1 numaralı Master Board panosu üzerinden takip edilir:

`Backlog` → `Todo` → `In Progress` → `In Review (PR)` → `Done`

1. `main` branch'ine doğrudan push yapılmaz; tüm geliştirmeler `feat/<ozellik-adi>` veya `fix/<hata-adi>` branch'lerinde yürütülür.
2. Açılan her Pull Request açıklamasında ilgili issue referansı (`Closes #<issue_no>`) yer alır.
3. Tüm PR'lar `.github/CODEOWNERS` kapsamında `@barissomeroglu10` inceleme ve güvenlik onayından sonra `main` branch'ine birleştirilir.
4. Tüm geliştirme süreçlerinde [`.antigravityrules`](./.antigravityrules) dosyasında tanımlı KVKK, RBAC, SQL Injection ve kod standartlarına uyulması zorunludur.
