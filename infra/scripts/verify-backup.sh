#!/usr/bin/env bash
# ==============================================================================
# D&P Perfumum CRM — Sifreli Yedek Dogrulama ve Izole Restore Tatbikat Scripti
# ==============================================================================
# Kullanim:
#   ./infra/scripts/verify-backup.sh <yedek.sql.gz.enc>          # Hizli akis + SHA-256 testi
#   ./infra/scripts/verify-backup.sh --full <yedek.sql.gz.enc>   # Gecici DB'ye tam restore tatbikati
#
# Ozellikler:
# - Canli veritabanina ASLA dokunmaz.
# - --full modunda gecici izole bir test veritabani olusturur, yedegi geri yukler,
#   eklenti/tablo/trigger/view/migration butunlugunu PII yazdirmadan dogrular ve
#   gecici veritabanini her kosulda (trap) siler.
# ==============================================================================

set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/backup-common.sh
source "${SCRIPT_DIR}/lib/backup-common.sh"

FULL_DRILL="false"
REQUIRE_CHECKSUM="false"
BACKUP_FILE=""
TEMP_VERIFY_DB=""

usage() {
  cat <<'EOF'
Kullanim: verify-backup.sh [secenekler] <sifreli_yedek_dosyasi.sql.gz.enc>

Secenekler:
  --full              Gecici test veritabanina tam restore tatbikati yapar
  --require-checksum  .sha256 dosyasi yoksa islemi hata ile sonlandirir
  -h, --help          Bu yardim mesajini gosterir
EOF
}

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --full)
        FULL_DRILL="true"
        shift
        ;;
      --require-checksum)
        REQUIRE_CHECKSUM="true"
        shift
        ;;
      -h|--help)
        usage
        exit 0
        ;;
      -*)
        log_error "Bilinmeyen secenek: $1"
        usage >&2
        exit 1
        ;;
      *)
        if [[ -n "${BACKUP_FILE}" ]]; then
          log_error "Yalnizca tek bir yedek dosyasi belirtilebilir."
          usage >&2
          exit 1
        fi
        BACKUP_FILE="$1"
        shift
        ;;
    esac
  done

  if [[ -z "${BACKUP_FILE}" ]]; then
    log_error "Dogrulanacak yedek dosyasi belirtilmelidir."
    usage >&2
    exit 1
  fi
}

cleanup() {
  if [[ -n "${TEMP_VERIFY_DB}" ]]; then
    log_info "Gecici dogrulama veritabani temizleniyor (${TEMP_VERIFY_DB})..."
    run_psql_cmd "postgres" "DROP DATABASE IF EXISTS :\"temp_db\" WITH (FORCE);" -v temp_db="${TEMP_VERIFY_DB}" >/dev/null 2>&1 || true
    TEMP_VERIFY_DB=""
  fi
  release_backup_lock
}

run_full_restore_drill() {
  check_postgres_ready
  acquire_backup_lock "parfum-crm-verify-op"

  TEMP_VERIFY_DB="parfum_crm_verify_$(date -u +"%Y%m%d%H%M%S")_$$"
  log_info "Izole restore tatbikati baslatiliyor (gecici DB: ${TEMP_VERIFY_DB})..."

  run_psql_cmd "postgres" "CREATE DATABASE :\"temp_db\";" -v temp_db="${TEMP_VERIFY_DB}" >/dev/null

  openssl enc -d -aes-256-cbc -pbkdf2 -iter "${OPENSSL_PBKDF2_ITERATIONS}" \
    -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "${BACKUP_FILE}" \
    | gunzip \
    | run_psql_stdin "${TEMP_VERIFY_DB}" -q -v ON_ERROR_STOP=1 >/dev/null

  # Yalinizca sema/metadata dogrulamasi yapilir; musteri PII verisi asla okunmaz/yazilmaz
  local ext_list table_count migration_count trigger_count view_count
  ext_list="$(run_psql_cmd "${TEMP_VERIFY_DB}" "SELECT COALESCE(string_agg(extname, ', ' ORDER BY extname), 'yok') FROM pg_extension WHERE extname IN ('pg_trgm', 'unaccent', 'pgcrypto');")"
  table_count="$(run_psql_cmd "${TEMP_VERIFY_DB}" "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';")"
  migration_count="$(run_psql_cmd "${TEMP_VERIFY_DB}" "SELECT CASE WHEN to_regclass('public._prisma_migrations') IS NOT NULL THEN (SELECT count(*)::text FROM public._prisma_migrations WHERE finished_at IS NOT NULL) ELSE '0' END;")"
  trigger_count="$(run_psql_cmd "${TEMP_VERIFY_DB}" "SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND NOT t.tgisinternal;")"
  view_count="$(run_psql_cmd "${TEMP_VERIFY_DB}" "SELECT count(*) FROM information_schema.views WHERE table_schema = 'public';")"

  log_ok "Izole restore tatbikati basarili!"
  log_info "Dogrulama Ozeti -> Eklentiler: [${ext_list}] | Tablo: ${table_count} | Prisma Migration: ${migration_count} | Trigger: ${trigger_count} | View: ${view_count}"

  if [[ "${ext_list}" != *"pg_trgm"* || "${ext_list}" != *"unaccent"* || "${ext_list}" != *"pgcrypto"* ]]; then
    log_warn "Beklenen PostgreSQL eklentilerinden biri eksik gorunuyor (beklenen: pg_trgm, unaccent, pgcrypto)."
  fi
}

main() {
  parse_args "$@"

  if [[ ! -f "${BACKUP_FILE}" ]]; then
    log_error "Yedek dosyasi bulunamadi: ${BACKUP_FILE}"
    exit 1
  fi

  resolve_repo_paths "${SCRIPT_DIR}"
  load_and_validate_env
  if [[ "${FULL_DRILL}" == "true" ]]; then
    validate_runtime_dependencies
  else
    validate_runtime_dependencies --crypto-only
  fi

  trap cleanup EXIT INT TERM

  log_info "Yedek dogrulamasi baslatiliyor: $(basename "${BACKUP_FILE}")"

  local sha_status=0
  verify_sha256_file "${BACKUP_FILE}" || sha_status=$?
  if [[ "${sha_status}" -eq 1 ]]; then
    exit 1
  elif [[ "${sha_status}" -eq 2 && "${REQUIRE_CHECKSUM}" == "true" ]]; then
    log_error "--require-checksum aktif ancak .sha256 dosyasi bulunamadi."
    exit 1
  fi

  verify_encrypted_archive_stream "${BACKUP_FILE}"

  if [[ "${FULL_DRILL}" == "true" ]]; then
    run_full_restore_drill
  fi

  log_ok "Tum dogrulama adimlari basariyla tamamlandi."
}

main "$@"
