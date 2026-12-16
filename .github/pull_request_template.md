## İlgili Görev (Issue)
<!-- Otomatik kapanması için "Closes #<issue_no>" formatında (arada boşlukla) yazın -->
Closes #

## Yapılan Değişiklikler
- 

## KVKK, Güvenlik ve Kalite Kontrol Listesi (`.antigravityrules`)
- [ ] Kod içinde sabitlenmiş parola, token, JWT secret veya veritabanı bağlantı adresi YOK.
- [ ] Gerçek D&P Perfumum müşteri ad-soyad veya telefon verisi repoya/seed'e eklenmedi (yalnızca anonim/sentetik veri).
- [ ] Tüm API uç noktaları kimlik doğrulama (`JwtAuthGuard`) ve rol kontrolü (`@Roles(...)` / `RolesGuard`) altında; IDOR kontrolü yapıldı.
- [ ] Veritabanı sorgularında ham SQL birleştirme yok; yalnızca Prisma veya parametreli sorgular kullanıldı.
- [ ] Hata yanıtlarında stack trace/SQL detayı ve loglarda müşteri telefon/parola PII'ı yer almıyor.
- [ ] Yerelde kontroller geçti (`pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm prisma:validate`).
