#!/bin/sh
# Runs on every deploy: update the database, make sure the admin login exists, start the server.
set -e
cd /app/apps/backend/.medusa/server

echo "[start] applying database migrations"
npx medusa db:migrate

# First admin login. Set ADMIN_EMAIL and ADMIN_PASSWORD in Railway Variables for the first deploy,
# log in once, then delete both variables. Re-running is harmless if the user already exists.
if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  npx medusa user -e "$ADMIN_EMAIL" -p "$ADMIN_PASSWORD" >/dev/null 2>&1 \
    && echo "[start] admin user created" \
    || echo "[start] admin user already exists (left unchanged)"
fi

echo "[start] starting Medusa on port ${PORT:-9000}"
exec npx medusa start
