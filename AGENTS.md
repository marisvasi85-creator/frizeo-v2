# AGENTS.md

Frizeo is a Next.js 16 App Router + Supabase SaaS for barbershop booking, admin, the public salon directory, billing, and AI marketing. API routes live under `app/api/*`.

This file was recovered from PR #48 and updated on 29 Dec 2026 so it matches `main`. The July text that said the repo has no automated tests, and that the base schema was never committed, is no longer accurate.

Standard commands are in `package.json`: `dev`, `build`, `start`, `lint`, and `test`.

## Cursor Cloud specific instructions

The app needs Postgres/Supabase. Production uses the hosted project. `main` already contains `supabase/migrations/20260620_baseline_schema.sql` plus later incremental migrations.

For a local stack:

1. Start Docker if needed.
2. From the repo root: `supabase start`.
3. Load the schema with `bash scripts/db-local-setup.sh`.
   - The script drops and recreates the local `public` schema, then applies `supabase/migrations/*.sql` with `psql`.
   - It skips `00000000000000_base_schema.sql` when `20260620_baseline_schema.sql` is present, because the baseline already creates the tables.
   - Do not run this script against Production or Staging.
4. Keep secrets in `.env.local`, which is gitignored. Use the local demo keys printed by `supabase status`. Do not copy Production values.
5. Run `npm run dev`.

## Schema notes

- `supabase/migrations/00000000000000_base_schema.sql` is the reconstructed July bootstrap from PR #48. It is kept for history and for a tree that does not yet have the June baseline.
- Public booking and signup writes use the service-role admin client. Dashboard reads use the user session, so RLS applies.
- Storage buckets are not created by the schema.

## Optional integrations

Google Calendar, email, SMS, Stripe, Marketing AI, invoicing, and external cron stay off unless their environment variables are set. See `.env.example`. WhatsApp is not a commercial product on `main`.
