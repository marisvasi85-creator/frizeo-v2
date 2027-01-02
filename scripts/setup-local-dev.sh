#!/bin/bash
# Prepare a local Frizeo 3.0 environment. Does not touch Production, Staging, or Stripe Live.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

refuse_remote_url() {
  local url="$1"
  case "$url" in
    *shsompeyazrvswnjmlmw*|*fanxxytfuhnakfdzwssd*)
      echo "Refusing local Frizeo 3.0 against a remote Supabase project."
      exit 1
      ;;
  esac
}

if [[ -f .env.local ]]; then
  url="$(grep -E '^NEXT_PUBLIC_SUPABASE_URL=' .env.local | tail -n1 | cut -d= -f2- || true)"
  refuse_remote_url "$url"
  echo ".env.local already exists. Leaving secrets unchanged."
else
  echo "No .env.local yet. It will be created after local Supabase starts."
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required for local Supabase. Install Docker Desktop, then rerun this script."
  exit 1
fi

if ! command -v supabase >/dev/null 2>&1; then
  echo "Supabase CLI is required. Install it, then rerun this script."
  echo "  brew install supabase/tap/supabase"
  exit 1
fi

echo "Starting local Supabase"
# The CLI records migrations by the date prefix. Several files share 20260710
# and 20260724, so `supabase start` / `db reset` cannot apply this history.
# Boot the stack first, then apply the files with scripts/db-local-setup.sh.
if ! supabase status >/dev/null 2>&1; then
  hold="$(mktemp -d "${TMPDIR:-/tmp}/frizeo-migrations.XXXXXX")"
  restore_migrations() {
    local file
    for file in "$hold"/*.sql; do
      [[ -e "$file" ]] || continue
      mv "$file" "$root/supabase/migrations/"
    done
    rm -f "$root/supabase/migrations/.keep"
    rmdir "$hold" 2>/dev/null || true
  }
  trap restore_migrations EXIT
  mv "$root"/supabase/migrations/*.sql "$hold"/
  supabase start
  restore_migrations
  trap - EXIT
fi

status_env="$(supabase status -o env)"
api_url="$(printf '%s\n' "$status_env" | awk -F= '/^API_URL=/{print $2}' | tr -d '"')"
anon_key="$(printf '%s\n' "$status_env" | awk -F= '/^ANON_KEY=/{print $2}' | tr -d '"')"
service_key="$(printf '%s\n' "$status_env" | awk -F= '/^SERVICE_ROLE_KEY=/{print $2}' | tr -d '"')"

if [[ -z "$api_url" || -z "$anon_key" || -z "$service_key" ]]; then
  echo "Could not read local Supabase keys from supabase status."
  exit 1
fi
refuse_remote_url "$api_url"

if [[ ! -f .env.local ]]; then
  umask 077
  cat > .env.local <<EOF
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=${api_url}
NEXT_PUBLIC_SUPABASE_ANON_KEY=${anon_key}
SUPABASE_URL=${api_url}
SUPABASE_SERVICE_ROLE_KEY=${service_key}
FRIZEO_3_LOCAL=true
FRIZEO_3_RELEASE=
STRIPE_PRICE_PRO_BASE_TEST=price_1UqUMoCbCZEPbUud517FSduJ
STRIPE_PRICE_EXTRA_BARBER_TEST=price_1UqUMuCbCZEPbUuducXcPkmi
EOF
  echo "Wrote .env.local for local Supabase. Add Stripe Sandbox keys before billing tests."
else
  if ! grep -q '^FRIZEO_3_LOCAL=true$' .env.local; then
    echo "Add FRIZEO_3_LOCAL=true to .env.local. Keep FRIZEO_3_RELEASE unset."
  fi
fi

echo "Applying repo migrations to the local database"
bash "$root/scripts/db-local-setup.sh"

echo "Local catalog needs:"
echo "  NEXT_PUBLIC_APP_URL=http://localhost:3000"
echo "  NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321"
echo "  FRIZEO_3_LOCAL=true"
echo "  Stripe Sandbox keys and STRIPE_PRICE_PRO_BASE_TEST / STRIPE_PRICE_EXTRA_BARBER_TEST"
echo "Keep FRIZEO_3_RELEASE unset. Keep Connect, WhatsApp, and live publishing off."
echo "Then run: npm run dev"
