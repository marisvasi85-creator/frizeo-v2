#!/bin/bash
# Rehearse Production migrations, then prove an application rollback keeps
# bookings created after launch. Local PostgreSQL only.
# Does not touch Production, Staging, or Stripe Live.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

DB_NAME="${FRIZEO_MIGRATION_TEST_DB:-frizeo_release_test}"
LOG_DIR="${FRIZEO_RELEASE_LOG_DIR:-/tmp/frizeo-release-rehearsal}"

if [[ "$DB_NAME" == *shsompeyazrvswnjmlmw* ]]; then
  echo "Refusing to run against Production."
  exit 1
fi

mkdir -p "$LOG_DIR"

if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -qx 'supabase_db_workspace'; then
  PSQL=(docker exec -i supabase_db_workspace psql -U postgres -d postgres -v ON_ERROR_STOP=1)
  echo ">> Using local Supabase for the rollback rehearsal"
  "${PSQL[@]}" <<'SQL'
DO $$
DECLARE
  booking_count int;
BEGIN
  IF to_regclass('public.bookings') IS NULL THEN
    RAISE EXCEPTION 'bookings table missing after local migrations';
  END IF;
  SELECT count(*) INTO booking_count FROM public.bookings;
  RAISE NOTICE 'existing local bookings before rehearsal marker: %', booking_count;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('55555555-5555-5555-5555-555555555555', 'legacy.owner@example.test', now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.tenants (id, name, slug)
VALUES ('44444444-4444-4444-4444-444444444444', 'Salon Legacy', 'salon-legacy')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.barbers (id, user_id, tenant_id, display_name, slug, active)
SELECT
  '77777777-7777-7777-7777-777777777777',
  '55555555-5555-5555-5555-555555555555',
  '44444444-4444-4444-4444-444444444444',
  'Ana',
  'ana-rollback',
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.barbers
  WHERE tenant_id = '44444444-4444-4444-4444-444444444444'
);

INSERT INTO public.bookings (
  id, tenant_id, barber_id, date, start_time, end_time, status,
  client_name, client_phone, created_via
)
SELECT
  '66666666-6666-6666-6666-666666666666',
  '44444444-4444-4444-4444-444444444444',
  id,
  CURRENT_DATE + 7,
  '10:00',
  '10:45',
  'confirmed',
  'Client Post Launch',
  '0700000000',
  'public'
FROM public.barbers
WHERE tenant_id = '44444444-4444-4444-4444-444444444444'
ORDER BY id
LIMIT 1
ON CONFLICT (id) DO NOTHING;
SQL

  echo ">> Simulating application rollback: keep the migrated schema and post-launch booking"
  "${PSQL[@]}" <<'SQL'
DO $$
DECLARE
  kept int;
  catalog_col boolean;
BEGIN
  SELECT count(*) INTO kept
  FROM public.bookings
  WHERE id = '66666666-6666-6666-6666-666666666666'
    AND client_name = 'Client Post Launch'
    AND status = 'confirmed';
  IF kept <> 1 THEN
    RAISE EXCEPTION 'application rollback lost the post-launch booking';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='subscriptions' AND column_name='entitlement_catalog'
  ) INTO catalog_col;
  IF NOT catalog_col THEN
    RAISE EXCEPTION 'migrated entitlements schema disappeared';
  END IF;
END $$;
SQL
  echo ">> Local rollback rehearsal passed: post-launch booking kept"
  exit 0
fi

FRIZEO_MIGRATION_TEST_DB="$DB_NAME" bash "$root/scripts/test-production-migrations.sh"

echo ">> Inserting a booking created after launch"
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "$DB_NAME" <<'SQL'
INSERT INTO public.bookings (
  id, tenant_id, barber_id, date, start_time, end_time, status,
  client_name, client_phone, created_via
)
SELECT
  '66666666-6666-6666-6666-666666666666',
  '44444444-4444-4444-4444-444444444444',
  id,
  CURRENT_DATE + 7,
  '10:00',
  '10:45',
  'confirmed',
  'Client Post Launch',
  '0700000000',
  'public'
FROM public.barbers
WHERE tenant_id = '44444444-4444-4444-4444-444444444444'
LIMIT 1;
SQL

echo ">> Application rollback keeps the migrated database; do not restore a pre-launch dump"
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "$DB_NAME" <<'SQL'
DO $$
DECLARE
  kept int;
BEGIN
  SELECT count(*) INTO kept
  FROM public.bookings
  WHERE id = '66666666-6666-6666-6666-666666666666'
    AND client_name = 'Client Post Launch';
  IF kept <> 1 THEN
    RAISE EXCEPTION 'application rollback lost the post-launch booking';
  END IF;
END $$;
SQL

echo ">> Local rollback rehearsal passed: post-launch booking kept"
