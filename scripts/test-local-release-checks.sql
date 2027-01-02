-- Local checks after the production migration rehearsal.
-- Booking overlap, tenant RLS, and legacy billing rows.

DO $$
DECLARE
  rls_bookings boolean;
  rls_subscriptions boolean;
  overlap_fn boolean;
  catalog text;
BEGIN
  SELECT relrowsecurity INTO rls_bookings
  FROM pg_class
  WHERE oid = 'public.bookings'::regclass;
  IF rls_bookings IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'bookings RLS is off';
  END IF;

  SELECT relrowsecurity INTO rls_subscriptions
  FROM pg_class
  WHERE oid = 'public.subscriptions'::regclass;
  IF rls_subscriptions IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'subscriptions RLS is off';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'prevent_booking_overlap'
  ) INTO overlap_fn;
  IF NOT overlap_fn THEN
    RAISE EXCEPTION 'prevent_booking_overlap is missing';
  END IF;

  SELECT entitlement_catalog INTO catalog
  FROM public.subscriptions
  WHERE tenant_id = '44444444-4444-4444-4444-444444444444';
  IF catalog IS DISTINCT FROM 'legacy_v1' THEN
    RAISE EXCEPTION 'legacy paid salon lost legacy_v1';
  END IF;

  IF to_regclass('public.frizeo3_professionals') IS NULL THEN
    RAISE EXCEPTION 'marketplace schema missing after release migrations';
  END IF;
  IF to_regclass('public.frizeo3_email_contacts') IS NULL THEN
    RAISE EXCEPTION 'premium suite schema missing after release migrations';
  END IF;
END $$;
