# ==============================================================================
# D&P Perfumum CRM — KVKK Uyumlu Otomatik PostgreSQL 17 Yedekleme Konteyneri
# ==============================================================================
# PostgreSQL 17 istemci surumu sunucu ile birebir eslesir (pg_dump 17).
# Ortak infra/scripts/backup-db.sh scriptini direct modda zamanlanmis calistirir.
# ==============================================================================

FROM postgres:17-alpine

RUN apk add --no-cache \
  bash \
  openssl \
  gzip \
  findutils \
  tzdata

WORKDIR /opt/parfum-crm

COPY infra/scripts/lib/backup-common.sh /opt/parfum-crm/infra/scripts/lib/backup-common.sh
COPY infra/scripts/backup-db.sh /opt/parfum-crm/infra/scripts/backup-db.sh
COPY infra/scripts/verify-backup.sh /opt/parfum-crm/infra/scripts/verify-backup.sh
COPY infra/scripts/restore-db.sh /opt/parfum-crm/infra/scripts/restore-db.sh
COPY infra/docker/backup/entrypoint.sh /opt/parfum-crm/entrypoint.sh
COPY infra/docker/backup/run-scheduled-backup.sh /opt/parfum-crm/run-scheduled-backup.sh

RUN sed -i 's/\r$//' \
      /opt/parfum-crm/infra/scripts/lib/backup-common.sh \
      /opt/parfum-crm/infra/scripts/backup-db.sh \
      /opt/parfum-crm/infra/scripts/verify-backup.sh \
      /opt/parfum-crm/infra/scripts/restore-db.sh \
      /opt/parfum-crm/entrypoint.sh \
      /opt/parfum-crm/run-scheduled-backup.sh \
  && chmod 750 \
      /opt/parfum-crm/infra/scripts/backup-db.sh \
      /opt/parfum-crm/infra/scripts/verify-backup.sh \
      /opt/parfum-crm/infra/scripts/restore-db.sh \
      /opt/parfum-crm/entrypoint.sh \
      /opt/parfum-crm/run-scheduled-backup.sh \
  && chmod 640 /opt/parfum-crm/infra/scripts/lib/backup-common.sh \
  && mkdir -p /backups \
  && chmod 700 /backups

ENTRYPOINT ["/opt/parfum-crm/entrypoint.sh"]
