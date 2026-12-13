# syntax=docker/dockerfile:1

# The same version as the server, because pg_dump refuses to read a newer one.
FROM postgres:18.7-alpine
RUN apk add --no-cache rsync \
  && adduser -D -H -u 1000 obnovimo \
  && mkdir -p /backups /data/uploads \
  && chown obnovimo:obnovimo /backups /data/uploads
COPY *.sql /usr/local/share/backup/
COPY --chmod=755 backup.sh /usr/local/bin/backup
ENTRYPOINT ["backup"]
CMD ["schedule"]
HEALTHCHECK --interval=5m --timeout=10s --start-period=10m --retries=1 CMD ["backup", "healthy"]
