#!/usr/bin/env bash
set -euo pipefail
export PATH="$(pg_config --bindir):$PATH"
# No TCP listener. Only this user can reach the private socket.
dir=$(mktemp -d /tmp/sayback.XXXXXXXX)
cleanup() {
  if [[ -f "$dir/data/postmaster.pid" ]]; then
    pg_ctl -D "$dir/data" -m immediate -w stop
  fi
  node -e "require('node:fs').rmSync(process.argv[1], {recursive:true})" "$dir"
}
trap cleanup EXIT
initdb -D "$dir/data" -U postgres --no-locale -E UTF8 -A trust > /dev/null
pg_ctl -D "$dir/data" -l "$dir/log" -o "-k $dir -h '' -p 5432" -w start
env -i PATH="$PATH" psql -X -h "$dir" -p 5432 -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -c 'CREATE ROLE anon; CREATE ROLE authenticated;' \
  -f prisma/setup.sql -f prisma/rls.sql -f prisma/visits.sql -f prisma/streak.sql -f prisma/activity.sql
export SAYBACK_TEST_SOCKET="$dir"
unset DATABASE_URL PGHOSTADDR PGSERVICE PGSSLMODE
"$@"
