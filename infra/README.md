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

## 4. KVKK Uyumlu Otomatik Şifreli Yedekleme ve Güvenli Geri Yükleme

Yedek dosyaları diske şifresiz yazılmadan doğrudan `pg_dump` → `gzip -9` → `AES-256-CBC (PBKDF2, 600.000 iterasyon)` boru hattı ile şifrelenir, `.sha256` bütünlük özeti üretilir ve `backups/` klasörüne `chmod 600` ile kaydedilir (`backups/`, `*.enc` ve `*.sql.gz.enc.sha256` dosyaları `.gitignore` kapsamındadır, asla repoya eklenmez).

> Detaylı felaket kurtarma runbook'u, 3-2-1 stratejisi, anahtar yönetimi ve KVKK Madde 7 prosedürü için bkz. [`docs/backup-and-restore.md`](../docs/backup-and-restore.md).

### Manuel Yedekleme, Doğrulama ve Geri Yükleme

```bash
chmod 750 infra/scripts/backup-db.sh infra/scripts/verify-backup.sh infra/scripts/restore-db.sh

# 1. Şifreli yedek alma (atomik yazma + SHA-256 + otomatik akış doğrulaması)
./infra/scripts/backup-db.sh

# 2. Yedek doğrulama (hızlı akış testi ve geçici DB'de tam restore tatbikatı)
./infra/scripts/verify-backup.sh --require-checksum ./backups/parfum_crm_YYYYMMDDTHHMMSSZ.sql.gz.enc
./infra/scripts/verify-backup.sh --require-checksum --full ./backups/parfum_crm_YYYYMMDDTHHMMSSZ.sql.gz.enc

# 3. Güvenli geri yükleme (ön doğrulama + çift onay + otomatik pre-restore emniyet yedeği)
./infra/scripts/restore-db.sh --require-checksum ./backups/parfum_crm_YYYYMMDDTHHMMSSZ.sql.gz.enc
```

### Otomatik Günlük Yedekleme Seçenekleri

- **Seçenek A — Docker Compose `backup` Profili (`profiles: ["backup"]`):**
  ```bash
  pnpm docker:backup:up
  pnpm docker:backup:logs
  pnpm docker:backup:down
  ```
- **Seçenek B — Linux `systemd` Timer (Önerilen Host Kurulumu):**
  [`infra/systemd/parfum-crm-backup.service`](./systemd/parfum-crm-backup.service) ve [`infra/systemd/parfum-crm-backup.timer`](./systemd/parfum-crm-backup.timer) şablonlarını `/etc/systemd/system/` altına kopyalayıp etkinleştirin.
- **Seçenek C — Klasik `cron`:**
  [`infra/cron/parfum-crm-backup.cron`](./cron/parfum-crm-backup.cron) şablonunu kullanın.
