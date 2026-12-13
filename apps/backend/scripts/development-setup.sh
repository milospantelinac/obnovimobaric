#!/bin/sh
# The "setup" container of docker-compose.yml. The sources are mounted into it, so the code is built
# again here: the one in the image may be older.
set -eu
cd /app

npm run build -w @obnovimo/shared
npm run build -w @obnovimo/backend
npm run db:migrate -w @obnovimo/backend
npm run db:reference -w @obnovimo/backend

if [ "${DEMO_DATA:-true}" = "true" ]; then
  npm run db:seed -w @obnovimo/backend
fi
