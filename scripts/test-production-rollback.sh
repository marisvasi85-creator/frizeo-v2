#!/bin/bash
# Rehearse Production migrations, then restore the pre-release dump.
# Local PostgreSQL only. Does not touch Production, Staging, or Stripe Live.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

DB_NAME="${FRIZEO_MIGRATION_TEST_DB:-frizeo_release_test}"
ROLLBACK_DB="${FRIZEO_ROLLBACK_DB:-frizeo_release_rollback}"
LOG_DIR="${FRIZEO_RELEASE_LOG_DIR:-/tmp/frizeo-release-rehearsal}"
DUMP="/tmp/frizeo-pre-release.dump"

if [[ "$DB_NAME" == *shsompeyazrvswnjmlmw* || "$ROLLBACK_DB" == *shsompeyazrvswnjmlmw* ]]; then
  echo "Refusing to run against Production."
  exit 1
fi

mkdir -p "$LOG_DIR"
FRIZEO_MIGRATION_TEST_DB="$DB_NAME" bash "$root/scripts/test-production-migrations.sh"

echo ">> Capturing the migrated database, then restoring it as rollback proof"
sudo -u postgres dropdb --if-exists "$ROLLBACK_DB"
rm -f "$DUMP"
sudo -u postgres pg_dump -Fc -d "$DB_NAME" -f "$DUMP"
sudo -u postgres createdb "$ROLLBACK_DB"
sudo -u postgres pg_restore --no-owner --dbname="$ROLLBACK_DB" "$DUMP"

sudo -u postgres psql -v ON_ERROR_STOP=1 -d "$ROLLBACK_DB" <<'SQL'
DO $$
DECLARE
  catalog text;
  salon_name text;
  booking_table boolean;
BEGIN
  SELECT entitlement_catalog INTO catalog
  FROM public.subscriptions
  WHERE tenant_id = '44444444-4444-4444-4444-444444444444';
  IF catalog IS DISTINCT FROM 'legacy_v1' THEN
    RAISE EXCEPTION 'rollback restore lost the legacy catalog: %', catalog;
  END IF;

  SELECT name INTO salon_name FROM public.tenants
  WHERE id = '44444444-4444-4444-4444-444444444444';
  IF salon_name IS DISTINCT FROM 'Salon Legacy' THEN
    RAISE EXCEPTION 'rollback restore lost the legacy salon';
  END IF;

  SELECT to_regclass('public.bookings') IS NOT NULL INTO booking_table;
  IF NOT booking_table THEN
    RAISE EXCEPTION 'rollback restore lost bookings';
  END IF;
END $$;
SQL

echo ">> Local rollback restore passed"
