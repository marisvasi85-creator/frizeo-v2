#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# Local-only database bootstrap for Frizeo.
#
# The repo's supabase/migrations are incremental and several share the same
# date-only version prefix (e.g. two 20260710_*.sql), which the Supabase CLI
# migration runner (`supabase db reset`) cannot track (duplicate version key).
# This script instead applies the schema directly with psql, in filename order.
# The reconstructed July base schema is kept in archive/schema and is not applied.
#
# Requires: local Supabase running (`supabase start`) so the db container exists.
# Usage: bash scripts/db-local-setup.sh
# WARNING: this DROPS and recreates the public schema (local dev data is lost).
# -----------------------------------------------------------------------------
set -euo pipefail

DB_CONTAINER="${SUPABASE_DB_CONTAINER:-supabase_db_workspace}"
MIGRATIONS_DIR="$(cd "$(dirname "$0")/.." && pwd)/supabase/migrations"

run_sql() { docker exec -i "$DB_CONTAINER" psql -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }

echo ">> Resetting public schema..."
run_sql <<'SQL'
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON SCHEMA public TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres, anon, authenticated, service_role;
SQL

# Apply in filename order, but push any *backfill* migration to the end of its
# same-date group (a backfill depends on the schema created that same date, and
# these files share a date-only version prefix so plain sort can misorder them).
# Keep the case statement out of $() — bash closes the substitution on the
# pattern's closing parenthesis and then fails on `;;`.
ordered_migrations() {
  local f base
  for f in "$MIGRATIONS_DIR"/*.sql; do
    base=$(basename "$f")
    case "$base" in
      *backfill*) printf '%s\t%s\n' "${base%%_*}~${base}" "$f" ;;
      *)          printf '%s\t%s\n' "${base%%_*} ${base}" "$f" ;;
    esac
  done | LC_ALL=C sort | cut -f2-
}
ordered="$(ordered_migrations)"

apply_file() {
  local file="$1"
  local base apply_path
  base="$(basename "$file")"
  apply_path="$file"
  echo ">> Applying $base"
  # Historical lifecycle seed uses ON CONFLICT (template_key), while the
  # existing unique index is partial. Production already applied this file.
  # Local bootstrap keeps the committed migration unchanged.
  if [[ "$base" == "20260909140000_lifecycle_v2_templates_and_automations.sql" ]]; then
    apply_path="$(mktemp "${TMPDIR:-/tmp}/frizeo-lifecycle.XXXXXX.sql")"
    sed 's/ON CONFLICT (template_key) DO NOTHING;/ON CONFLICT (template_key) WHERE template_key IS NOT NULL DO NOTHING;/' "$file" >"$apply_path"
    sed -i.bak 's/^BEGIN;$/BEGIN;\
ALTER TABLE public.marketing_email_templates DISABLE TRIGGER protect_system_marketing_template;/' "$apply_path"
    rm -f "$apply_path.bak"
    printf '\nALTER TABLE public.marketing_email_templates ENABLE TRIGGER protect_system_marketing_template;\n' >>"$apply_path"
  fi
  run_sql < "$apply_path"
  if [[ "$apply_path" != "$file" ]]; then
    rm -f "$apply_path"
  fi
}

while IFS= read -r f; do
  [ -z "$f" ] && continue
  apply_file "$f"
done <<< "$ordered"

echo ">> Granting privileges on newly created objects to API roles..."
run_sql <<'SQL'
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
SQL

echo ">> Done. Schema applied."
