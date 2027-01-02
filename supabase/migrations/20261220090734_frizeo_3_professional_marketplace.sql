begin;

create table public.frizeo3_professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  photo_url text,
  bio text,
  specialties text[] not null default '{}',
  portfolio text[] not null default '{}',
  created_at timestamptz not null default now(),
  check (cardinality(specialties) <= 12 and cardinality(portfolio) <= 12)
);
alter table public.barbers
  add column professional_id uuid references public.frizeo3_professionals(id) on delete restrict,
  add column professional_started_at timestamptz,
  add column professional_ended_at timestamptz,
  add column profile_public boolean not null default true,
  add column online_booking_enabled boolean not null default true;
alter table public.tenants add column online_booking_enabled boolean not null default true;
create index frizeo3_barbers_professional on public.barbers(professional_id) where professional_id is not null;

insert into public.frizeo3_professionals(user_id,photo_url,bio)
select b.user_id,b.avatar_url,b.bio from public.barbers b
join auth.users u on u.id=b.user_id
on conflict(user_id) do nothing;
update public.barbers b set professional_id=p.id, professional_started_at=coalesce(
  (select min(m.created_at) from public.tenant_users m where m.user_id=b.user_id and m.tenant_id=b.tenant_id), now())
from public.frizeo3_professionals p where p.user_id=b.user_id;

create function private.frizeo3_barber_identity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare identity uuid;
begin
  if tg_op='UPDATE' and old.professional_ended_at is not null and
    (new.active or new.user_id is not null or new.profile_public or new.online_booking_enabled) then
    raise exception 'archived_professional_affiliation';
  end if;
  if tg_op='UPDATE' and current_setting('role',true) in ('authenticated','anon') and
    (new.user_id is distinct from old.user_id or new.tenant_id is distinct from old.tenant_id
     or new.professional_id is distinct from old.professional_id
     or new.professional_started_at is distinct from old.professional_started_at
     or new.professional_ended_at is distinct from old.professional_ended_at) then
    raise exception 'professional_membership_is_server_managed';
  end if;
  if new.user_id is null then return new; end if;
  if tg_op='INSERT' and current_setting('role',true) in ('authenticated','anon')
    and (new.user_id is distinct from auth.uid() or new.professional_ended_at is not null) then
    raise exception 'professional_membership_is_server_managed';
  end if;
  insert into public.frizeo3_professionals(user_id,photo_url,bio)
    values(new.user_id,new.avatar_url,new.bio)
    on conflict(user_id) do nothing;
  select id into identity from public.frizeo3_professionals where user_id=new.user_id;
  new.professional_id := identity;
  new.professional_started_at := coalesce(new.professional_started_at,now());
  if tg_op='UPDATE' and (current_setting('role',true) not in ('authenticated','anon') or auth.uid()=new.user_id)
    and (new.avatar_url is distinct from old.avatar_url or new.bio is distinct from old.bio) then
    update public.frizeo3_professionals set
      photo_url=case when new.avatar_url is distinct from old.avatar_url then new.avatar_url else photo_url end,
      bio=case when new.bio is distinct from old.bio then new.bio else bio end
    where id=identity;
  end if;
  return new;
end $$;
revoke all on function private.frizeo3_barber_identity() from public,anon,authenticated;
create trigger frizeo3_barber_identity before insert or update of user_id,tenant_id,professional_id,
  professional_started_at,professional_ended_at,avatar_url,bio,active,profile_public,online_booking_enabled on public.barbers
for each row execute function private.frizeo3_barber_identity();

create function private.frizeo3_preserve_transfer_history()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.professional_ended_at is not null then
    raise exception 'archived_professional_affiliation';
  end if;
  return old;
end $$;
create trigger frizeo3_preserve_transfer_history before delete on public.barbers
for each row execute function private.frizeo3_preserve_transfer_history();

create table public.frizeo3_professional_transfers (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.frizeo3_professionals(id),
  from_barber uuid references public.barbers(id) on delete set null,
  to_barber uuid references public.barbers(id) on delete set null,
  destination_role text not null check(destination_role in ('barber','owner')),
  created_at timestamptz not null default now()
);
create index frizeo3_transfer_from on public.frizeo3_professional_transfers(from_barber,created_at desc);
alter table public.frizeo3_professionals enable row level security;
alter table public.frizeo3_professional_transfers enable row level security;
revoke all on public.frizeo3_professionals,public.frizeo3_professional_transfers from public,anon,authenticated;
grant select,insert,update on public.frizeo3_professionals to service_role;
grant select,insert on public.frizeo3_professional_transfers to service_role;

-- Every new/relocated booking and every reactivation takes the same row lock
-- that the transfer takes exclusively. Historic cancellations still work.
create function private.frizeo3_guard_booking_membership()
returns trigger language plpgsql security definer set search_path = '' as $$
declare b public.barbers%rowtype;
begin
  if tg_op='UPDATE' and new.barber_id is not distinct from old.barber_id and
    new.tenant_id is not distinct from old.tenant_id and
    new.date is not distinct from old.date and new.start_time is not distinct from old.start_time and
    new.end_time is not distinct from old.end_time and
    (new.status=old.status or new.status not in ('pending','confirmed')) then return new; end if;
  select * into b from public.barbers where id=new.barber_id for share;
  if b.professional_ended_at is not null then raise exception 'barber_membership_ended'; end if;
  return new;
end $$;
revoke all on function private.frizeo3_guard_booking_membership() from public,anon,authenticated;
create trigger frizeo3_guard_booking_membership before insert or update of barber_id,tenant_id,date,start_time,end_time,status
on public.bookings for each row execute function private.frizeo3_guard_booking_membership();

create function public.frizeo3_move_professional(p_user uuid,p_verified_email text,p_invite_token text,p_salon_name text,p_slug text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  origin public.barbers%rowtype;
  invite public.barber_invitations%rowtype;
  target uuid;
  destination uuid;
  destination_role text;
  identity public.frizeo3_professionals%rowtype;
  free_plan uuid;
  display text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('frizeo3_professional:' || p_user::text,0));
  select * into origin from public.barbers where user_id=p_user for update;
  if p_invite_token is not null then
    select * into invite from public.barber_invitations
      where token=p_invite_token and not accepted and created_at > now()-interval '7 days' for update;
    if invite.id is null or p_verified_email is null or lower(trim(invite.email))<>lower(trim(p_verified_email)) then
      raise exception 'invalid_professional_invitation';
    end if;
    target := invite.tenant_id;
    destination_role := 'barber';
    display := coalesce(origin.display_name,invite.full_name);
    if target=origin.tenant_id or exists(select 1 from public.tenant_users where tenant_id=target and user_id=p_user) then
      raise exception 'already_in_destination';
    end if;
    if not exists(
      select 1 from public.subscriptions s join public.plans plan on plan.id=s.plan_id
      where s.tenant_id=target and (
        s.status not in ('active','trialing') or (s.status='trialing' and s.trial_ends_at<=now())
        or plan.slug in ('free','pro-plus','custom')
        or (plan.slug='business' and s.entitlement_catalog='frizeo_3_v1')
      )
    ) then raise exception 'destination_invites_disabled'; end if;
  else
    if length(trim(coalesce(p_salon_name,''))) not between 2 and 80 then raise exception 'invalid_salon_name'; end if;
    if origin.id is null then raise exception 'professional_required'; end if;
    if exists(select 1 from public.tenant_users where user_id=p_user and role='owner') then
      raise exception 'existing_owner_must_transfer_ownership';
    end if;
    select id into strict free_plan from public.plans where slug='free';
    insert into public.tenants(name,slug,online_booking_enabled,directory_listed)
      values(trim(p_salon_name),p_slug,false,false) returning id into target;
    insert into public.subscriptions(tenant_id,plan_id,status,entitlement_catalog)
      values(target,free_plan,'active','frizeo_3_v1');
    destination_role := 'owner';
    display := origin.display_name;
  end if;

  if origin.id is not null then
    if exists(select 1 from public.tenant_users where tenant_id=origin.tenant_id and user_id=p_user and role='owner') then
      raise exception 'existing_owner_must_transfer_ownership';
    end if;
    if exists(select 1 from public.bookings b where b.tenant_id=origin.tenant_id and b.barber_id=origin.id
      and b.date >= (now() at time zone 'Europe/Bucharest')::date
      and (b.date+b.end_time) at time zone 'Europe/Bucharest' > now()
      and (b.status='confirmed' or (b.status='pending' and (b.expires_at is null or b.expires_at>now()))))
    then raise exception 'future_bookings_must_be_resolved'; end if;
    update public.barbers set active=false,user_id=null,profile_public=false,
      online_booking_enabled=false,professional_ended_at=now() where id=origin.id;
    delete from public.tenant_users where tenant_id=origin.tenant_id and user_id=p_user;
  end if;
  select * into identity from public.frizeo3_professionals where user_id=p_user;
  insert into public.tenant_users(tenant_id,user_id,role) values(target,p_user,destination_role);
  insert into public.barbers(user_id,tenant_id,display_name,slug,active,avatar_url,bio,online_booking_enabled)
    values(p_user,target,display,
      case when p_invite_token is null then p_slug else 'frizer-'||left(replace(invite.id::text,'-',''),16) end,
      true,identity.photo_url,identity.bio,false)
    returning id,professional_id into destination,identity.id;
  insert into public.user_active_tenant(user_id,tenant_id) values(p_user,target)
    on conflict(user_id) do update set tenant_id=excluded.tenant_id;
  if invite.id is not null then update public.barber_invitations set accepted=true where id=invite.id; end if;
  insert into public.frizeo3_professional_transfers(professional_id,from_barber,to_barber,destination_role)
    values(identity.id,origin.id,destination,destination_role);
  return destination;
end $$;
revoke all on function public.frizeo3_move_professional(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.frizeo3_move_professional(uuid,text,text,text,text) to service_role;

create function public.frizeo3_set_salon_booking(p_user uuid,p_tenant uuid,p_enabled boolean)
returns void language plpgsql set search_path = '' as $$
begin
  perform 1 from public.tenant_users where tenant_id=p_tenant and user_id=p_user and role='owner' for share;
  if not found then raise exception 'owner_required'; end if;
  update public.tenants set online_booking_enabled=p_enabled where id=p_tenant;
end $$;
revoke all on function public.frizeo3_set_salon_booking(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.frizeo3_set_salon_booking(uuid,uuid,boolean) to service_role;

alter table public.salon_reviews add column verification text not null default 'booking'
  check (verification in ('booking','author') and (verification='booking' or (booking_id is null and subject_key like 'email:%')));
alter table public.barber_reviews
  add column verification text not null default 'booking'
    check (verification in ('booking','author') and (verification='booking' or (booking_id is null and subject_key like 'email:%'))),
  add column professional_id uuid references public.frizeo3_professionals(id) on delete restrict,
  add column global_subject_key text,
  add column professional_reply text;

create function private.frizeo3_review_subject(p_tenant uuid,p_booking uuid,p_subject text)
returns text language sql immutable set search_path = '' as $$
  select case when p_subject like 'email:%' then lower(p_subject)
    when p_subject is not null then p_tenant::text||':'||p_subject
    when p_booking is not null then 'booking:'||p_booking::text end
$$;
revoke all on function private.frizeo3_review_subject(uuid,uuid,text) from public,anon,authenticated;
grant execute on function private.frizeo3_review_subject(uuid,uuid,text) to service_role;
create function private.frizeo3_set_review_professional()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select professional_id into new.professional_id from public.barbers
    where id=new.barber_id and tenant_id=new.tenant_id;
  if not found then raise exception 'invalid_review_affiliation'; end if;
  new.global_subject_key := private.frizeo3_review_subject(new.tenant_id,new.booking_id,new.subject_key);
  return new;
end $$;
create trigger frizeo3_set_review_professional
before insert or update of barber_id,tenant_id,booking_id,subject_key,professional_id,global_subject_key
on public.barber_reviews for each row execute function private.frizeo3_set_review_professional();
update public.barber_reviews set subject_key=subject_key;
with ranked as (
  select id,row_number() over(partition by professional_id,global_subject_key order by
    not approved desc,created_at desc,id) as position
  from public.barber_reviews where active and professional_id is not null and global_subject_key is not null
)
update public.barber_reviews r set active=false from ranked where r.id=ranked.id and ranked.position>1;
create unique index frizeo3_barber_reviews_subject on public.barber_reviews(professional_id,global_subject_key) where active;
create index frizeo3_barber_reviews_public on public.barber_reviews(professional_id,created_at desc) where active and approved;
create index frizeo3_salon_reviews_public on public.salon_reviews(tenant_id,created_at desc) where active and approved;

create table public.frizeo3_author_review_tokens (
  digest text primary key check (digest ~ '^[0-9a-f]{64}$'),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  barber_id uuid references public.barbers(id) on delete cascade,
  email text not null,
  expires_at timestamptz not null default now()+interval '30 minutes'
);
alter table public.frizeo3_author_review_tokens enable row level security;
revoke all on public.frizeo3_author_review_tokens from public,anon,authenticated;
grant select,insert,delete on public.frizeo3_author_review_tokens to service_role;
create index frizeo3_author_review_token_expiry on public.frizeo3_author_review_tokens(expires_at);

create function public.frizeo3_save_review(
  p_digest text,p_booking uuid,p_subject text,p_name text,p_comment text,
  p_salon_rating integer,p_barber_rating integer
) returns jsonb language plpgsql set search_path = '' as $$
declare
  proof public.frizeo3_author_review_tokens%rowtype;
  visit public.bookings%rowtype;
  affiliation public.barbers%rowtype;
  salon_review public.salon_reviews%rowtype;
  barber_review public.barber_reviews%rowtype;
  salon_id uuid;
  subject text;
  global_subject text;
  evidence text;
  salon_created boolean := false;
  published boolean := true;
begin
  if (p_salon_rating is null and p_barber_rating is null) or
    p_salon_rating not between 1 and 5 or p_barber_rating not between 1 and 5 then
    raise exception 'invalid_rating';
  end if;
  if p_digest is not null then
    delete from public.frizeo3_author_review_tokens where digest=p_digest and expires_at>now() returning * into proof;
    if not found then raise exception 'invalid_review_proof'; end if;
    salon_id := proof.tenant_id;
    subject := 'email:'||proof.email;
    evidence := 'author';
    select * into affiliation from public.barbers where id=proof.barber_id and tenant_id=salon_id
      and professional_ended_at is null and profile_public and active for share;
    if proof.barber_id is not null and affiliation.id is null then raise exception 'invalid_review_target'; end if;
  else
    select * into visit from public.bookings where id=p_booking and status in ('confirmed','completed')
      and (date+end_time) at time zone 'Europe/Bucharest' <= now()
      and (date+end_time) at time zone 'Europe/Bucharest' >= now()-interval '2160 hours' for share;
    if not found then raise exception 'invalid_review_proof'; end if;
    salon_id := visit.tenant_id;
    subject := p_subject;
    evidence := 'booking';
    select * into affiliation from public.barbers where id=visit.barber_id and tenant_id=salon_id;
    p_name := visit.client_name;
  end if;
  if p_barber_rating is not null and affiliation.id is null then raise exception 'invalid_review_target'; end if;
  p_name := left(coalesce(nullif(trim(p_name),''),'Client'),80);
  if p_salon_rating is not null then
    perform pg_advisory_xact_lock(hashtextextended('salon_review:'||salon_id::text||':'||coalesce(subject,p_booking::text),0));
    select * into salon_review from public.salon_reviews r where r.tenant_id=salon_id and r.active
      and ((subject is not null and r.subject_key=subject) or r.booking_id=visit.id)
      order by (r.subject_key is not distinct from subject) desc,r.created_at desc limit 1 for update;
    if salon_review.id is null then
      insert into public.salon_reviews(tenant_id,booking_id,subject_key,rating,comment,author_name,verification)
        values(salon_id,visit.id,subject,p_salon_rating,p_comment,p_name,evidence);
      salon_created := true;
    else
      insert into public.salon_review_revisions(tenant_id,review_id,rating,comment)
        values(salon_id,salon_review.id,salon_review.rating,salon_review.comment);
      update public.salon_reviews set rating=p_salon_rating,comment=p_comment,
        booking_id=case when verification='author' then visit.id else booking_id end,
        verification=case when visit.id is not null then 'booking' else verification end
      where id=salon_review.id;
      published := salon_review.approved;
    end if;
  end if;
  if p_barber_rating is not null then
    global_subject := private.frizeo3_review_subject(salon_id,visit.id,subject);
    perform pg_advisory_xact_lock(hashtextextended('barber_review:'||coalesce(affiliation.professional_id,affiliation.id)::text||':'||global_subject,0));
    select * into barber_review from public.barber_reviews r where r.active and
      (r.professional_id=affiliation.professional_id or r.barber_id=affiliation.id)
      and (r.global_subject_key=global_subject or r.booking_id=visit.id)
      order by (r.global_subject_key=global_subject) desc nulls last,r.created_at desc limit 1 for update;
    if barber_review.id is null then
      insert into public.barber_reviews(tenant_id,barber_id,booking_id,subject_key,rating,comment,author_name,verification)
        values(salon_id,affiliation.id,visit.id,subject,p_barber_rating,p_comment,p_name,evidence);
    else
      insert into public.barber_review_revisions(tenant_id,review_id,rating,comment)
        values(barber_review.tenant_id,barber_review.id,barber_review.rating,barber_review.comment);
      update public.barber_reviews set rating=p_barber_rating,comment=p_comment,updated_at=now(),
        booking_id=case when verification='author' and tenant_id=salon_id and barber_id=affiliation.id
          then visit.id else booking_id end,
        verification=case when visit.id is not null and tenant_id=salon_id and barber_id=affiliation.id
          then 'booking' else verification end
      where id=barber_review.id;
      published := published and barber_review.approved;
    end if;
  end if;
  return jsonb_build_object('tenantId',salon_id,'subject',subject,'published',published,'salonCreated',salon_created,
    'mode',case when salon_review.id is not null or barber_review.id is not null then 'update' else 'create' end);
end $$;
revoke all on function public.frizeo3_save_review(text,uuid,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.frizeo3_save_review(text,uuid,text,text,text,integer,integer) to service_role;

create view public.frizeo3_public_salon_reviews with (security_invoker=true) as
select r.id,r.tenant_id,r.rating,r.author_name,r.comment,r.created_at,r.owner_reply,r.verification
from public.salon_reviews r left join public.bookings b on b.id=r.booking_id and b.tenant_id=r.tenant_id
where r.approved and r.active and r.rating between 1 and 5 and (
  r.verification='author' or (b.status in ('confirmed','completed')
    and (b.date+b.end_time) at time zone 'Europe/Bucharest' <= now())
);
create view public.frizeo3_public_barber_reviews with (security_invoker=true) as
select r.id,r.tenant_id,r.barber_id,r.professional_id,r.rating,r.author_name,r.comment,r.created_at,
  r.professional_reply as owner_reply,r.verification
from public.barber_reviews r left join public.bookings b on b.id=r.booking_id
  and b.tenant_id=r.tenant_id and b.barber_id=r.barber_id
where r.approved and r.active and (
  r.verification='author' or (b.status in ('confirmed','completed')
    and (b.date+b.end_time) at time zone 'Europe/Bucharest' <= now())
);
revoke all on public.frizeo3_public_salon_reviews,public.frizeo3_public_barber_reviews from public,anon,authenticated;
grant select on public.frizeo3_public_salon_reviews,public.frizeo3_public_barber_reviews to service_role;

create function public.frizeo3_review_summary(p_tenant uuid,p_barber uuid,p_offset integer,p_limit integer)
returns jsonb language sql stable set search_path = '' as $$
  with reviews as materialized (
    select id,rating,author_name,comment,created_at,owner_reply,verification
    from public.frizeo3_public_salon_reviews where p_barber is null and tenant_id=p_tenant
    union all
    select r.id,r.rating,r.author_name,r.comment,r.created_at,r.owner_reply,r.verification
    from public.frizeo3_public_barber_reviews r
    join public.barbers b on b.id=p_barber and b.tenant_id=p_tenant
      and (r.professional_id=b.professional_id or r.barber_id=b.id)
  ), page as (
    select * from reviews order by created_at desc,id
    offset greatest(p_offset,0) limit least(greatest(p_limit,0),100)
  )
  select jsonb_build_object('count',count(*),'average',round(avg(rating),1),
    'reviews',coalesce((select jsonb_agg(page order by created_at desc,id) from page),'[]'::jsonb))
  from reviews
$$;
revoke all on function public.frizeo3_review_summary(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.frizeo3_review_summary(uuid,uuid,integer,integer) to service_role;

create table public.frizeo3_professional_review_actions (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.barber_reviews(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('reply','report','hidden','dismissed','reactivated')),
  previous_reply text,
  created_at timestamptz not null default now()
);
alter table public.frizeo3_professional_review_actions enable row level security;
revoke all on public.frizeo3_professional_review_actions from public,anon,authenticated;
grant select,insert on public.frizeo3_professional_review_actions to service_role;
create index frizeo3_professional_review_actions_lookup on public.frizeo3_professional_review_actions(review_id,created_at desc);

create function public.frizeo3_act_on_own_review(p_actor uuid,p_review uuid,p_action text,p_text text)
returns boolean language plpgsql set search_path = '' as $$
declare review public.barber_reviews%rowtype;
begin
  select r.* into review from public.barber_reviews r join public.frizeo3_professionals p on p.id=r.professional_id
    where p.user_id=p_actor and r.id=p_review and r.active for update of r;
  if not found then return false; end if;
  if p_action='reply' and length(coalesce(p_text,''))<=1000 then
    update public.barber_reviews set professional_reply=nullif(trim(p_text),'') where id=p_review;
  elsif p_action='report' and length(trim(p_text)) between 3 and 500 then
    insert into public.barber_review_reports(tenant_id,review_id,reporter_id,reason)
      values(review.tenant_id,p_review,p_actor,trim(p_text)) on conflict(review_id,reporter_id) do nothing;
    if not found then return false; end if;
  else return false;
  end if;
  insert into public.frizeo3_professional_review_actions(review_id,actor_id,action,previous_reply)
    values(p_review,p_actor,p_action,case when p_action='reply' then review.professional_reply end);
  return true;
end $$;
revoke all on function public.frizeo3_act_on_own_review(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.frizeo3_act_on_own_review(uuid,uuid,text,text) to service_role;

create function public.frizeo3_moderate_barber_report(p_actor uuid,p_report uuid,p_action text)
returns boolean language plpgsql set search_path = '' as $$
declare report public.barber_review_reports%rowtype;
begin
  select * into report from public.barber_review_reports where id=p_report;
  if not found then return false; end if;
  perform 1 from public.barber_reviews where id=report.review_id for update;
  select * into report from public.barber_review_reports where id=p_report for update;
  if not found then return false; end if;
  if p_action='hidden' and report.status='open' then
    update public.barber_reviews set approved=false where id=report.review_id;
    update public.barber_review_reports set status='hidden' where id=p_report;
  elsif p_action='reactivated' and report.status='hidden' then
    update public.barber_review_reports set status='dismissed' where id=p_report;
    if not exists(select 1 from public.barber_review_reports where review_id=report.review_id and status='hidden') then
      update public.barber_reviews set approved=true where id=report.review_id;
    end if;
  elsif p_action='dismissed' and report.status='open' then
    update public.barber_review_reports set status='dismissed' where id=p_report;
  else return false;
  end if;
  insert into public.frizeo3_professional_review_actions(review_id,actor_id,action) values(report.review_id,p_actor,p_action);
  return true;
end $$;
revoke all on function public.frizeo3_moderate_barber_report(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.frizeo3_moderate_barber_report(uuid,uuid,text) to service_role;

create index frizeo3_directory_city on public.tenants(lower(location_city),name,id)
  where directory_listed and location_city is not null;
create index frizeo3_directory_team on public.barbers(tenant_id,id)
  where active and profile_public and professional_ended_at is null;
create index frizeo3_directory_services on public.barber_services(barber_id)
  where active and deleted_at is null;
create function public.frizeo3_marketplace(p_query text,p_city text,p_service text,p_rating numeric,p_page integer)
returns jsonb language sql stable set search_path = '' as $$
  with eligible as materialized (
    select t.id,t.name,t.slug,t.description,t.location_city,t.location_address_line,t.location_latitude,t.location_longitude,
      rating.review_average,rating.review_count
    from public.tenants t
    cross join lateral (
      select round(avg(r.rating),1) as review_average,count(*) as review_count
      from public.frizeo3_public_salon_reviews r where r.tenant_id=t.id
    ) rating
    where t.directory_listed and nullif(trim(t.location_city),'') is not null and nullif(trim(t.slug),'') is not null
      and (p_city='' or lower(t.location_city)=lower(p_city))
      and (p_rating=0 or rating.review_average>=p_rating)
      and (p_query='' or strpos(lower(t.name),lower(p_query))>0 or exists(
        select 1 from public.barbers b where b.tenant_id=t.id and b.active and b.profile_public
          and b.professional_ended_at is null and strpos(lower(b.display_name),lower(p_query))>0))
      and (p_service='' or exists(
        select 1 from public.barbers b join public.barber_services s on s.barber_id=b.id
        where b.tenant_id=t.id and b.active and b.profile_public and b.professional_ended_at is null
          and s.active and s.deleted_at is null and strpos(lower(coalesce(nullif(s.display_name,''),s.name)),lower(p_service))>0))
  ), page as (
    select e.*,coalesce((
      select jsonb_agg(team order by team.matched desc,team.display_name,team.id) from (
        select b.id,b.display_name,b.slug,
          (p_query<>'' and strpos(lower(b.display_name),lower(p_query))>0) as matched,
          (select round(avg(r.rating),1) from public.frizeo3_public_barber_reviews r
            where r.professional_id=b.professional_id or r.barber_id=b.id) as review_average
        from public.barbers b
        where b.tenant_id=e.id and b.active and b.profile_public and b.professional_ended_at is null
      ) team
    ),'[]'::jsonb) as team
    from eligible e order by lower(e.name),e.id offset (least(greatest(p_page,1),500)-1)*12 limit 12
  )
  select jsonb_build_object('total',(select count(*) from eligible),
    'salons',coalesce(jsonb_agg(page order by lower(name),id),'[]'::jsonb)) from page
$$;
revoke all on function public.frizeo3_marketplace(text,text,text,numeric,integer) from public,anon,authenticated;
grant execute on function public.frizeo3_marketplace(text,text,text,numeric,integer) to service_role;

commit;
