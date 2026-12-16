#!/usr/bin/env bash
# ==============================================================================
# D&P Perfumum CRM — Guvenli Sifreli Veritabani Geri Yukleme (Restore) Scripti
# ==============================================================================
# Kullanim:
#   ./infra/scripts/restore-db.sh [secenekler] <sifreli_yedek_dosyasi.sql.gz.enc>
#
# Guvenlik ve KVKK Ozellikleri (.antigravityrules):
# - Veritabanina dokunmadan once SHA-256 ve AES-256-CBC + gzip akis testi yapar.
# - Hedef veritabani adi ve acik insan onayi olmadan geri yukleme baslatmaz.
# - Varsayilan olarak geri yukleme oncesi mevcut DB'nin emniyet yedegini (pre-restore)
#   alir; sorun cikarsa aninda geri donus (rollback) imkani saglar.
# - Aktif baglantilari sonlandirir, public semasini temizler ve sessiz modda (-q)
#   geri yukleme yaparak musteri PII verilerinin loglara akmasini engeller.
# ==============================================================================

set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/backup-common.sh
source "${SCRIPT_DIR}/lib/backup-common.sh"

BACKUP_FILE=""
SKIP_PRE_BACKUP="false"
REQUIRE_CHECKSUM="false"
AUTO_CONFIRM="false"

usage() {
  cat <<'EOF'
Kullanim: restore-db.sh [secenekler] <sifreli_yedek_dosyasi.sql.gz.enc>

Secenekler:
  --skip-pre-backup   Geri yukleme oncesi otomatik pre-restore emniyet yedegini atlar
  --require-checksum  .sha256 dosyasi yoksa islemi durdurur
  --yes               Etkilesimli onayi atlar (yalnizca otomatik test ortamlari icin)
  -h, --help          Bu yardim mesajini gosterir
EOF
}

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --skip-pre-backup)
        SKIP_PRE_BACKUP="true"
        shift
        ;;
      --require-checksum)
        REQUIRE_CHECKSUM="true"
        shift
        ;;
      --yes)
        AUTO_CONFIRM="true"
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
    log_error "Geri yuklenecek yedek dosyasi belirtilmelidir."
    usage >&2
    exit 1
  fi
}

cleanup() {
  release_backup_lock
}

confirm_restore_action() {
  if [[ "${AUTO_CONFIRM}" == "true" ]]; then
    log_warn "--yes bayragi ile etkilesimli onay atlandi (hedef DB: ${POSTGRES_DB})."
    return 0
  fi

  echo "=============================================================================="
  echo "  DIKKAT — KRITIK VERITABANI GERI YUKLEME ISLEMI"
  echo "=============================================================================="
  echo "  Hedef Veritabani : ${POSTGRES_DB}"
  echo "  Yedek Dosyasi    : $(basename "${BACKUP_FILE}")"
  echo "  Pre-Restore Yedek: $( [[ "${SKIP_PRE_BACKUP}" == "true" ]] && echo "DEVRE DISI" || echo "AKTIF (Otomatik)" )"
  echo "=============================================================================="
  echo "Bu islem '${POSTGRES_DB}' icindeki mevcut public semasini sifirlayip secilen"
  echo "yedegi geri yukleyecektir. Canli ortamda once API servisini durdurmaniz onerilir."
  echo ""

  local confirm_db confirm_word
  read -r -p "Onaylamak icin hedef veritabani adini ('${POSTGRES_DB}') yazin: " confirm_db
  if [[ "${confirm_db}" != "${POSTGRES_DB}" ]]; then
    log_info "Veritabani adi eslesmedi; geri yukleme iptal edildi."
    exit 0
  fi

  read -r -p "Devam etmek icin buyuk harflerle 'EVET' yazin: " confirm_word
  if [[ "${confirm_word}" != "EVET" ]]; then
    log_info "Geri yukleme kullanici tarafindan iptal edildi."
    exit 0
  fi
}

reset_target_schema() {
  log_info "Hedef veritabanindaki aktif diger baglantilar sonlandiriliyor..."
  run_psql_cmd "postgres" \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = :'target_db' AND pid <> pg_backend_pid();" \
    -v target_db="${POSTGRES_DB}" \
    >/dev/null

  log_info "'${POSTGRES_DB}' icindeki public semasi temizlenip yeniden olusturuluyor..."
  run_psql_cmd "${POSTGRES_DB}" \
    "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO CURRENT_USER; GRANT USAGE ON SCHEMA public TO PUBLIC;" \
    >/dev/null
}

print_post_restore_summary() {
  local ext_list table_count migration_count
  ext_list="$(run_psql_cmd "${POSTGRES_DB}" "SELECT COALESCE(string_agg(extname, ', ' ORDER BY extname), 'yok') FROM pg_extension WHERE extname IN ('pg_trgm', 'unaccent', 'pgcrypto');")"
  table_count="$(run_psql_cmd "${POSTGRES_DB}" "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';")"
  migration_count="$(run_psql_cmd "${POSTGRES_DB}" "SELECT CASE WHEN to_regclass('public._prisma_migrations') IS NOT NULL THEN (SELECT count(*)::text FROM public._prisma_migrations WHERE finished_at IS NOT NULL) ELSE '0' END;")"

  log_ok "Veritabani geri yukleme basariyla tamamlandi."
  log_info "Restore Ozeti -> Eklentiler: [${ext_list}] | Tablo: ${table_count} | Prisma Migration: ${migration_count}"
  log_info "Sonraki adimlar: API servisini baslatin, 'prisma migrate status' ve '/api/health' ucunu dogrulayin."
}

main() {
  parse_args "$@"

  if [[ ! -f "${BACKUP_FILE}" ]]; then
    log_error "Yedek dosyasi bulunamadi: ${BACKUP_FILE}"
    exit 1
  fi

  resolve_repo_paths "${SCRIPT_DIR}"
  load_and_validate_env
  validate_runtime_dependencies

  trap cleanup EXIT INT TERM

  acquire_backup_lock "parfum-crm-db-op"
  check_postgres_ready

  log_info "Geri yukleme oncesi yedek butunlugu dogrulaniyor: $(basename "${BACKUP_FILE}")"

  local sha_status=0
  verify_sha256_file "${BACKUP_FILE}" || sha_status=$?
  if [[ "${sha_status}" -eq 1 ]]; then
    exit 1
  elif [[ "${sha_status}" -eq 2 && "${REQUIRE_CHECKSUM}" == "true" ]]; then
    log_error "--require-checksum aktif ancak .sha256 dosyasi bulunamadi."
    exit 1
  fi

  verify_encrypted_archive_stream "${BACKUP_FILE}"

  confirm_restore_action

  if [[ "${SKIP_PRE_BACKUP}" != "true" ]]; then
    log_info "Geri yukleme oncesi otomatik emniyet yedegi (pre-restore) aliniyor..."
    "${SCRIPT_DIR}/backup-db.sh" --label pre-restore --no-retention --no-lock
  fi

  reset_target_schema

  log_info "Sifreli yedek '${POSTGRES_DB}' veritabanina sessiz modda geri yukleniyor..."
  openssl enc -d -aes-256-cbc -pbkdf2 -iter "${OPENSSL_PBKDF2_ITERATIONS}" \
    -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "${BACKUP_FILE}" \
    | gunzip \
    | run_psql_stdin "${POSTGRES_DB}" -q -v ON_ERROR_STOP=1 >/dev/null

  print_post_restore_summary
}

main "$@"
