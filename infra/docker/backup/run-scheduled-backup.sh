#!/usr/bin/env bash
# ==============================================================================
# D&P Perfumum CRM — Docker crond Icin Guvenli Ortam Yukleyici Sarmalayici
# ==============================================================================
# BusyBox crond konteyner ortam degiskenlerini cron isine aktarmaz.
# Bu script, gizli anahtarlari diske (ornegin /etc/environment) yazmak yerine
# yalnizca cekirdek bellegindeki /proc/1/environ icinden izinli (allowlist)
# yedekleme degiskenlerini okuyup backup-db.sh scriptini calistirir.
# ==============================================================================

set -euo pipefail
umask 077

export PATH="/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
export BACKUP_EXEC_MODE="direct"

if [[ -r /proc/1/environ ]]; then
  while IFS= read -r -d '' entry; do
    key="${entry%%=*}"
    val="${entry#*=}"
    case "${key}" in
      TZ|POSTGRES_HOST|POSTGRES_PORT|POSTGRES_USER|POSTGRES_PASSWORD|POSTGRES_DB|BACKUP_DIR|BACKUP_RETENTION_DAYS|BACKUP_VERIFY_AFTER_CREATE|BACKUP_ENCRYPTION_PASSPHRASE)
        export "${key}=${val}"
        ;;
    esac
  done < /proc/1/environ
fi

exec /opt/parfum-crm/infra/scripts/backup-db.sh "$@"
