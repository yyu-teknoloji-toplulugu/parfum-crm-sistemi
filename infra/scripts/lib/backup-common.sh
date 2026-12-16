#!/usr/bin/env bash
# ==============================================================================
# D&P Perfumum CRM — Ortak Yedekleme ve Geri Yukleme Yardimci Kutuphanesi
# ==============================================================================
# Tek sorumluluk (Single Responsibility) ilkesi geregi:
# - .env yukleme ve girdi/ortam degiskeni dogrulama
# - KVKK uyumlu (PII/parola icermeyen) loglama
# - Eszamanli calisma kilidi (tasinabilir atomik mkdir lock)
# - SHA-256 butunluk hesaplama ve dogrulama
# - Docker (host) ve Direct (container) calisma modu soyutlamasi
# ==============================================================================

# Bu dosya tek basina calistirilmaz; diger scriptler tarafindan source edilir.

readonly PLACEHOLDER_PASSPHRASE="replace_with_strong_backup_encryption_passphrase"
readonly MIN_PASSPHRASE_LENGTH=16
readonly OPENSSL_PBKDF2_ITERATIONS=600000

LOCK_DIR_ACTIVE=""

log_info() {
  printf '[%s] [INFO] %s\n' "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "$*"
}

log_ok() {
  printf '[%s] [OK] %s\n' "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "$*"
}

log_warn() {
  printf '[%s] [UYARI] %s\n' "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "$*" >&2
}

log_error() {
  printf '[%s] [HATA] %s\n' "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "$*" >&2
}

require_command() {
  local cmd="$1"
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    log_error "Gerekli komut bulunamadi: ${cmd}"
    exit 1
  fi
}

resolve_repo_paths() {
  local caller_dir="$1"
  REPO_ROOT="$(cd "${caller_dir}/../.." && pwd)"
  ENV_FILE="${ENV_FILE:-${REPO_ROOT}/.env}"
  COMPOSE_FILE="${COMPOSE_FILE:-${REPO_ROOT}/infra/docker-compose.yml}"
  BACKUP_EXEC_MODE="${BACKUP_EXEC_MODE:-docker}"
}

load_and_validate_env() {
  if [[ "${BACKUP_EXEC_MODE}" == "docker" ]]; then
    if [[ ! -f "${ENV_FILE}" ]]; then
      log_error ".env dosyasi bulunamadi: ${ENV_FILE}"
      exit 1
    fi
    set -a
    # CRLF satir sonu iceren .env dosyalarini guvenle yukle
    # shellcheck source=/dev/null
    source <(sed 's/\r$//' "${ENV_FILE}")
    set +a
  elif [[ "${BACKUP_EXEC_MODE}" == "direct" ]]; then
    if [[ -f "${ENV_FILE}" && -z "${POSTGRES_DB:-}" ]]; then
      set -a
      # shellcheck source=/dev/null
      source <(sed 's/\r$//' "${ENV_FILE}")
      set +a
    fi
  else
    log_error "Gecersiz BACKUP_EXEC_MODE degeri: '${BACKUP_EXEC_MODE}' (beklenen: docker | direct)"
    exit 1
  fi

  : "${POSTGRES_USER:?POSTGRES_USER ortam degiskeni tanimli olmalidir}"
  : "${POSTGRES_DB:?POSTGRES_DB ortam degiskeni tanimli olmalidir}"
  : "${BACKUP_ENCRYPTION_PASSPHRASE:?BACKUP_ENCRYPTION_PASSPHRASE ortam degiskeni tanimli olmalidir}"

  if [[ "${BACKUP_EXEC_MODE}" == "direct" ]]; then
    : "${POSTGRES_PASSWORD:?Direct modda POSTGRES_PASSWORD ortam degiskeni tanimli olmalidir}"
    POSTGRES_HOST="${POSTGRES_HOST:-db}"
    POSTGRES_PORT="${POSTGRES_PORT:-5432}"
    if [[ ! "${POSTGRES_PORT}" =~ ^[0-9]+$ ]]; then
      log_error "Gecersiz POSTGRES_PORT degeri."
      exit 1
    fi
  fi

  # SQL ve shell enjeksiyonunu onlemek icin katı tanimlayici dogrulamasi
  if [[ ! "${POSTGRES_USER}" =~ ^[a-zA-Z0-9_-]+$ ]]; then
    log_error "POSTGRES_USER gecersiz karakter iceriyor (yalnizca a-z, A-Z, 0-9, _, -)."
    exit 1
  fi

  if [[ ! "${POSTGRES_DB}" =~ ^[a-zA-Z0-9_-]+$ ]]; then
    log_error "POSTGRES_DB gecersiz karakter iceriyor (yalnizca a-z, A-Z, 0-9, _, -)."
    exit 1
  fi

  validate_encryption_passphrase

  BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
  if [[ ! "${BACKUP_RETENTION_DAYS}" =~ ^[1-9][0-9]*$ ]]; then
    log_error "BACKUP_RETENTION_DAYS pozitif bir tam sayi olmalidir (mevcut: '${BACKUP_RETENTION_DAYS}')."
    exit 1
  fi

  # Goreceli BACKUP_DIR yollarini calisma dizininden bagimsiz olarak repo kokune bagla
  local raw_backup_dir="${BACKUP_DIR:-${REPO_ROOT}/backups}"
  if [[ "${raw_backup_dir}" == /* ]]; then
    BACKUP_DIR="${raw_backup_dir}"
  else
    raw_backup_dir="${raw_backup_dir#./}"
    BACKUP_DIR="${REPO_ROOT}/${raw_backup_dir}"
  fi
}

validate_encryption_passphrase() {
  if [[ "${BACKUP_ENCRYPTION_PASSPHRASE}" == "${PLACEHOLDER_PASSPHRASE}" ]]; then
    log_error "BACKUP_ENCRYPTION_PASSPHRASE hala ornek yer tutucu degerini tasiyor! Lutfen guclu bir parola tanimlayin (ornek: openssl rand -base64 48)."
    exit 1
  fi

  if (( ${#BACKUP_ENCRYPTION_PASSPHRASE} < MIN_PASSPHRASE_LENGTH )); then
    log_error "BACKUP_ENCRYPTION_PASSPHRASE en az ${MIN_PASSPHRASE_LENGTH} karakter olmalidir (KVKK guvenlik standardi)."
    exit 1
  fi

  if (( ${#BACKUP_ENCRYPTION_PASSPHRASE} < 32 )); then
    log_warn "Uretim ortami icin BACKUP_ENCRYPTION_PASSPHRASE en az 32 karakter onerilir."
  fi
}

validate_runtime_dependencies() {
  local mode="${1:-all}"
  require_command openssl
  require_command gzip

  if ! command -v sha256sum >/dev/null 2>&1 && ! command -v shasum >/dev/null 2>&1; then
    log_error "SHA-256 hesaplamak icin sha256sum veya shasum araci gereklidir."
    exit 1
  fi

  if [[ "${mode}" == "--crypto-only" ]]; then
    return 0
  fi

  require_command find

  if [[ "${BACKUP_EXEC_MODE}" == "docker" ]]; then
    require_command docker
  else
    require_command pg_isready
    require_command pg_dump
    require_command psql
  fi
}

ensure_backup_dir() {
  mkdir -p "${BACKUP_DIR}"
  chmod 700 "${BACKUP_DIR}" 2>/dev/null || true
}

acquire_backup_lock() {
  local lock_name="${1:-parfum-crm-db-op}"
  local lock_dir="${BACKUP_DIR}/.${lock_name}.lock"

  ensure_backup_dir

  if mkdir "${lock_dir}" 2>/dev/null; then
    printf '%s\n' "$$" > "${lock_dir}/pid"
    LOCK_DIR_ACTIVE="${lock_dir}"
    return 0
  fi

  # Bayat (stale) kilit kontrolu: ilgili PID artik calismiyorsa temizle
  if [[ -f "${lock_dir}/pid" ]]; then
    local existing_pid
    existing_pid="$(cat "${lock_dir}/pid" 2>/dev/null || true)"
    if [[ -n "${existing_pid}" && "${existing_pid}" =~ ^[0-9]+$ ]] && ! kill -0 "${existing_pid}" 2>/dev/null; then
      log_warn "Eski/bayat kilit tespit edildi (PID ${existing_pid}), temizleniyor."
      rm -rf "${lock_dir}"
      if mkdir "${lock_dir}" 2>/dev/null; then
        printf '%s\n' "$$" > "${lock_dir}/pid"
        LOCK_DIR_ACTIVE="${lock_dir}"
        return 0
      fi
    fi
  fi

  log_error "Baska bir yedekleme veya geri yukleme islemi zaten calisiyor (kilit: ${lock_dir})."
  exit 1
}

release_backup_lock() {
  if [[ -n "${LOCK_DIR_ACTIVE}" && -d "${LOCK_DIR_ACTIVE}" ]]; then
    rm -rf "${LOCK_DIR_ACTIVE}"
    LOCK_DIR_ACTIVE=""
  fi
}

compute_sha256() {
  local target_file="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "${target_file}" | awk '{print $1}'
  else
    shasum -a 256 "${target_file}" | awk '{print $1}'
  fi
}

write_sha256_file() {
  local target_file="$1"
  local checksum_file="${target_file}.sha256"
  local digest
  digest="$(compute_sha256 "${target_file}")"
  printf '%s  %s\n' "${digest}" "$(basename "${target_file}")" > "${checksum_file}"
  chmod 600 "${checksum_file}" 2>/dev/null || true
}

verify_sha256_file() {
  local target_file="$1"
  local checksum_file="${target_file}.sha256"

  if [[ ! -f "${checksum_file}" ]]; then
    log_warn "SHA-256 dogrulama dosyasi bulunamadi: $(basename "${checksum_file}")"
    return 2
  fi

  local expected_hash actual_hash
  expected_hash="$(awk 'NR==1 {print $1}' "${checksum_file}" | tr -d '\r')"
  if [[ ! "${expected_hash}" =~ ^[a-fA-F0-9]{64}$ ]]; then
    log_error "SHA-256 dosyasi bozuk veya gecersiz formatta: $(basename "${checksum_file}")"
    return 1
  fi

  actual_hash="$(compute_sha256 "${target_file}")"
  if [[ "${actual_hash,,}" != "${expected_hash,,}" ]]; then
    log_error "SHA-256 butunluk dogrulamasi BASARISIZ! Yedek dosyasi bozulmus veya degistirilmis olabilir."
    return 1
  fi

  log_ok "SHA-256 butunluk dogrulamasi basarili."
  return 0
}

verify_encrypted_archive_stream() {
  local target_file="$1"
  # Yedek diske acilmadan bellekte akis (stream) olarak sifre cozme + gzip butunluk testinden gecirilir
  if ! openssl enc -d -aes-256-cbc -pbkdf2 -iter "${OPENSSL_PBKDF2_ITERATIONS}" \
    -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "${target_file}" \
    | gzip -t 2>/dev/null; then
    log_error "Sifre cozme veya gzip butunluk testi BASARISIZ! Parola yanlis veya dosya bozuk olabilir."
    return 1
  fi

  log_ok "AES-256-CBC sifre cozme ve gzip akis dogrulamasi basarili."
  return 0
}

check_postgres_ready() {
  if [[ "${BACKUP_EXEC_MODE}" == "docker" ]]; then
    if ! docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T db \
      pg_isready -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -q >/dev/null 2>&1; then
      log_error "PostgreSQL konteyneri (db) hazir degil. Once 'pnpm db:up' ile veritabanini baslatin."
      exit 1
    fi
  else
    if ! PGPASSWORD="${POSTGRES_PASSWORD}" pg_isready \
      -h "${POSTGRES_HOST}" -p "${POSTGRES_PORT}" \
      -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -q >/dev/null 2>&1; then
      log_error "PostgreSQL sunucusuna erisilemiyor (${POSTGRES_HOST}:${POSTGRES_PORT})."
      exit 1
    fi
  fi
}

run_pg_dump_plain() {
  local target_db="${1:-${POSTGRES_DB}}"
  # Not: --clean --if-exists bilerek kullanilmaz; bos test DB'sine ON_ERROR_STOP=1 ile
  # restore ederken DROP TRIGGER IF EXISTS hatasini onler. Temizleme islemi restore-db.sh
  # icinde schema sifirlamasi ile kontrollu yapilir.
  if [[ "${BACKUP_EXEC_MODE}" == "docker" ]]; then
    docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T db \
      pg_dump -U "${POSTGRES_USER}" -d "${target_db}" \
      --format=plain --encoding=UTF8 --no-owner --no-privileges
  else
    PGPASSWORD="${POSTGRES_PASSWORD}" pg_dump \
      -h "${POSTGRES_HOST}" -p "${POSTGRES_PORT}" \
      -U "${POSTGRES_USER}" -d "${target_db}" \
      --format=plain --encoding=UTF8 --no-owner --no-privileges
  fi
}

run_psql_stdin() {
  local target_db="$1"
  shift
  if [[ "${BACKUP_EXEC_MODE}" == "docker" ]]; then
    docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T db \
      psql -U "${POSTGRES_USER}" -d "${target_db}" "$@"
  else
    PGPASSWORD="${POSTGRES_PASSWORD}" psql \
      -h "${POSTGRES_HOST}" -p "${POSTGRES_PORT}" \
      -U "${POSTGRES_USER}" -d "${target_db}" "$@"
  fi
}

run_psql_cmd() {
  local target_db="$1"
  local sql_cmd="$2"
  shift 2
  # stdin uzerinden gondererek psql -v degiskenlerinin (:'var', :"ident") guvenle islenmesini sagla
  printf '%s\n' "${sql_cmd}" | run_psql_stdin "${target_db}" -v ON_ERROR_STOP=1 -At "$@"
}
