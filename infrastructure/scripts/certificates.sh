#!/bin/sh
# Runs in the "certbot" container of docker-compose.prod.yml. Gets a certificate from Let's Encrypt,
# renews it in time and puts a copy where nginx looks for it. nginx notices that within a minute.
set -eu

CERTS=/certs
HOST="${SITE_URL#*://}"
HOST="${HOST%%[:/]*}"
DOMAINS="${CERTIFICATE_DOMAINS:-$HOST}"

say() {
  echo "certificates: $*"
}

# certbot calls this file again after each new certificate.
if [ -n "${RENEWED_LINEAGE:-}" ]; then
  # 101 is the user of nginx. Nobody else may read the key.
  install -o 101 -g 101 -m 0444 "$RENEWED_LINEAGE/fullchain.pem" "$CERTS/fullchain.pem"
  install -o 101 -g 101 -m 0400 "$RENEWED_LINEAGE/privkey.pem" "$CERTS/privkey.pem"
  say "new certificate for $RENEWED_DOMAINS"
  exit 0
fi

if [ -z "${LETSENCRYPT_EMAIL:-}" ]; then
  say "LETSENCRYPT_EMAIL is missing in .env. Let's Encrypt needs an address for the account."
  exit 1
fi

trap 'exit 0' TERM INT
while :; do
  # Does nothing as long as the certificate is valid for more than a month. After a failure the next
  # attempt is only tomorrow, or in an hour if there is no certificate at all: Let's Encrypt blocks a
  # domain for a while after several failed attempts.
  pause=86400
  if ! certbot certonly --non-interactive --agree-tos --email "$LETSENCRYPT_EMAIL" \
    --webroot --webroot-path /srv/acme --cert-name "$HOST" --domains "$DOMAINS" \
    --keep-until-expiring --expand --deploy-hook "sh $0" \
    $([ "${LETSENCRYPT_STAGING:-false}" = true ] && echo --staging); then
    say "no certificate this time. Does the domain point to this server, and is port 80 open?"
    [ -e "$CERTS/fullchain.pem" ] || pause=3600
  fi
  sleep "$pause" &
  wait $!
done
