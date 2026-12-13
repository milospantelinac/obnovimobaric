#!/bin/sh
# Runs once, when the database is empty. The application gets its own role, which owns its database
# but can't read files of the server, run programs or touch other databases.
set -eu

psql --set ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  --set role="$APP_DATABASE_USER" \
  --set password="$APP_DATABASE_PASSWORD" \
  --set database="$APP_DATABASE_NAME" <<'SQL'
CREATE ROLE :"role" LOGIN PASSWORD :'password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE :"database" OWNER :"role";
REVOKE CONNECT ON DATABASE :"database" FROM PUBLIC;
SQL
