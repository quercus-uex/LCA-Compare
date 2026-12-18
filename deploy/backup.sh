#!/bin/sh
# Copias de seguridad de la base de datos (servicio db-backup de compose.yaml).
# Corre en la imagen oficial postgres:17-alpine, montado en /opt/backup.sh:
#   sh /opt/backup.sh cron     programa la copia según BACKUP_SCHEDULE (modo del servicio)
#   sh /opt/backup.sh backup   hace una copia ahora: docker compose run --rm db-backup backup
# Con el servicio en marcha, también: docker compose exec db-backup backup
set -euo pipefail

S3_ENABLED="${BACKUP_S3_ENABLED:-false}"
LOCAL_ENABLED="${BACKUP_LOCAL_ENABLED:-false}"
LOCAL_DIR=/backups
LOCAL_DAILY_DAYS="${BACKUP_LOCAL_DAILY_DAYS:-8}"
LOCAL_WEEKLY_DAYS="${BACKUP_LOCAL_WEEKLY_DAYS:-29}"

comprobar_destinos() {
  if [ "$S3_ENABLED" != "true" ] && [ "$LOCAL_ENABLED" != "true" ]; then
    echo "ERROR: BACKUP_S3_ENABLED y BACKUP_LOCAL_ENABLED no pueden estar desactivadas a la vez" >&2
    exit 1
  fi
  # La imagen no trae AWS CLI: se instala solo si se sube a S3
  if [ "$S3_ENABLED" = "true" ] && ! command -v aws >/dev/null 2>&1; then
    apk add --no-cache --quiet aws-cli
  fi
}

# Borra las copias locales con más de $2 días (0 = no borrar)
purgar() {
  if [ "$2" -gt 0 ] && [ -d "$1" ]; then
    find "$1" -name 'lca-*.sql.gz' -type f -mtime "+$(($2 - 1))" -exec rm -f {} \;
  fi
}

copia() {
  TS=$(date +%Y%m%d-%H%M%S)
  FILE="lca-${TS}.sql.gz"

  S3_BASE=""
  S3_ENDPOINT_OPT=""
  if [ "$S3_ENABLED" = "true" ]; then
    S3_BASE="s3://${S3_BUCKET}/lca-compare-db"
    if [ -n "${S3_ENDPOINT:-}" ]; then
      S3_ENDPOINT_OPT="--endpoint-url ${S3_ENDPOINT}"
    fi
  fi

  export PGPASSWORD="$POSTGRES_PASSWORD"

  dump() {
    pg_dump -h "$POSTGRES_HOST" -U "$POSTGRES_USER" -d "$POSTGRES_DB" | gzip
  }

  # Copia diaria
  if [ "$LOCAL_ENABLED" = "true" ]; then
    mkdir -p "${LOCAL_DIR}/daily"
    dump > "${LOCAL_DIR}/daily/${FILE}"
    if [ "$S3_ENABLED" = "true" ]; then
      aws $S3_ENDPOINT_OPT s3 cp "${LOCAL_DIR}/daily/${FILE}" "${S3_BASE}/daily/${FILE}"
    fi
  else
    dump | aws $S3_ENDPOINT_OPT s3 cp - "${S3_BASE}/daily/${FILE}"
  fi

  # Los domingos, copia adicional con retención larga
  if [ "$(date +%u)" -eq 7 ]; then
    if [ "$S3_ENABLED" = "true" ]; then
      aws $S3_ENDPOINT_OPT s3 cp "${S3_BASE}/daily/${FILE}" "${S3_BASE}/weekly/${FILE}"
    fi
    if [ "$LOCAL_ENABLED" = "true" ]; then
      mkdir -p "${LOCAL_DIR}/weekly"
      cp "${LOCAL_DIR}/daily/${FILE}" "${LOCAL_DIR}/weekly/${FILE}"
    fi
  fi

  # En S3 la retención la aplican las lifecycle rules del bucket
  if [ "$LOCAL_ENABLED" = "true" ]; then
    purgar "${LOCAL_DIR}/daily" "$LOCAL_DAILY_DAYS"
    purgar "${LOCAL_DIR}/weekly" "$LOCAL_WEEKLY_DAYS"
  fi

  echo "Backup OK: ${FILE}"
}

case "${1:-backup}" in
  cron)
    comprobar_destinos
    # Atajo para docker compose exec db-backup backup
    printf '#!/bin/sh\nexec sh %s backup\n' "$0" > /usr/local/bin/backup
    chmod +x /usr/local/bin/backup
    echo "${BACKUP_SCHEDULE:-0 3 * * *} /usr/local/bin/backup >> /proc/1/fd/1 2>&1" > /etc/crontabs/root
    exec crond -f -l 2
    ;;
  backup)
    comprobar_destinos
    copia
    ;;
  *)
    echo "Uso: $0 {cron|backup}" >&2
    exit 1
    ;;
esac
