#!/bin/bash
# Levanta un Postgres 16 desechable en /tmp/ca_pg y aplica backend/supabase.sql
set -e
BIN=/usr/lib/postgresql/16/bin
AQUI="$(cd "$(dirname "$0")" && pwd)"
if ! su postgres -c "$BIN/pg_ctl -D /tmp/ca_pg status" >/dev/null 2>&1; then
  rm -rf /tmp/ca_pg && mkdir -p /tmp/ca_pg && chown postgres /tmp/ca_pg
  su postgres -c "$BIN/initdb -D /tmp/ca_pg -A trust -E UTF8 --locale=C.UTF-8" >/dev/null
  su postgres -c "$BIN/pg_ctl -D /tmp/ca_pg -o '-p 54329 -k /tmp -c listen_addresses=' -l /tmp/ca_pg.log -w start" >/dev/null
fi
P="psql -h /tmp -p 54329 -U postgres -v ON_ERROR_STOP=1 -q"
$P -d postgres -c "drop database if exists cronoactiv" -c "create database cronoactiv"
$P -d postgres -tc "select 1 from pg_roles where rolname='anon'" | grep -q 1 || $P -d postgres -c "create role anon nologin" -c "create role authenticated nologin" -c "create role puente login" -c "grant anon to puente"
cp "$AQUI/../../backend/supabase.sql" /tmp/ca_supabase.sql && chmod 644 /tmp/ca_supabase.sql
$P -d cronoactiv -f /tmp/ca_supabase.sql
$P -d cronoactiv -f /tmp/ca_supabase.sql   # dos veces: debe poder reaplicarse
$P -d cronoactiv -c "grant usage on schema public to anon, authenticated"
echo "pg listo"
