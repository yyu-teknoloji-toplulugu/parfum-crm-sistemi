# D&P Perfumum CRM — Otomatik Günlük PostgreSQL Yedekleme ve Güvenli Geri Yükleme (Restore) Dokümanı

Bu doküman, gerçek müşteri verisi (ad-soyad, telefon numarası, geçmiş sipariş kayıtları) işleyen **D&P Perfumum CRM** sisteminin PostgreSQL 17 veritabanı için **KVKK (6698 sayılı Kanun)** ve [`.antigravityrules`](../.antigravityrules) uyumlu otomatik günlük yedekleme (`pg_dump`), şifreleme, doğrulama ve güvenli geri yükleme (**Disaster Recovery / Restore Runbook**) süreçlerini tanımlar.

---

## 1. Güvenlik ve KVKK İlkeleri

Yedekleme altyapısı aşağıdaki zorunlu kuralları teknik olarak uygular:

1. **Diske Sıfır Şifresiz (Plaintext) Yazım:** Yedek akışı hiçbir aşamada diske şifresiz `.sql` veya `.sql.gz` dosyası yazmaz. Boru hattı bellekte kesintisiz çalışır:
   ```text
   pg_dump (--format=plain --encoding=UTF8 --no-owner --no-privileges)
     -> gzip -9
     -> openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_ENCRYPTION_PASSPHRASE
     -> parfum_crm_<TIMESTAMP>.sql.gz.enc (chmod 600)
   ```
2. **Sıkı Dosya İzinleri (`umask 077`):** Yedek klasörü `700`, üretilen şifreli yedek ve `.sha256` özet dosyaları `600` (yalnızca dosya sahibi okuyabilir/yazabilir) izniyle oluşturulur.
3. **Atomik Yazma ve Hata Temizliği:** Yedek önce `.tmp.<PID>` geçici dosyasına yazılır; hata veya kesinti (`INT`/`TERM`) anında `trap` ile silinir. Yalnızca boru hattı hatasız bittiğinde atomik `mv` ile nihai adına taşınır.
4. **Bütünlük ve Akış Doğrulaması:** Her yedekle birlikte bir `.sha256` özet dosyası üretilir ve `BACKUP_VERIFY_AFTER_CREATE=true` (varsayılan) iken yedek alınır alınmaz SHA-256 + `openssl enc -d | gzip -t` doğrulamasından geçirilir.
5. **Parola ve PII Sızıntı Koruması:**
   - Şifreleme parolası komut satırı argümanı olarak değil (`ps aux` sızıntısını önlemek için) yalnızca ortam değişkeniyle (`env:BACKUP_ENCRYPTION_PASSPHRASE`) okunur.
   - `.env.example` içindeki örnek yer tutucu veya 16 karakterden kısa parolalarla yedek alma işlemi script tarafından reddedilir.
   - Geri yükleme sessiz modda (`psql -q`) çalışır; log çıktılarına asla müşteri adı, telefon numarası, SQL verisi veya şifre yazılmaz.
6. **Repository Koruması:** `backups/`, `*.enc`, `*.dump`, `*.sql.gz`, `*.sql.bak` ve `*.sql.gz.enc.sha256` dosyaları [`.gitignore`](../.gitignore) ve GitHub Actions `Secret Scan & KVKK Guard` kapısı ile Git takibinden kesin olarak dışlanır.

---

## 2. Altyapı Dosya Haritası

| Dosya | Sorumluluk |
| --- | --- |
| [`infra/scripts/lib/backup-common.sh`](../infra/scripts/lib/backup-common.sh) | Ortak yardımcı katman: `.env` yükleme, katı değişken/parola doğrulama, eşzamanlı çalışma kilidi, SHA-256, `docker`/`direct` çalışma modu soyutlaması |
| [`infra/scripts/backup-db.sh`](../infra/scripts/backup-db.sh) | KVKK uyumlu şifreli günlük/manuel `pg_dump` yedekleme, atomik yazma, `.sha256` üretimi ve saklama süresi (retention) temizliği |
| [`infra/scripts/verify-backup.sh`](../infra/scripts/verify-backup.sh) | Yedek bütünlük doğrulama (hızlı akış testi + `--full` ile geçici test veritabanına izole restore tatbikatı) |
| [`infra/scripts/restore-db.sh`](../infra/scripts/restore-db.sh) | Ön doğrulamalı, çift onaylı, otomatik `pre-restore` emniyet yedekli, temiz şemalı güvenli geri yükleme |
| [`infra/docker/backup/Dockerfile`](../infra/docker/backup/Dockerfile) | `postgres:17-alpine` tabanlı (sunucu ile 1:1 `pg_dump` sürümü) otomatik yedekleme konteyner imajı |
| [`infra/docker/backup/entrypoint.sh`](../infra/docker/backup/entrypoint.sh) | Docker `backup` profilinin başlangıç doğrulaması ve `crond` zamanlayıcı giriş noktası |
| [`infra/docker/backup/run-scheduled-backup.sh`](../infra/docker/backup/run-scheduled-backup.sh) | `crond` görevine parolaları diske yazmadan yalnızca `/proc/1/environ` allowlist üzerinden aktaran güvenli sarmalayıcı |
| [`infra/docker-compose.yml`](../infra/docker-compose.yml) | Opsiyonel `profiles: ["backup"]` otomatik yedekleme servisi (`parfum-crm-backup`) |
| [`infra/systemd/parfum-crm-backup.service`](../infra/systemd/parfum-crm-backup.service) | Host tabanlı Linux `systemd` tek seferlik yedekleme servisi şablonu |
| [`infra/systemd/parfum-crm-backup.timer`](../infra/systemd/parfum-crm-backup.timer) | Her gece `03:00` (`Persistent=true`) çalışan `systemd` zamanlayıcı şablonu |
| [`infra/cron/parfum-crm-backup.cron`](../infra/cron/parfum-crm-backup.cron) | Klasik Linux `cron` zamanlama şablonu |

---

## 3. Ortam Değişkenleri ve Anahtar Yönetimi (`.env`)

### 3.1. Güçlü Şifreleme Parolası Üretme

Üretim ortamında **en az 32 karakterlik** yüksek entropili rastgele bir parola üretip `.env` içindeki `BACKUP_ENCRYPTION_PASSPHRASE` alanına yazın:

```bash
openssl rand -base64 48
```

### 3.2. Yedekleme Değişkenleri Tablosu

| Değişken | Varsayılan | Açıklama |
| --- | --- | --- |
| `BACKUP_DIR` | `./backups` | Host scriptlerinin yedekleri yazacağı klasör (göreceli yollar repo köküne bağlanır) |
| `BACKUP_HOST_DIR` | `../backups` | Docker `backup` profili için host bind-mount klasörü (`infra/docker-compose.yml`'e göre göreceli veya mutlak yol, örn. `/var/backups/parfum-crm`) |
| `BACKUP_RETENTION_DAYS` | `30` | Eski yedeklerin ve `.sha256` özetlerinin otomatik temizlenme süresi (pozitif tam sayı, gün) |
| `BACKUP_TZ` | `Europe/Istanbul` | Docker `backup` profilinin zaman dilimi |
| `BACKUP_CRON_SCHEDULE` | `"0 3 * * *"` | Docker `backup` profili için 5 alanlı cron ifadesi (`.env` içinde çift tırnakla yazılmalıdır) |
| `BACKUP_VERIFY_AFTER_CREATE` | `true` | Her yedekten hemen sonra SHA-256 + şifre çözme/gzip akış testi uygular |
| `BACKUP_RUN_ON_START` | `false` | `true` yapılırsa Docker `backup` konteyneri ayağa kalkar kalkmaz anında bir yedek alır |
| `BACKUP_ENCRYPTION_PASSPHRASE` | *(zorunlu)* | AES-256-CBC (PBKDF2) şifreleme anahtarı (en az 16, üretimde en az 32 karakter) |

### 3.3. Anahtar Yönetimi Kuralları (Kritik)

- **Ayrı Saklama İlkesi:** `BACKUP_ENCRYPTION_PASSPHRASE` parolası, yedek dosyalarıyla **aynı diskte veya aynı bulut klasöründe asla saklanmaz**. Yalnızca dükkan sahibinin (`OWNER`) ve yetkili DevOps sorumlusunun erişebildiği bir parola kasasında (örn. Bitwarden/1Password veya fiziksel mühürlü kasa) ayrıca tutulur.
- **Anahtar Kaybı Riski:** Bu parola kaybedilirse `.sql.gz.enc` yedekleri teknik olarak **geri çözülemez**.
- **Anahtar Rotasyonu:** Personel/sorumlu değişikliği veya şüpheli sızıntı durumunda parola derhal yenilenir; eski parolayla alınmış son yedekler güvenli şekilde geri yükleme testinden geçirildikten sonra yeni parolayla taze yedek alınır ve saklama süresi dolan eski yedekler temizlenir.

---

## 4. Otomatik Günlük Yedekleme Kurulumu

Ortamınıza göre aşağıdaki **3 yöntemden yalnızca birini** aktif edin (aynı anda hem Docker `backup` profili hem host `systemd`/`cron` çalıştırmayın; aksi halde gereksiz çift yedek alınır):

| Yöntem | Ne Zaman Tercih Edilir? | Avantaj |
| --- | --- | --- |
| **Seçenek A: Docker `backup` Profili** | Her şeyi `docker compose` ile tek pakette taşımak istediğinizde | Host'a ek `cron`/`systemd` kurulumu gerektirmez, `postgres:17-alpine` sürümü garantilidir |
| **Seçenek B: Linux `systemd` Timer** *(Önerilen Host)* | Canlı Ubuntu/Debian sunucularda | `Persistent=true` ile sunucu gece kapalıysa açılışta kaçırılan yedeği tamamlar, `journalctl` ile merkezi log tutar |
| **Seçenek C: Klasik `cron`** | `systemd` olmayan hafif Linux sistemlerde | Evrensel ve minimal kurulum |

### Seçenek A — Docker Compose `backup` Profili (`profiles: ["backup"]`)

1. `.env` içinde güçlü `BACKUP_ENCRYPTION_PASSPHRASE` tanımlayın ve isterseniz `BACKUP_HOST_DIR=/var/backups/parfum-crm` ayarlayın.
2. Yalnızca veritabanı + otomatik yedekleme servisini başlatmak için:
   ```bash
   pnpm docker:backup:up
   ```
   Veya tüm canlı sistemi (`db` + `api` + `web` + `backup`) birlikte başlatmak için:
   ```bash
   docker compose -f infra/docker-compose.yml --env-file .env --profile full --profile backup up -d --build
   ```
3. Servis sağlığını ve loglarını izleyin:
   ```bash
   pnpm docker:backup:logs
   docker ps --filter "name=parfum-crm-backup"
   ```
4. İsteğe bağlı anlık manuel yedek tetikleme (konteyner içinden):
   ```bash
   docker exec parfum-crm-backup /opt/parfum-crm/infra/scripts/backup-db.sh --label manual
   ```

### Seçenek B — Linux `systemd` Timer (Host Tabanlı Önerilen)

```bash
# 1. Scriptlere çalıştırma izni verin
chmod 750 infra/scripts/backup-db.sh infra/scripts/verify-backup.sh infra/scripts/restore-db.sh

# 2. Servis ve timer birimlerini kopyalayın (kurulum yolu ve kullanıcı adını sunucunuza göre düzenleyin)
sudo cp infra/systemd/parfum-crm-backup.service /etc/systemd/system/
sudo cp infra/systemd/parfum-crm-backup.timer /etc/systemd/system/
sudo nano /etc/systemd/system/parfum-crm-backup.service

# 3. Zamanlayıcıyı etkinleştirin
sudo systemctl daemon-reload
sudo systemctl enable --now parfum-crm-backup.timer

# 4. Durumu ve sıradaki çalışma zamanını doğrulayın
systemctl list-timers --all | grep parfum-crm-backup

# 5. Tek seferlik anında test çalıştırması ve log incelemesi
sudo systemctl start parfum-crm-backup.service
sudo journalctl -u parfum-crm-backup.service -n 50 --no-pager
```

### Seçenek C — Klasik `cron` + `logrotate`

1. [`infra/cron/parfum-crm-backup.cron`](../infra/cron/parfum-crm-backup.cron) içindeki `/opt/parfum-crm-sistemi` yolunu sunucunuzdaki gerçek yolla değiştirip `crontab -e` içine ekleyin:
   ```cron
   SHELL=/bin/bash
   PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
   CRON_TZ=Europe/Istanbul
   0 3 * * * /opt/parfum-crm-sistemi/infra/scripts/backup-db.sh >> /var/log/parfum-crm-backup.log 2>&1
   ```
2. Log dosyasının sınırsız büyümesini önlemek için `/etc/logrotate.d/parfum-crm-backup` dosyası oluşturun:
   ```text
   /var/log/parfum-crm-backup.log {
       weekly
       rotate 8
       compress
       missingok
       notifempty
       create 0640 root adm
   }
   ```

> **Windows Geliştirici Ortamı Notu:** Windows makinelerde host scriptleri **Git Bash** veya **WSL2** üzerinden çalıştırılır (`./infra/scripts/backup-db.sh`). Repo kökündeki [`.gitattributes`](../.gitattributes) dosyası tüm `.sh` scriptlerinin `LF` satır sonuyla korunmasını garanti eder.

---

## 5. 3-2-1 Yedekleme Stratejisi ve Dış Ortam (Off-Site) Kopyalama

Yalnızca sunucu yerel diskinde duran yedek, disk arızası veya fiziksel hırsızlık/yangın durumunda koruma sağlamaz. D&P Perfumum canlı ortamı için **3-2-1 kuralı** uygulanmalıdır:

- **3 Kopya:** Canlı PostgreSQL veritabanı + sunucu yerel şifreli yedek klasörü + dükkan/sunucu dışı uzak şifreli kopya.
- **2 Farklı Medya:** Sunucu SSD/NVMe diski + harici şifreli depolama (S3 uyumlu nesne depolama veya haftalık alınan şifreli harici disk).
- **1 Dış Ortam (Off-Site):** Sunucunun bulunduğu fiziksel konumun dışında tutulan kopya.

Dış ortama yalnızca **zaten AES-256 şifreli** `.sql.gz.enc` ve `.sha256` dosya çiftleri kopyalanır (ör. `rclone copy` veya `rsync`):

```bash
# Örnek: Şifreli yedeklerin uzak depolamaya aktarımı (parola ASLA bu hedefe kopyalanmaz)
rclone sync /var/backups/parfum-crm remote-encrypted-bucket:parfum-crm-backups \
  --include "parfum_crm_*.sql.gz.enc" \
  --include "parfum_crm_*.sql.gz.enc.sha256"
```

---

## 6. Yedek Doğrulama ve Periyodik Restore Tatbikatı (`verify-backup.sh`)

> *"Test edilmemiş bir yedek, yedek değildir."*

### 6.1. Hızlı Bütünlük ve Akış Doğrulaması (Diske Açmadan)

```bash
./infra/scripts/verify-backup.sh --require-checksum ./backups/parfum_crm_20261216T000000Z.sql.gz.enc
```

Bu komut `.sha256` özetini doğrular ve dosyayı bellekte `openssl enc -d | gzip -t` akışından geçirir; canlı veritabanına dokunmaz.

### 6.2. Tam İzole Restore Tatbikatı (`--full`)

Ayda **en az bir kez** (ve her büyük Prisma şema/migration değişikliği sonrasında) aşağıdaki tam restore tatbikatı uygulanmalıdır:

```bash
./infra/scripts/verify-backup.sh --require-checksum --full ./backups/parfum_crm_20261216T000000Z.sql.gz.enc
```

Bu işlem:
1. Canlı `parfum_crm_db` veritabanına **hiç dokunmadan** geçici bir `parfum_crm_verify_<TIMESTAMP>_<PID>` veritabanı oluşturur.
2. Yedeği geçici veritabanına `ON_ERROR_STOP=1` ile eksiksiz geri yükler.
3. `pg_trgm`, `unaccent`, `pgcrypto` eklentilerinin, tüm tabloların, `trg_products_sync_all_notes_normalized` trigger'ının, `v_customers_masked` görünümünün ve `_prisma_migrations` kayıtlarının eksiksiz olduğunu PII yazdırmadan doğrular.
4. İşlem bitiminde (hata olsa bile `trap` ile) geçici veritabanını tamamen siler.

---

## 7. Güvenli Geri Yükleme Prosedürü (Restore / Felaket Kurtarma Runbook)

> **Yetki Kuralı:** Canlı veritabanında geri yükleme işlemi yalnızca dükkan sahibi (**`OWNER`**) yazılı/sözlü onayı ile yetkili DevOps/Sistem Yöneticisi tarafından gerçekleştirilir.

### Adım 1 — Yazma Trafiğini Durdurun (Bakım Modu)

Geri yükleme sırasında yeni sipariş/müşteri kaydı gelerek veri tutarsızlığı veya bağlantı kilidi oluşmaması için API ve web konteynerlerini durdurun (`db` ayakta kalmalıdır):

```bash
docker compose -f infra/docker-compose.yml --env-file .env --profile full stop web api
```

### Adım 2 — Hedef Yedeği Seçin ve Restore Öncesi Doğrulayın

```bash
# Mevcut şifreli yedekleri tarih sırasıyla listeleyin
ls -lh ./backups/parfum_crm_*.sql.gz.enc

# Seçilen yedeği canlı veritabanına dokunmadan tam tatbikattan geçirin
./infra/scripts/verify-backup.sh --require-checksum --full ./backups/parfum_crm_YYYYMMDDTHHMMSSZ.sql.gz.enc
```

### Adım 3 — Güvenli Geri Yüklemeyi Başlatın

```bash
./infra/scripts/restore-db.sh --require-checksum ./backups/parfum_crm_YYYYMMDDTHHMMSSZ.sql.gz.enc
```

Script sırasıyla şu koruma katmanlarını uygular:
1. `.sha256` özetini ve AES-256-CBC + gzip bütünlüğünü doğrular.
2. Hedef veritabanı adını (`parfum_crm_db`) ve ardından büyük harflerle `EVET` onayını ister.
3. Mevcut veritabanının otomatik **`pre-restore` emniyet yedeğini** (`parfum_crm_pre-restore_<TIMESTAMP>.sql.gz.enc`) alır.
4. Hedef veritabanındaki diğer açık bağlantıları sonlandırır ve `public` şemasını temizleyip yeniden oluşturur.
5. Seçilen yedeği `psql -q -v ON_ERROR_STOP=1` ile sessiz modda geri yükler ve şema/eklenti/migration özetini basar.

### Adım 4 — Geri Yükleme Sonrası (Post-Restore) Doğrulama

```bash
# 1. Prisma migration durumunun temiz olduğunu doğrulayın
pnpm --filter @parfum-crm/api exec prisma migrate status

# 2. API ve Web servislerini tekrar ayağa kaldırın
docker compose -f infra/docker-compose.yml --env-file .env --profile full start api web

# 3. Sağlık ucunu kontrol edin
curl -fsS http://127.0.0.1:${API_PORT:-4000}/api/health
```

Ardından kasa panelinden Türkçe karakterli müşteri araması (`unaccent` + `pg_trgm`) ve son sipariş zaman çizelgesi kontrol edilerek sistem operasyonel onaya alınır.

### Adım 5 — Başarısızlık Halinde Geri Dönüş (Rollback)

Geri yükleme beklenmeyen bir sonuç üretirse, Adım 3'te otomatik alınan `pre-restore` emniyet yedeğine dönün:

```bash
./infra/scripts/restore-db.sh --skip-pre-backup --require-checksum ./backups/parfum_crm_pre-restore_YYYYMMDDTHHMMSSZ.sql.gz.enc
```

---

## 8. KVKK (6698 Sayılı Kanun) Saklama Süresi ve Yeniden Anonimleştirme Kuralı

1. **Saklama Süresi (Retention):** Günlük şifreli yedekler varsayılan olarak **30 gün** (`BACKUP_RETENTION_DAYS=30`) saklanır; süresini dolduran `.sql.gz.enc` ve `.sha256` dosyaları yeni başarılı yedek alındıktan sonra otomatik imha edilir.
2. **KVKK Madde 7 — Eski Yedekten Dönüşte Yeniden Anonimleştirme (Zorunlu):**
   - Bir müşteri verisi KVKK Madde 7 kapsamında anonimleştirildikten/silindikten sonra, bu tarihten **daha eski** bir yedekten geri yükleme yapılırsa söz konusu müşterinin kaydı geri dönebilir.
   - Bu nedenle sistem yöneticisi / `OWNER`, her `CUSTOMER_ANONYMIZE` talebinin yalnızca **müşteri UUID'si ve işlem tarihini** (açık telefon veya ad-soyad yazmadan!) ayrı bir KVKK silme takip kaydında tutmalıdır.
   - Eski bir yedekten geri yükleme yapıldığında, sistem kullanıma açılmadan önce o yedek tarihinden sonraki tüm silme/anonimleştirme UUID'leri için [`docs/crm-database.md`](./crm-database.md) Bölüm 7.3'teki KVKK Madde 7 anonimleştirme prosedürü yeniden çalıştırılır.

---

## 9. Sorun Giderme (Troubleshooting)

| Hata / Belirti | Olası Neden | Çözüm |
| --- | --- | --- |
| `BACKUP_ENCRYPTION_PASSPHRASE hala ornek yer tutucu degerini tasiyor` | `.env` içinde `.env.example`'daki örnek metin değiştirilmemiş | `openssl rand -base64 48` ile yeni parola üretip `.env`'ye yazın |
| `PostgreSQL konteyneri (db) hazir degil` | `parfum-crm-db` çalışmıyor veya henüz sağlıklı değil | `pnpm db:up` çalıştırıp `pnpm db:logs` ile hazır olmasını bekleyin |
| `SHA-256 butunluk dogrulamasi BASARISIZ` | Yedek dosyası transfer sırasında kesilmiş veya diskte bozulmuş | Bu dosyayı geri yüklemeyin; bir önceki sağlıklı yedeği veya off-site kopyayı kullanın |
| `Sifre cozme veya gzip butunluk testi BASARISIZ` | `.env` içindeki `BACKUP_ENCRYPTION_PASSPHRASE` yedek alınırken kullanılan parolayla eşleşmiyor | Parola kasasından o yedeğin alındığı döneme ait doğru parolayı kontrol edin |
| `Baska bir yedekleme veya geri yukleme islemi zaten calisiyor` | Eşzamanlı başka bir işlem sürüyor veya eski süreç sert sonlanmış | Aktif işlem yoksa `backups/.parfum-crm-db-op.lock` kilidini kontrol edin (bayat PID'ler otomatik temizlenir) |
| `/usr/bin/env: 'bash\r': No such file or directory` | Script Windows `CRLF` satır sonuyla kaydedilmiş | `git checkout -- infra/scripts/` (`.gitattributes` `LF` uygular) veya `sed -i 's/\r$//' infra/scripts/*.sh` |
