#!/bin/sh
# Puts the site back to the state of a backup. On the server, in the folder of the project:
#
#   sh infrastructure/scripts/restore.sh                          shows the backups
#   sh infrastructure/scripts/restore.sh 2026-12-13T02-00-07Z     restores one
#
# The present state is saved first. Visitors see a short notice until the site is back, and everybody
# has to sign in again. The options --as-it-was and --without-safety-copy are explained in
# docs/backup.md.
set -eu
cd "$(dirname "$0")/../.."

# COMPOSE_OPTIONS is for the test of this script. Splitting it into words is intended.
compose() {
  # shellcheck disable=SC2086
  docker compose ${COMPOSE_OPTIONS:-} "$@"
}

if [ $# -eq 0 ]; then
  compose exec -T backup backup list
  exit 0
fi

# nginx stays and shows the notice. Whatever happens next, the site is started again: if restoring
# fails, the database is still the old one.
trap 'compose up -d' EXIT
compose stop frontend backend
compose exec -T backup backup restore "$@"
