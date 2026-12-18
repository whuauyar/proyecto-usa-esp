#!/bin/sh
# Arranque en producción: migraciones, puesta en marcha (si está configurada) y servidor.
set -e

node ace migration:run --force

# Crea el superadmin y BBB si se definieron las variables (SUPERADMIN_*, BBB_ADMIN_*).
# Sin ninguna, no hace nada; con algunas sí y otras no, falla y el despliegue lo muestra.
node ace setup:production --if-configured

# Versiones reducidas (WebP) de las fotos que aún no las tienen, en segundo plano:
# es idempotente y no retrasa el arranque. El resultado queda en los logs.
node ace images:generate-variants &

exec node bin/server.js
