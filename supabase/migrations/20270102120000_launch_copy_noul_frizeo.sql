-- Rename the launch segment so commercial copy uses Noul Frizeo.
-- Does not send campaigns or change existing subscriptions.

UPDATE public.marketing_segments
SET name = 'Lansare Noul Frizeo · Free activi'
WHERE segment_key = 'frizeo3_launch_free'
  AND name = 'Lansare Frizeo 3.0 · Free activi'
  AND deleted_at IS NULL;
