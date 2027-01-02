#!/usr/bin/env bash
# Local-only migration rehearsal for the production release.
# Does not touch Supabase Production or Staging.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB_NAME="${FRIZEO_MIGRATION_TEST_DB:-frizeo_release_test}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)
LOG_DIR="${TMPDIR:-/tmp}/frizeo-migration-logs"
mkdir -p "$LOG_DIR"

echo ">> Recreating local database ${DB_NAME}"
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB_NAME}' AND pid <> pg_backend_pid();" >/dev/null
sudo -u postgres dropdb --if-exists "$DB_NAME"
sudo -u postgres createdb "$DB_NAME"

"${PSQL[@]}" -d "$DB_NAME" <<'SQL'
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY,
  email text,
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz,
  raw_user_meta_data jsonb,
  created_at timestamptz DEFAULT now()
);
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'service_role'::text $$;
CREATE SCHEMA IF NOT EXISTS storage;
CREATE TABLE IF NOT EXISTS storage.buckets (
  id text PRIMARY KEY,
  name text,
  public boolean,
  file_size_limit bigint,
  allowed_mime_types text[]
);
CREATE TABLE IF NOT EXISTS storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text,
  name text,
  created_at timestamptz DEFAULT now()
);
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
SQL

apply_file() {
  local file="$1"
  local base apply_path
  base="$(basename "$file")"
  apply_path="$file"
  echo ">> $base"
  # Historical lifecycle seed uses ON CONFLICT (template_key), while the
  # existing unique index is partial. Production already applied this file.
  # The local rehearsal keeps the committed migration unchanged.
  if [[ "$base" == "20260909140000_lifecycle_v2_templates_and_automations.sql" ]]; then
    apply_path="$LOG_DIR/$base"
    sed 's/ON CONFLICT (template_key) DO NOTHING;/ON CONFLICT (template_key) WHERE template_key IS NOT NULL DO NOTHING;/' "$file" >"$apply_path"
    # Same trigger guard used by later email-copy migrations.
    sed -i 's/^BEGIN;$/BEGIN;\nALTER TABLE public.marketing_email_templates DISABLE TRIGGER protect_system_marketing_template;/' "$apply_path"
    printf '\nALTER TABLE public.marketing_email_templates ENABLE TRIGGER protect_system_marketing_template;\n' >>"$apply_path"
  fi
  if ! "${PSQL[@]}" -d "$DB_NAME" -f "$apply_path" >"$LOG_DIR/$base.log" 2>&1; then
    echo "Migration failed: $base"
    tail -n 40 "$LOG_DIR/$base.log"
    exit 1
  fi
}

ordered_migrations() {
  local f base
  for f in "$ROOT"/supabase/migrations/*.sql; do
    base="$(basename "$f")"
    case "$base" in
      *backfill*) printf '%s\t%s\n' "${base%%_*}~${base}" "$f" ;;
      *) printf '%s\t%s\n' "${base%%_*} ${base}" "$f" ;;
    esac
  done | LC_ALL=C sort | cut -f2-
}

echo ">> Applying migrations through the current production review schema"
while IFS= read -r file; do
  [ -z "$file" ] && continue
  base="$(basename "$file")"
  if [[ "$base" > "20261211120000_barber_reviews.sql" ]]; then
    break
  fi
  apply_file "$file"
done < <(ordered_migrations)

echo ">> Seeding a legacy paid salon before Frizeo 3.0 entitlements"
"${PSQL[@]}" -d "$DB_NAME" <<'SQL'
INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('55555555-5555-5555-5555-555555555555', 'legacy@example.test', now());

INSERT INTO public.tenants (id, name, slug)
VALUES ('44444444-4444-4444-4444-444444444444', 'Salon Legacy', 'salon-legacy');

INSERT INTO public.subscriptions (tenant_id, plan_id, status)
SELECT
  '44444444-4444-4444-4444-444444444444',
  id,
  'active'
FROM public.plans
WHERE slug = 'pro';

INSERT INTO public.barbers (user_id, tenant_id, display_name, slug, active)
VALUES (
  '55555555-5555-5555-5555-555555555555',
  '44444444-4444-4444-4444-444444444444',
  'Ana',
  'ana',
  true
);
SQL

echo ">> Applying remaining release migrations"
while IFS= read -r file; do
  [ -z "$file" ] && continue
  base="$(basename "$file")"
  if [[ "$base" > "20261211120000_barber_reviews.sql" ]]; then
    apply_file "$file"
  fi
done < <(ordered_migrations)

echo ">> Checking legacy catalog and salon data"
"${PSQL[@]}" -d "$DB_NAME" <<'SQL'
DO $$
DECLARE
  catalog text;
  salon_name text;
  barber_count int;
  dpa_ok boolean;
  welcome_on boolean;
  whatsapp_credits int;
BEGIN
  SELECT entitlement_catalog INTO catalog
  FROM public.subscriptions
  WHERE tenant_id = '44444444-4444-4444-4444-444444444444';
  IF catalog IS DISTINCT FROM 'legacy_v1' THEN
    RAISE EXCEPTION 'legacy catalog was not preserved: %', catalog;
  END IF;

  SELECT name INTO salon_name FROM public.tenants
  WHERE id = '44444444-4444-4444-4444-444444444444';
  IF salon_name IS DISTINCT FROM 'Salon Legacy' THEN
    RAISE EXCEPTION 'salon row changed';
  END IF;

  SELECT count(*) INTO barber_count FROM public.barbers
  WHERE tenant_id = '44444444-4444-4444-4444-444444444444' AND active;
  IF barber_count <> 1 THEN
    RAISE EXCEPTION 'barber row missing';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'salon_dpa_acceptances_version'
      AND pg_get_constraintdef(oid) LIKE '%dpa-2027-01-03%'
  ) INTO dpa_ok;
  IF NOT dpa_ok THEN
    RAISE EXCEPTION 'production DPA version missing from constraint';
  END IF;

  SELECT enabled INTO welcome_on FROM public.phase6_policy WHERE id;
  IF welcome_on IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'welcome pack must stay disabled';
  END IF;

  SELECT coalesce((credits->>'whatsapp')::int, 0) INTO whatsapp_credits
  FROM public.phase6_policy WHERE id;
  IF whatsapp_credits <> 0 THEN
    RAISE EXCEPTION 'whatsapp credits must stay paused';
  END IF;
END $$;
SQL

echo ">> Local migration rehearsal passed"
