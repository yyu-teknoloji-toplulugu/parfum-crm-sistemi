#!/usr/bin/env bash
# ==============================================================================
# D&P Perfumum CRM — Docker Otomatik Yedekleme Servisi Giris Noktasi (Entrypoint)
# ==============================================================================
# - Baslangicta ortam degiskenlerini ve cron ifadesini dogrular (fail-fast).
# - Isteye bagli olarak BACKUP_RUN_ON_START=true ise baslangicta tek seferlik
#   yedek alir.
# - BusyBox crond ile belirlenen BACKUP_CRON_SCHEDULE takviminde backup-db.sh
#   scriptini calistirir.
# ==============================================================================

set -euo pipefail
umask 077

export BACKUP_EXEC_MODE="direct"
export PATH="/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

SCRIPTS_DIR="/opt/parfum-crm/infra/scripts"
# shellcheck source=../../scripts/lib/backup-common.sh
source "${SCRIPTS_DIR}/lib/backup-common.sh"

validate_cron_schedule() {
  local expr="$1"
  # Komut enjeksiyonunu onlemek icin yalnizca gecerli 5 alanli cron karakterlerine izin ver
  if [[ ! "${expr}" =~ ^[0-9*/,-]+[[:space:]]+[0-9*/,-]+[[:space:]]+[0-9*/,-]+[[:space:]]+[0-9*/,-]+[[:space:]]+[0-9*/,-]+$ ]]; then
    log_error "Gecersiz BACKUP_CRON_SCHEDULE ifadesi: '${expr}' (beklenen 5 alanli cron, ornek: '0 3 * * *')."
    exit 1
  fi
}

main() {
  resolve_repo_paths "${SCRIPTS_DIR}"
  load_and_validate_env
  validate_runtime_dependencies
  ensure_backup_dir

  local schedule="${BACKUP_CRON_SCHEDULE:-0 3 * * *}"
  validate_cron_schedule "${schedule}"

  log_info "Otomatik PostgreSQL yedekleme servisi baslatiliyor (takvim: '${schedule}', TZ: ${TZ:-UTC}, saklama: ${BACKUP_RETENTION_DAYS} gun)."

  check_postgres_ready

  if [[ "${BACKUP_RUN_ON_START:-false}" == "true" ]]; then
    log_info "BACKUP_RUN_ON_START=true tespit edildi; baslangic yedeği aliniyor..."
    "${SCRIPTS_DIR}/backup-db.sh"
  fi

  printf 'PATH=/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin\n%s /opt/parfum-crm/run-scheduled-backup.sh >> /proc/1/fd/1 2>> /proc/1/fd/2\n\n' "${schedule}" > /etc/crontabs/root
  chmod 600 /etc/crontabs/root

  log_ok "Zamanlayici hazir; crond on planda calistiriliyor."
  exec crond -f -l 8
}

main "$@"
