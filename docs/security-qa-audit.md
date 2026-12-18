# D&P Perfumum CRM — Sprint 1 Güvenlik Denetimi ve QA Doğrulama Planı

> **Sorumlu:** Barış Someroğlu (`@barissomeroglu10` — Siber Güvenlik & QA Tek Yetkilisi)  
> **İlgili Görevler:** `#7` (Tamamlandı) · `#21` (Devam Eden Sprint 1 Uçtan Uca Güvenlik & QA Denetimi)  
> **Referans Standartlar:** [`.antigravityrules`](../.antigravityrules) · [`docs/crm-database.md`](./crm-database.md) · [`docs/ci-pipeline.md`](./ci-pipeline.md)

---

## 1. Faz 1 Güvenlik & Mimari Denetim Raporu (Ana Branch Doğrulaması)

`main` branch'ine birleştirilen altyapı, veritabanı, CI/CD, UI/UX, kimlik doğrulama, Müşteri/Katalog CRUD API ve Web Auth paneli (`#3`, `#6`, `#10`, `#11`, `#12`, `#13`, `#14`, `#15`, `#16`, `#17`, `#19`) kod seviyesinde incelenmiş ve aşağıdaki güvenlik kontrolleri doğrulanmıştır:

| Güvenlik Alanı | Doğrulanan Dosya / Bileşen | Denetim Sonucu |
| --- | --- | --- |
| **Kimlik Doğrulama & Parola** | `apps/api/src/auth/password.service.ts`, `auth.service.ts` | **GEÇTİ** — OWASP `Argon2id` (`memoryCost: 19456`, `timeCost: 2`), bilinmeyen kullanıcıda zamanlama saldırısına karşı `burnVerificationTime`, tüm giriş hatalarında tek tip mesaj (`GENERIC_LOGIN_ERROR`). |
| **JWT & Refresh Token Rotasyonu** | `apps/api/src/auth/token.service.ts`, `refresh-cookie.service.ts` | **GEÇTİ** — `HS256` ve `issuer` sabitlenmiş; `typ: 'access' \| 'refresh'` ayrımı; `timingSafeEqual` SHA-256 doğrulaması; token çalınma/tekrar kullanımında oturum iptali + `AUTH_REFRESH_REUSE` audit kaydı; `HttpOnly; SameSite=Strict; path=/api/auth` cookie. |
| **Global Auth & RBAC** | `apps/api/src/app.module.ts`, `jwt-auth.guard.ts`, `roles.guard.ts` | **GEÇTİ** — Global `APP_GUARD` zinciri (`ThrottlerGuard` → `JwtAuthGuard` → `RolesGuard`). Her istekte DB'den `isActive` kontrolü ile pasif personel erişimi anında kesilir. |
| **Müşteri CRM & Katalog CRUD (`#17`)** | `apps/api/src/customers/*`, `apps/api/src/products/*` | **GEÇTİ** — Tüm `:id`/:variantId parametrelerinde `ParseUUIDPipe`, yalnızca parametreli `$queryRaw` + `escapeSqlLike`, varsayılan `maskPhone()`, `POST /customers/:id/reveal-phone` üzerinde `audit_logs`, KVKK anonimleştirme (`DELETE /customers/:id`) ve katalog yönetiminde `@Roles('OWNER')`. |
| **Web Auth & Korumalı Panel (`#19`)** | `apps/web/src/lib/api-client.ts`, `login/page.tsx`, `(dashboard)/layout.tsx` | **GEÇTİ** — `accessToken` yalnızca bellekte (`localStorage`/`sessionStorage` yok), `credentials: 'include'`, `dangerouslySetInnerHTML` yok. Ayrıca `.env.example` (`.../api`) uyumu için `API_BASE_URL` çift `/api/api` normalizasyonu eklendi. |
| **Girdi Doğrulama & Hata Maskeleme** | `apps/api/src/main.ts`, `http-exception.filter.ts`, `login.dto.ts` | **GEÇTİ** — `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, validationError: { target: false, value: false } })`; exception filter stack trace döndürmez ve loglara query string/PII yazmaz. |
| **Ortam & CORS Sıkılaştırması** | `apps/api/src/config/env.validation.ts`, `main.ts` | **GEÇTİ** — En az 32 karakterli ayrı access/refresh secret zorunluluğu, `production` ortamında placeholder secret reddi, wildcard (`*`) CORS yasağı, `trustProxy` varsayılan `false`. |
| **Veritabanı, Yedekleme & KVKK** | `apps/api/prisma/*`, `infra/scripts/*`, `docs/backup-and-restore.md` | **GEÇTİ** — Composite `(product_variant_id, product_id)` FK, `CHECK` kısıtları, `public.mask_phone()` ve `v_customers_masked`; atomik şifreli `AES-256-CBC` yedekleme + izole restore tatbikatı; `seed.ts` yalnızca sentetik `9050000xxxxx` verisi. |
| **CI/CD & Branch Protection** | `.github/workflows/ci.yml`, `.gitleaks.toml`, `.github/CODEOWNERS` | **GEÇTİ** — SHA-256 doğrulamalı Gitleaks taraması, `.env`/yedek dosya koruması, `main` üzerinde `CI Pipeline Gate` + 1 CODEOWNER onayı zorunlu. |

### Otomatik Statik & Canlı Denetim Betiği
Geliştiriciler ve QA ekibi her PR öncesi veya canlı API açıkken şu komutu çalıştırabilir:

```bash
# Statik .antigravityrules & güvenlik taraması
pnpm --filter @parfum-crm/api security:audit

# Canlı API üzerinde çalışma zamanı 401/400/header doğrulaması (API ayaktayken)
pnpm --filter @parfum-crm/api security:audit -- --url=http://localhost:4000/api
```

---

## 2. Faz 2 Uçtan Uca QA ve Güvenlik Kabul Matrisi (`#17`, `#18`, `#19`, `#20` Sonrası)

Backend (`#17`, `#18`) ve Frontend (`#19`, `#20`) PR'ları tamamlandığında `#21` kapanış onayı için aşağıdaki testler koşulacaktır:

1. **Yetkisiz Erişim (`401 Unauthorized`):**
   - Token olmadan `GET /api/customers`, `POST /api/orders`, `GET /api/orders/search`, `GET /api/products` isteklerinin tamamı `401` dönmelidir.
   - Süresi dolmuş veya değiştirilmiş Bearer token ile `401` dönmelidir.
2. **RBAC Rol Sınırı (`403 Forbidden`):**
   - `STAFF` token'ı ile `OWNER`-only işlemler (ürün fiyat/stok düzenleme, sipariş iptal/iade, KVKK anonimleştirme, personel/audit log ekranları) `403 Forbidden` dönmelidir.
3. **IDOR (Insecure Direct Object Reference) Testi:**
   - Geçersiz veya yetki dışı UUID/ID parametrelerinde bilgi sızdırılmamalı; tutarlı `404`/`403` yanıtı ve doğrulama hatası dönmelidir.
4. **SQL Injection & Girdi Doğrulama:**
   - `GET /api/orders/search?q=' OR '1'='1` ve benzeri payload'lar parametreli Prisma sorgularında yalnızca güvenli boş sonuç veya `400 Bad Request` üretmeli; 500 veya SQL hatası dönmemelidir.
5. **KVKK Telefon Maskeleme & Log Sızıntısı:**
   - Liste/arama yanıtlarında telefonlar maskeli dönmeli; açık telefon görüntüleme işlemi `audit_logs` (`CUSTOMER_UNMASK_PHONE`) kaydı üretmeli; API konsol/dosya loglarında açık telefon, e-posta veya parola bulunmamalıdır.
6. **D&P Perfumum Gerçek Kasa QA Senaryoları (Diyar Türlü ile):**
   - Telefon son 4 hane ile müşteri zaman çizelgesi (`<10 ms`), `U-`/55cc/100cc ürün seçimi, stok `0` iken `MISSING_ITEM` kaydı ve sonradan `DELIVERED` -> `COMPLETED` geçişi, `is_gift` kaleminin kişisel koku profilini etkilememesi doğrulanır.
