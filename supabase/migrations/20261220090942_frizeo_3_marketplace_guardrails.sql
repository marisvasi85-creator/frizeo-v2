begin;

-- A browser can only register a barber in a salon where its user is a member.
-- Server provisioning and transfers continue through the existing service role.
create policy frizeo3_barber_insert_requires_membership on public.barbers
as restrictive for insert to authenticated
with check (exists (
  select 1 from public.tenant_users m
  where m.tenant_id=barbers.tenant_id and m.user_id=(select auth.uid())
));

-- All directory views use the exact same eligibility as the public profiles.
create view public.frizeo3_salon_rating_totals with (security_invoker=true) as
select tenant_id,count(*) as review_count,round(avg(rating),1) as review_average
from public.frizeo3_public_salon_reviews group by tenant_id;
revoke all on public.frizeo3_salon_rating_totals from public,anon,authenticated;
grant select on public.frizeo3_salon_rating_totals to service_role;

commit;
