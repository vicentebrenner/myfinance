#!/usr/bin/env bash
# Testes do banco num Postgres descartável: npm run db:test [nome]
set -euo pipefail
cd "$(dirname "$0")"
name=myfinance-testdb
docker build -q -t $name dev >/dev/null
docker rm -f $name >/dev/null 2>&1 || true
docker run -d --rm --name $name -e POSTGRES_HOST_AUTH_METHOD=trust $name >/dev/null
trap 'docker rm -f $name >/dev/null' EXIT
sql() { docker exec -i $name psql -h 127.0.0.1 -qXAt -v ON_ERROR_STOP=1 "$@"; }
until docker exec $name pg_isready -qh 127.0.0.1; do sleep 0.3; done
sql -U postgres < dev/roles.sql
sql -U postgres < dev/neon_auth.sql
for file in migrations/*.sql; do sql -U neondb_owner -d postgres -1 < "$file" >/dev/null; done
sql -U postgres < dev/test_helpers.sql
failed=0
for file in tests/*${1:-}*.sql; do
  out=$(sql -U neondb_owner -d postgres < "$file" 2>&1) || true
  plan=$(grep -oEm1 '^1\.\.[0-9]+' <<<"$out" | cut -c4- || true)
  ok=$(grep -c '^ok ' <<<"$out" || true)
  if [[ -n $plan && $plan == "$ok" ]]; then echo "ok   $(basename "$file") $ok"; else
    failed=1; echo "FAIL $(basename "$file") $ok/${plan:-?}"; grep -vE '^(ok |1\.\.|$)' <<<"$out" | head -12
  fi
done
exit $failed
