#!/usr/bin/env bash
# ==============================================================================
# D&P Perfumum CRM — KVKK Uyumlu Sifreli PostgreSQL 17 Yedekleme Scripti
# ==============================================================================
# Kullanim:
#   ./infra/scripts/backup-db.sh [--label <etiket>] [--no-retention] [--no-verify]
#
# Guvenlik ve KVKK Ozellikleri (.antigravityrules):
# - Yedek verisi diske ASLA sifresiz (plaintext) yazilmaz; pg_dump -> gzip ->
#   AES-256-CBC (PBKDF2, 600.000 iterasyon) boru hatti ile sifreli kaydedilir.
# - Atomik yazma (.tmp -> mv) ile yari kalan/bozuk dosyalar otomatik temizlenir.
# - umask 077 ile yedek ve .sha256 dosyalari yalnizca dosya sahibine acilir (600).
# - SHA-256 butunluk ozeti uretilir ve varsayilan olarak akis dogrulamasi yapilir.
# - Log ciktilari asla musteri PII verisi veya parola icermez.
# ==============================================================================

set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/backup-common.sh
source "${SCRIPT_DIR}/lib/backup-common.sh"

BACKUP_LABEL=""
SKIP_RETENTION="false"
SKIP_VERIFY="false"
SKIP_LOCK="false"
TMP_OUTPUT_FILE=""

usage() {
  cat <<'EOF'
Kullanim: backup-db.sh [secenekler]

Secenekler:
  --label <etiket>   Yedek dosya adina etiket ekler (ornek: manual, pre-restore)
  --no-retention     Eski yedek temizleme adimini atlar
  --no-verify        Yedek sonrasi SHA-256 ve akis dogrulamasini atlar
  --no-lock          Kilit almayi atlar (yalnizca restore-db.sh dahili cagrisi)
  -h, --help         Bu yardim mesajini gosterir
EOF
}

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --label)
        if [[ $# -lt 2 ]]; then
          log_error "--label secenegi bir deger gerektirir."
          exit 1
        fi
        BACKUP_LABEL="$2"
        if [[ ! "${BACKUP_LABEL}" =~ ^[a-zA-Z0-9_-]{1,32}$ ]]; then
          log_error "Gecersiz --label degeri (yalnizca 1-32 karakter a-z, A-Z, 0-9, _, -)."
          exit 1
        fi
        shift 2
        ;;
      --no-retention)
        SKIP_RETENTION="true"
        shift
        ;;
      --no-verify)
        SKIP_VERIFY="true"
        shift
        ;;
      --no-lock)
        SKIP_LOCK="true"
        shift
        ;;
      -h|--help)
        usage
        exit 0
        ;;
      *)
        log_error "Bilinmeyen parametre: $1"
        usage >&2
        exit 1
        ;;
    esac
  done
}

cleanup() {
  if [[ -n "${TMP_OUTPUT_FILE}" && -f "${TMP_OUTPUT_FILE}" ]]; then
    rm -f "${TMP_OUTPUT_FILE}"
  fi
  if [[ "${SKIP_LOCK}" != "true" ]]; then
    release_backup_lock
  fi
}

cleanup_expired_backups() {
  local current_basename="$1"
  local removed_count=0
  local file_path

  while IFS= read -r -d '' file_path; do
    if [[ "$(basename "${file_path}")" == "${current_basename}" ]]; then
      continue
    fi
    rm -f "${file_path}" "${file_path}.sha256"
    removed_count=$((removed_count + 1))
  done < <(
    find "${BACKUP_DIR}" -maxdepth 1 -type f -name "parfum_crm_*.sql.gz.enc" \
      -mtime "+${BACKUP_RETENTION_DAYS}" -print0
  )

  # Yetim kalmis eski .sha256 dosyalarini da temizle
  find "${BACKUP_DIR}" -maxdepth 1 -type f -name "parfum_crm_*.sql.gz.enc.sha256" \
    -mtime "+${BACKUP_RETENTION_DAYS}" -delete

  log_info "${BACKUP_RETENTION_DAYS} gunden eski yedek temizligi tamamlandi (silinen: ${removed_count})."
}

main() {
  parse_args "$@"
  resolve_repo_paths "${SCRIPT_DIR}"
  load_and_validate_env
  validate_runtime_dependencies

  trap cleanup EXIT INT TERM

  ensure_backup_dir
  if [[ "${SKIP_LOCK}" != "true" ]]; then
    acquire_backup_lock "parfum-crm-db-op"
  fi

  check_postgres_ready

  local timestamp file_prefix output_file verify_enabled
  timestamp="$(date -u +"%Y%m%dT%H%M%SZ")"
  if [[ -n "${BACKUP_LABEL}" ]]; then
    file_prefix="parfum_crm_${BACKUP_LABEL}_${timestamp}"
  else
    file_prefix="parfum_crm_${timestamp}"
  fi

  output_file="${BACKUP_DIR}/${file_prefix}.sql.gz.enc"
  TMP_OUTPUT_FILE="${output_file}.tmp.$$"

  log_info "Sifreli PostgreSQL yedeği baslatiliyor (mod: ${BACKUP_EXEC_MODE}, hedef: $(basename "${output_file}"))..."

  run_pg_dump_plain "${POSTGRES_DB}" \
    | gzip -9 \
    | openssl enc -aes-256-cbc -pbkdf2 -iter "${OPENSSL_PBKDF2_ITERATIONS}" -salt \
      -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
    > "${TMP_OUTPUT_FILE}"

  if [[ ! -s "${TMP_OUTPUT_FILE}" ]]; then
    log_error "Yedek dosyasi bos olustu, islem iptal edildi."
    exit 1
  fi

  chmod 600 "${TMP_OUTPUT_FILE}" 2>/dev/null || true
  mv -f "${TMP_OUTPUT_FILE}" "${output_file}"
  TMP_OUTPUT_FILE=""

  write_sha256_file "${output_file}"

  verify_enabled="${BACKUP_VERIFY_AFTER_CREATE:-true}"
  if [[ "${SKIP_VERIFY}" != "true" && "${verify_enabled}" == "true" ]]; then
    if ! verify_sha256_file "${output_file}" || ! verify_encrypted_archive_stream "${output_file}"; then
      rm -f "${output_file}" "${output_file}.sha256"
      log_error "Yeni olusturulan yedek dogrulamadan gecemedi ve guvenlik geregi silindi."
      exit 1
    fi
  fi

  local file_size
  file_size="$(wc -c < "${output_file}" | tr -d ' ')"
  log_ok "Sifreli yedek basariyla olusturuldu: $(basename "${output_file}") (${file_size} byte)."

  if [[ "${SKIP_RETENTION}" != "true" ]]; then
    cleanup_expired_backups "$(basename "${output_file}")"
  fi
}

main "$@"
