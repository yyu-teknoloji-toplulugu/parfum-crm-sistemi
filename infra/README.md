# Altyapı (Docker Compose ve KVKK Uyumlu Yedekleme)

Bu klasör D&P Perfumum CRM sisteminin yerel geliştirme ve canlı dağıtım altyapı dosyalarını içerir.

## 1. Ortam Değişkenleri (`.env`)

1. Repo kök klasöründeki `.env.example` dosyasını kopyalayıp `.env` oluşturun:
   ```bash
   cp .env.example .env
   ```
2. `.env` içindeki `POSTGRES_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` ve `BACKUP_ENCRYPTION_PASSPHRASE` alanlarını güçlü rastgele değerlerle değiştirin.
3. **Güvenlik Kuralı:** `.env` dosyası `.gitignore` ile korunur ve **asla** GitHub'a yüklenmez.

## 2. PostgreSQL 17 Veritabanını Başlatma (Geliştirme)

Sadece PostgreSQL 17 konteynerini başlatmak için (ilk açılışta `pg_trgm`, `unaccent` ve `pgcrypto` eklentileri otomatik kurulur):

```bash
pnpm db:up
pnpm db:logs
```

Durdurmak için:

```bash
pnpm db:down
```

## 3. Tüm Sistemi Docker Üzerinden Çalıştırma (`db` + `api` + `web`)

```bash
pnpm docker:up
pnpm docker:down
```

## 4. KVKK Uyumlu Şifreli Yedekleme ve Geri Yükleme

Yedek dosyaları diske şifresiz yazılmadan doğrudan `gzip` + `AES-256-CBC (PBKDF2)` ile şifrelenir ve `backups/` klasörüne kaydedilir (`backups/` ve `*.enc` dosyaları `.gitignore` kapsamındadır, asla repoya eklenmez):

```bash
chmod +x infra/scripts/backup-db.sh infra/scripts/restore-db.sh
./infra/scripts/backup-db.sh
```

Geri yükleme:

```bash
./infra/scripts/restore-db.sh ./backups/parfum_crm_YYYYMMDDTHHMMSSZ.sql.gz.enc
```

Günlük otomatik yedekleme için örnek cron satırı (her gece 03:00):

```cron
0 3 * * * /path/to/parfum-crm-sistemi/infra/scripts/backup-db.sh >> /var/log/parfum-crm-backup.log 2>&1
```
