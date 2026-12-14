#!/usr/bin/env bash
# ==============================================================================
# D&P Perfumum CRM — KVKK Uyumlu Şifreli PostgreSQL 17 Yedekleme Scripti
# ==============================================================================
# Özellikler:
# - Yedek verisi diske ASLA şifresiz (plaintext) yazılmaz; pg_dump -> gzip ->
#   AES-256-CBC (PBKDF2) boru hattı ile doğrudan şifreli kaydedilir.
# - umask 077 ile yedek dosyaları yalnızca dosya sahibine okunabilir (600) açılır.
# - Günlük cron veya systemd timer ile otomatik çalıştırılabilir.
# - BACKUP_RETENTION_DAYS süresini aşan eski yedekler otomatik temizlenir.
# ==============================================================================

set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${REPO_ROOT}/.env"
COMPOSE_FILE="${REPO_ROOT}/infra/docker-compose.yml"

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "[HATA] .env dosyası bulunamadı: ${ENV_FILE}" >&2
  exit 1
fi

set -a
# shellcheck source=/dev/null
source "${ENV_FILE}"
set +a

: "${POSTGRES_USER:?POSTGRES_USER .env içinde tanımlı olmalıdır}"
: "${POSTGRES_DB:?POSTGRES_DB .env içinde tanımlı olmalıdır}"
: "${BACKUP_ENCRYPTION_PASSPHRASE:?BACKUP_ENCRYPTION_PASSPHRASE .env içinde tanımlı olmalıdır}"

BACKUP_DIR="${BACKUP_DIR:-${REPO_ROOT}/backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

mkdir -p "${BACKUP_DIR}"

TIMESTAMP="$(date -u +"%Y%m%dT%H%M%SZ")"
OUTPUT_FILE="${BACKUP_DIR}/parfum_crm_${TIMESTAMP}.sql.gz.enc"

echo "[INFO] Şifreli veritabanı yedeği başlatılıyor (${TIMESTAMP})..."

docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T db \
  pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --format=plain --no-owner --no-privileges \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  > "${OUTPUT_FILE}"

if [[ ! -s "${OUTPUT_FILE}" ]]; then
  rm -f "${OUTPUT_FILE}"
  echo "[HATA] Yedek dosyası boş oluştu, işlem iptal edildi." >&2
  exit 1
fi

echo "[OK] Şifreli yedek başarıyla oluşturuldu: $(basename "${OUTPUT_FILE}")"

find "${BACKUP_DIR}" -type f -name "parfum_crm_*.sql.gz.enc" -mtime "+${BACKUP_RETENTION_DAYS}" -delete
echo "[INFO] ${BACKUP_RETENTION_DAYS} günden eski yedek temizliği tamamlandı."
