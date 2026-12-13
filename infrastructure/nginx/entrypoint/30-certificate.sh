#!/bin/sh
# Finds the certificate for HTTPS: fullchain.pem and privkey.pem in /etc/nginx/certs.
#
# As long as they aren't there, a temporary certificate takes their place. Browsers warn about it, but
# nginx can start and the certificate authority can check the domain. After that this script looks
# every minute whether there is a new certificate, so renewing it needs no restart.
set -eu

case "${NGINX_ENVSUBST_TEMPLATE_DIR:-}" in
  */production) ;;
  *) exit 0 ;;
esac

SOURCE=/etc/nginx/certs
# In memory only. These are copies, because a half replaced pair must never be read by nginx.
ACTIVE=/tmp/tls

say() {
  echo "certificate: $*"
}

state() {
  cat "$SOURCE/fullchain.pem" "$SOURCE/privkey.pem" 2>/dev/null | sha256sum
}

install_real() {
  [ -e "$SOURCE/fullchain.pem" ] || return 1
  if ! [ -r "$SOURCE/fullchain.pem" ] || ! [ -r "$SOURCE/privkey.pem" ]; then
    say "the files exist, but user $(id -u) may not read them. See docs/deployment.md."
    return 1
  fi
  if [ "$(openssl x509 -in "$SOURCE/fullchain.pem" -noout -pubkey 2>/dev/null)" != \
    "$(openssl pkey -in "$SOURCE/privkey.pem" -pubout 2>/dev/null)" ]; then
    say "fullchain.pem and privkey.pem don't belong together."
    return 1
  fi
  cp "$SOURCE/fullchain.pem" "$ACTIVE/fullchain.pem" || return 1
  cp "$SOURCE/privkey.pem" "$ACTIVE/privkey.pem" || return 1
  say "in use until $(openssl x509 -in "$ACTIVE/fullchain.pem" -noout -enddate | cut -d= -f2)"
}

install_temporary() {
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 30 \
    -subj "/CN=$SITE_HOST" -addext "subjectAltName=DNS:$SITE_HOST" \
    -keyout "$ACTIVE/privkey.pem" -out "$ACTIVE/fullchain.pem" 2>/dev/null
  say "none found, so a temporary one is in use. Browsers will show a warning."
}

umask 077
mkdir -p "$ACTIVE"
known="$(state)"
install_real || install_temporary

(
  while sleep 60; do
    current="$(state)"
    [ "$current" = "$known" ] && continue
    known="$current"
    { install_real && nginx -t -q && nginx -s reload; } || say "nothing was changed."
  done
) &
