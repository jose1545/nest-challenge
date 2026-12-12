#!/bin/sh
set -eu
node dist/scripts/migrate.js
if [ -n "${INITIAL_ADMIN_EMAIL:-}" ] || [ -n "${INITIAL_ADMIN_PASSWORD:-}" ]; then
  node dist/scripts/seed-admin.js
  unset INITIAL_ADMIN_EMAIL INITIAL_ADMIN_PASSWORD
fi
exec "$@"
