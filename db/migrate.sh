#!/usr/bin/env bash
# Aplica no banco de DATABASE_URL as migrações que faltam, cada uma inteira ou nada.
# Com --list, só mostra quais faltam.
set -euo pipefail
cd "$(dirname "$0")/migrations"
sql() { psql "$DATABASE_URL" -qXAt -v ON_ERROR_STOP=1 "$@"; }
applied=''
if [[ $(sql -c "select to_regclass('ops.migrations') is not null") == t ]]; then
  applied=$(sql -c 'select name from ops.migrations')
fi
for file in *.sql; do
  grep -qxF "$file" <<<"$applied" && continue
  if [[ ${1:-} == --list ]]; then echo "$file"; continue; fi
  sql -1 -f "$file" -c "insert into ops.migrations (name) values ('$file')" >/dev/null
  echo "aplicada: $file"
done
