#!/usr/bin/env bash
# ==============================================================================
# D&P Perfumum CRM — Şifreli Veritabanı Yedeği Geri Yükleme Scripti
# ==============================================================================
# Kullanım:
#   ./infra/scripts/restore-db.sh ./backups/parfum_crm_YYYYMMDDTHHMMSSZ.sql.gz.enc
# ==============================================================================

set -euo pipefail
umask 077

if [[ $# -ne 1 ]]; then
  echo "Kullanım: $0 <sifreli_yedek_dosyasi.sql.gz.enc>" >&2
  exit 1
fi

BACKUP_FILE="$1"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${REPO_ROOT}/.env"
COMPOSE_FILE="${REPO_ROOT}/infra/docker-compose.yml"

if [[ ! -f "${BACKUP_FILE}" ]]; then
  echo "[HATA] Yedek dosyası bulunamadı: ${BACKUP_FILE}" >&2
  exit 1
fi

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

echo "[UYARI] Bu işlem '${POSTGRES_DB}' veritabanına yedek geri yükleyecektir."
read -r -p "Devam etmek için 'EVET' yazın: " CONFIRM
if [[ "${CONFIRM}" != "EVET" ]]; then
  echo "[INFO] Geri yükleme iptal edildi."
  exit 0
fi

openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "${BACKUP_FILE}" \
  | gunzip \
  | docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T db \
    psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -v ON_ERROR_STOP=1

echo "[OK] Veritabanı geri yükleme tamamlandı."
