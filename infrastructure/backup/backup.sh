#!/bin/sh
# Backups of the database and the photographs. Explained in docs/backup.md.
#
#   backup create             makes one now and proves that it can be restored
#   backup list
#   backup verify [name]      checks one again, without a name the newest
#   backup restore <name>     see "restore" below. Use infrastructure/scripts/restore.sh
#   backup schedule           what the container does by itself: one each night
#   backup healthy            for the health check: is there a fresh one that works?
#
# A backup is a folder:
#
#   2026-12-13T02-00-07Z/
#     database.dump           made by pg_dump
#     rows.txt                for each table the number of rows and a checksum of their contents
#     uploads/                the photographs. Files that were already in the previous backup are
#                             hard links to it, so they take up space only once
#     SHA256SUMS              of the first two files
#     verified                exists if the backup has passed the test
set -eu

BACKUPS=/backups
PHOTOGRAPHS=/data/uploads
SQL=/usr/local/share/backup
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
BACKUP_TIME="${BACKUP_TIME:-03:00}"

# A folder that Docker has created belongs to root. Everything after this runs as the same user as the
# API, because the photographs belong to it.
if [ "$(id -u)" = 0 ]; then
  chown 1000:1000 "$BACKUPS"
  exec gosu 1000:1000 "$0" "$@"
fi
umask 077
chmod 700 "$BACKUPS"

say() {
  echo "$(date '+%Y-%m-%d %H:%M:%S') $*"
}

fail() {
  say "ERROR: $*" >&2
  exit 1
}

# Only one at a time, also when one is started by hand during the nightly one.
lock() {
  [ -z "${BACKUP_LOCKED:-}" ] || return 0
  exec 9> "$BACKUPS/.lock"
  flock -n 9 || fail "another backup or restore is running."
  export BACKUP_LOCKED=1
}

sql() {
  psql --no-psqlrc --quiet --tuples-only --no-align --set ON_ERROR_STOP=1 "$@"
}

# --- Names ----------------------------------------------------------------------------------------

# All complete backups, the oldest first.
all() {
  (
    cd "$BACKUPS"
    ls -d [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]-[0-9][0-9]-[0-9][0-9]Z 2>/dev/null
  ) || true
}

newest() {
  all | tail -n 1
}

seconds_of() {
  date -u -D '%Y-%m-%dT%H-%M-%SZ' -d "$1" +%s
}

must_exist() {
  all | grep -Fqx -- "$1" || fail "there is no backup \"$1\". Run \"backup list\" to see them."
}

# --- Create ---------------------------------------------------------------------------------------

create() {
  lock
  name="$(date -u +%Y-%m-%dT%H-%M-%SZ)"
  partial="$BACKUPS/.partial-$name"
  previous="$(newest)"

  # What an interrupted run has left behind.
  rm -rf "$BACKUPS"/.partial-*
  mkdir "$partial"

  # First the database, then the files. A photograph that is added in between is simply in the next
  # backup. In the other order the database could name a file that is missing.
  TARGET="$partial" sql --file "$SQL/dump.sql" > "$partial/rows.txt"
  [ ! -e "$partial/failed" ] || fail "pg_dump has not finished."
  rsync --archive --exclude='.incoming-*' ${previous:+--link-dest="$BACKUPS/$previous/uploads"} \
    "$PHOTOGRAPHS/" "$partial/uploads/"
  (cd "$partial" && sha256sum database.dump rows.txt > SHA256SUMS)

  # Only now it has a name under which the other commands find it.
  mv "$partial" "$BACKUPS/$name"
  say "created $name"
  verify "$name"
}

# --- Verify ---------------------------------------------------------------------------------------

has_tables() {
  [ "$(sql --dbname "$1" --command "SELECT to_regclass('\"ReconstructionProject\"') IS NOT NULL")" = t ]
}

check_files() {
  (cd "$BACKUPS/$1" && sha256sum -c -s SHA256SUMS) || fail "$1 is damaged: wrong checksum."
}

# compare_rows <database> <backup>
compare_rows() {
  sql --dbname "$1" --file "$SQL/rows.sql" > /tmp/rows.txt
  if ! cmp -s /tmp/rows.txt "$BACKUPS/$2/rows.txt"; then
    diff "$BACKUPS/$2/rows.txt" /tmp/rows.txt >&2 || true
    fail "$2 doesn't contain the same rows as the database had when it was made."
  fi
}

# Restores into a database of its own and compares. Until somebody has tried that, a backup is only a
# hope.
verify() {
  lock
  name="${1:-$(newest)}"
  [ -n "$name" ] || fail "there are no backups yet."
  must_exist "$name"
  check_files "$name"

  scratch="verify_$(date +%s)_$$"
  trap 'dropdb --if-exists "$scratch"' EXIT
  createdb "$scratch"
  pg_restore --dbname="$scratch" --no-owner --no-privileges --exit-on-error \
    "$BACKUPS/$name/database.dump"
  compare_rows "$scratch" "$name"

  photographs=0
  if has_tables "$scratch"; then
    sql --dbname "$scratch" --file "$SQL/photographs.sql" > /tmp/photographs.txt
    while read -r key; do
      photographs=$((photographs + 1))
      path="uploads/$(echo "$key" | cut -c1-2)/$key"
      [ -n "$(ls "$BACKUPS/$name/$path" 2>/dev/null)" ] && continue
      # Deleted on the site while the backup was being made, which is fine, or lost, which isn't.
      [ ! -e "$PHOTOGRAPHS/${path#uploads/}" ] || fail "$name has no files for photograph $key."
      say "warning: photograph $key is in the database, but not on the disk"
    done < /tmp/photographs.txt
  fi

  dropdb "$scratch"
  trap - EXIT
  touch "$BACKUPS/$name/verified"
  say "verified $name: $(wc -l < "$BACKUPS/$name/rows.txt") tables, $photographs photographs"
}

# --- Restore --------------------------------------------------------------------------------------

# later <name> <columns> <query>: copies something from the present database next to the restored one.
later() {
  sql --dbname "$fresh" --command "CREATE TABLE later.$1 ($2)"
  sql --dbname "$PGDATABASE" --command "COPY ($3) TO STDOUT" \
    | sql --dbname "$fresh" --command "COPY later.$1 FROM STDIN"
}

# Puts the database and the photographs back to the state of a backup. The present state is saved
# first, and the site never sees a half restored database: the new one takes the place of the old one
# in a single step at the end.
#
# What people have withdrawn since then stays withdrawn: erased accounts, hidden phone numbers,
# projects and photographs (later.sql). With --as-it-was it comes back too. That is only right if
# those things were lost by mistake, because they are the reason for restoring.
#
# --without-safety-copy is for a database that can't be read any more.
restore() {
  lock
  name="${1:-}"
  [ -n "$name" ] || fail "which one? Run \"backup list\" to see them."
  shift
  as_it_was=no
  safety_copy=yes
  for option in "$@"; do
    case "$option" in
      --as-it-was) as_it_was=yes ;;
      --without-safety-copy) safety_copy=no ;;
      *) fail "unknown option $option" ;;
    esac
  done
  must_exist "$name"
  check_files "$name"

  others="$(sql --dbname postgres --set database="$PGDATABASE" --file - <<'EOF'
SELECT count(*) FROM pg_stat_activity WHERE datname = :'database';
EOF
)"
  [ "$others" = 0 ] || fail "the site is still using the database. Use infrastructure/scripts/restore.sh."

  if [ "$safety_copy" = yes ]; then
    say "saving the present state first"
    "$0" create
  fi

  say "restoring $name"
  fresh="restore_$(date +%s)_$$"
  trap 'dropdb --if-exists "$fresh"' EXIT
  createdb --owner="$APP_DATABASE_USER" "$fresh"
  pg_restore --dbname="$fresh" --role="$APP_DATABASE_USER" --no-owner --no-privileges \
    --exit-on-error "$BACKUPS/$name/database.dump"
  compare_rows "$fresh" "$name"

  if has_tables "$fresh"; then
    if [ "$as_it_was" = no ] && has_tables "$PGDATABASE"; then
      sql --dbname "$fresh" --command 'CREATE SCHEMA later'
      later account 'id uuid, status text, reason text, erase_at timestamp, password text' \
        'SELECT id, status, "suspensionReason", "deletionScheduledFor", "passwordHash" FROM "User"'
      later erased 'id uuid' \
        "SELECT DISTINCT \"entityId\" FROM \"AuditLog\" WHERE action = 'ACCOUNT_ERASED'"
      later project 'id uuid, status text, moderation text' \
        'SELECT id, status, "moderationStatus" FROM "ReconstructionProject"'
      later decision 'project_id uuid, action text, reason text, created_at timestamp' \
        'SELECT "projectId", action, reason, "createdAt" FROM "ModerationRecord"'
      later contact 'project_id uuid, phone text' 'SELECT "projectId", phone FROM "ProjectContact"'
      later image 'id uuid, hidden_at timestamp, reason text' \
        'SELECT id, "hiddenAt", "hiddenReason" FROM "ProjectImage"'
      later post 'id uuid, hidden_at timestamp' 'SELECT id, "hiddenAt" FROM "ProjectUpdate"'
      later organization 'id uuid, status text, recognition boolean, contact boolean' \
        'SELECT id, status, "recognitionConsent", "contactPublic" FROM "Organization"'
      later provider 'id uuid, status text, active boolean' \
        'SELECT id, status, "isActive" FROM "HelpProvider"'
      taken="$(date -u -d "@$(seconds_of "$name")" '+%Y-%m-%d %H:%M:%S')"
      sql --dbname "$fresh" --set taken="$taken" --file "$SQL/later.sql"
    fi
    sql --dbname "$fresh" --set name="$name" --file "$SQL/after-restore.sql"
  fi

  # Photographs that are newer than the backup stay for a day. Then the API removes those that nothing
  # in the database points to.
  rsync --archive --ignore-existing "$BACKUPS/$name/uploads/" "$PHOTOGRAPHS/"

  old="old_$(date +%s)_$$"
  sql --dbname postgres --set fresh="$fresh" --set old="$old" --set live="$PGDATABASE" --file - <<'EOF'
REVOKE CONNECT ON DATABASE :"fresh" FROM PUBLIC;
BEGIN;
ALTER DATABASE :"live" RENAME TO :"old";
ALTER DATABASE :"fresh" RENAME TO :"live";
COMMIT;
EOF
  trap - EXIT
  dropdb "$old"
  say "restored $name"
}

# --- Every night ----------------------------------------------------------------------------------

prune() {
  lock
  now="$(date +%s)"
  newest="$(newest)"
  for name in $(all); do
    [ "$name" != "$newest" ] || continue
    # An hour less, so that the one from exactly two weeks ago is included.
    if [ $((now - $(seconds_of "$name"))) -ge $((RETENTION_DAYS * 86400 - 3600)) ]; then
      rm -rf "${BACKUPS:?}/$name"
      say "removed $name"
    fi
  done
}

# Is there no backup since the last time that one should have been made?
is_due() {
  newest="$(newest)"
  [ -n "$newest" ] || return 0
  now="$(date +%s)"
  planned="$(date -d "$(date +%Y-%m-%d) $BACKUP_TIME" +%s)"
  [ "$planned" -le "$now" ] || planned=$((planned - 86400))
  [ "$(seconds_of "$newest")" -lt "$planned" ]
}

schedule() {
  trap 'exit 0' TERM INT
  say "one backup each night at $BACKUP_TIME, kept for $RETENTION_DAYS days"
  attempt=0
  while :; do
    if is_due && [ $(($(date +%s) - attempt)) -ge 3600 ]; then
      attempt="$(date +%s)"
      # Old ones are removed only when the new one has passed its test.
      { "$0" create && "$0" prune; } || say "ERROR: no backup was made. Next attempt in an hour." >&2
    fi
    sleep 30 &
    wait $!
  done
}

healthy() {
  newest="$(newest)"
  [ -n "$newest" ] || return 1
  [ -n "$(find "$BACKUPS/$newest/verified" -mmin -1560 2>/dev/null)" ]
}

list() {
  for name in $(all); do
    state="not verified"
    [ ! -e "$BACKUPS/$name/verified" ] || state="verified"
    echo "$name  $state  database $(du -h "$BACKUPS/$name/database.dump" | cut -f1)"
  done
  echo "All together: $(du -sh "$BACKUPS" | cut -f1)"
}

command="${1:-}"
[ $# -eq 0 ] || shift
case "$command" in
  create | list | verify | restore | schedule | prune | healthy) "$command" "$@" ;;
  *)
    echo "Usage: backup create | list | verify [name] | restore <name> | schedule | healthy" >&2
    exit 2
    ;;
esac
