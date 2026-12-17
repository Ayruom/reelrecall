set -eu
dir=$(mktemp -d)
initdb -D "$dir/db" >/dev/null
pg_ctl -D "$dir/db" -l "$dir/log" -o "-k $dir -c listen_addresses='' " start
trap 'pg_ctl -D "$dir/db" stop; rm -rf "$dir"' EXIT
psql -h "$dir" -d postgres -v ON_ERROR_STOP=1 -f tests/db.sql
