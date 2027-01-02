#!/bin/bash
# Prepare a local Frizeo 3.0 environment. Does not touch Production, Staging, or Stripe Live.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

if [[ -f .env.local ]]; then
  echo ".env.local already exists. Leaving it unchanged."
else
  echo "Create .env.local from .env.example before starting Next.js."
fi

if [[ -f .env.local ]]; then
  url="$(grep -E '^NEXT_PUBLIC_SUPABASE_URL=' .env.local | tail -n1 | cut -d= -f2- || true)"
  case "$url" in
    *shsompeyazrvswnjmlmw*|*fanxxytfuhnakfdzwssd*)
      echo "Refusing local Frizeo 3.0 against a remote Supabase project."
      exit 1
      ;;
  esac
fi

echo "Local catalog needs:"
echo "  NEXT_PUBLIC_APP_URL=http://localhost:3000"
echo "  NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321"
echo "  FRIZEO_3_LOCAL=true"
echo "  Stripe Sandbox keys and STRIPE_PRICE_PRO_BASE_TEST / STRIPE_PRICE_EXTRA_BARBER_TEST"
echo "Keep FRIZEO_3_RELEASE unset. Keep Connect, WhatsApp, and live publishing off."
echo "Apply repo migrations to the local database, then run: npm run dev"
