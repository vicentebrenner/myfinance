#!/bin/sh
# Monta o banco ao criar o contêiner: papéis do Neon, esquema de login e migrações.
set -e
run() { psql -qX -v ON_ERROR_STOP=1 -d postgres "$@" >/dev/null; }
run -U postgres -f /db/dev/roles.sql
run -U postgres -f /db/dev/neon_auth.sql
for file in /db/migrations/*.sql; do run -U neondb_owner -1 -f "$file"; done
