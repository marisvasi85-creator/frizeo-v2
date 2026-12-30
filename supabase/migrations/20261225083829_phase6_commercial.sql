alter type public.frizeo3_wallet_kind add value if not exists 'assistant';
alter type public.frizeo3_wallet_kind add value if not exists 'email';

alter table public.subscriptions
  add column commercial_seats integer check(commercial_seats between 1 and 99999),
  add column checkout_lock uuid,
  add column checkout_until timestamptz;

create table public.phase6_policy (
  id boolean primary key default true check(id),
  enabled boolean not null default false,
  budget_bani integer not null default 0 check(budget_bani>=0),
  beneficiaries integer not null default 0 check(beneficiaries>=0),
  cost_bani integer check(cost_bani>0),
  valid_days int not null default 90 check(valid_days between 1 and 365),
  minimum_visits int not null default 1 check(minimum_visits between 1 and 10),
  credits jsonb not null default '{"whatsapp":20,"sms":10,"marketing_ai":10,"assistant":5,"email":50}',
  automation_limit int not null default 5 check(automation_limit between 0 and 100)
);
insert into public.phase6_policy default values;
create table public.phase6_promotions (
  request_id uuid primary key,
  tenant_id uuid not null,
  actor uuid not null,
  kind text not null check(kind in ('welcome','manual','reports','pro','revoke','config')),
  fingerprint text,
  cost_bani int check(cost_bani>0),
  details jsonb not null default '{}',
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);
-- Keep claim tombstones across salon recreation. Never store a raw phone.
create unique index phase6_once on public.phase6_promotions(tenant_id,kind) where kind in ('welcome','reports');
create unique index phase6_owner on public.phase6_promotions(actor) where kind='welcome';
create unique index phase6_contact on public.phase6_promotions(fingerprint) where kind='welcome';
create index phase6_history on public.phase6_promotions(tenant_id,created_at desc);
create index phase6_budget on public.phase6_promotions(created_at) where cost_bani is not null;
alter table public.phase6_policy enable row level security;
alter table public.phase6_promotions enable row level security;
revoke all on public.phase6_policy,public.phase6_promotions from public,anon,authenticated;
grant select,update on public.phase6_policy to service_role;
grant select,insert,update on public.phase6_promotions to service_role;

create function public.phase6_promotion(p_tenant uuid,p_actor uuid,p_request uuid,p_kind text,p_data jsonb default '{}')
returns text language plpgsql security definer set search_path='' as $$
declare
  cfg public.phase6_policy%rowtype;
  prior public.phase6_promotions%rowtype;
  item record;
  phone_key text;
  credits jsonb;
  cost int;
  until_at timestamptz;
  visits int;
  month_start timestamptz:=date_trunc('month',now(),'Europe/Bucharest');
begin
  select * into strict cfg from public.phase6_policy where id for update;
  select * into prior from public.phase6_promotions where request_id=p_request;
  if found then
    if prior.tenant_id=p_tenant and prior.actor=p_actor and prior.kind=p_kind then return 'duplicate'; end if;
    raise exception 'request_conflict';
  end if;
  if p_kind in ('welcome','reports','check') then
    select right(regexp_replace(t.phone,'[^0-9]','','g'),9) into phone_key
      from public.tenants t join public.tenant_users u on u.tenant_id=t.id
      join auth.users a on a.id=u.user_id
      where t.id=p_tenant and u.role='owner' and u.user_id=p_actor and a.email_confirmed_at is not null
      and t.online_booking_enabled and nullif(trim(t.slug),'') is not null;
    if coalesce(length(phone_key),0)<>9 then return 'verify_owner'; end if;
    phone_key:=encode(sha256(convert_to(phone_key,'UTF8')),'hex');
    select * into prior from public.phase6_promotions where tenant_id=p_tenant and kind='welcome';
    if p_kind='reports' then
      if not found or prior.revoked_at is not null or prior.expires_at<=now() then return 'inactive'; end if;
      if exists(select from public.phase6_promotions where tenant_id=p_tenant and kind='reports') then return 'duplicate'; end if;
      until_at:=now()+interval '7 days';
      insert into public.frizeo3_demo_grants(tenant_id,capability,starts_at,expires_at,quota)
        values(p_tenant,'analytics',now(),until_at,350);
    else
      if found then return case when prior.revoked_at is not null or prior.expires_at<=now() then 'expired' else 'claimed' end; end if;
      if not cfg.enabled then return 'disabled'; end if;
      if exists(select from public.phase6_promotions where kind='welcome' and (actor=p_actor or fingerprint=phone_key)) then return 'ineligible'; end if;
      select count(distinct right(regexp_replace(b.client_phone,'[^0-9]','','g'),9)) into visits
      from public.bookings b join public.barbers br on br.id=b.barber_id and br.tenant_id=b.tenant_id
      join public.barber_services s on s.id=b.barber_service_id and s.tenant_id=b.tenant_id and s.barber_id=br.id
      where b.tenant_id=p_tenant and br.active and s.active and s.deleted_at is null
        and b.status='completed' and b.created_via='public'
        and (b.date+b.end_time) at time zone 'Europe/Bucharest' < now()
        and length(regexp_replace(b.client_phone,'[^0-9]','','g'))>=9
        and encode(sha256(convert_to(right(regexp_replace(b.client_phone,'[^0-9]','','g'),9),'UTF8')),'hex')<>phone_key
        and exists(select from public.barber_weekly_schedule w where w.tenant_id=p_tenant and w.barber_id=br.id and w.is_working);
      if visits<cfg.minimum_visits then return 'visit_required'; end if;
      credits:=cfg.credits;
      cost:=cfg.cost_bani;
    end if;
  elsif p_kind='config' then
    update public.phase6_policy set enabled=(p_data->>'enabled')::boolean,
      budget_bani=(p_data->>'budget_bani')::int, beneficiaries=(p_data->>'beneficiaries')::int,
      cost_bani=(p_data->>'cost_bani')::int,valid_days=(p_data->>'valid_days')::int,
      minimum_visits=(p_data->>'minimum_visits')::int,credits=p_data->'credits',
      automation_limit=(p_data->>'automation_limit')::int where id;
  elsif p_kind in ('manual','pro') then
    if not exists(select from public.tenants where id=p_tenant) then return 'ineligible'; end if;
    cost:=(p_data->>'cost_bani')::int;
    if p_kind='manual' then credits:=p_data->'credits'; end if;
  elsif p_kind='revoke' then
    update public.phase6_promotions set revoked_at=now() where tenant_id=p_tenant and request_id=(p_data->>'target')::uuid
      and kind in ('welcome','manual','reports','pro') and revoked_at is null returning * into prior;
    if not found then return 'inactive'; end if;
    update public.frizeo3_credit_lots set voided_at=now() where tenant_id=p_tenant and source='promo' and source_ref=prior.request_id::text;
    if prior.kind='reports' then
      update public.frizeo3_demo_grants set revoked_at=now() where tenant_id=p_tenant and capability='analytics' and starts_at=prior.created_at;
    end if;
  else raise exception 'unknown_kind'; end if;
  if p_kind in ('welcome','check','manual','pro') then
    if cost is null or cost<=0 or (select coalesce(sum(cost_bani),0)+cost>cfg.budget_bani or count(*)>=cfg.beneficiaries
      from public.phase6_promotions where created_at>=month_start and cost_bani is not null) then return 'budget'; end if;
    if p_kind='check' then return 'eligible'; end if;
    until_at:=now()+make_interval(days=>cfg.valid_days);
    if p_kind<>'pro' then
      if credits is null or credits='{}'::jsonb then raise exception 'missing_credits'; end if;
      for item in select * from jsonb_each_text(credits) order by key loop
        if item.value::int not between 0 and 100000 then raise exception 'invalid_units'; end if;
        if item.value::int>0 then
          perform public.frizeo3_credit_grant(p_tenant,item.key::public.frizeo3_wallet_kind,'promo',p_request::text,item.value::int,until_at);
        end if;
      end loop;
    end if;
  end if;
  insert into public.phase6_promotions(request_id,tenant_id,actor,kind,fingerprint,cost_bani,details,expires_at)
    values(p_request,p_tenant,p_actor,p_kind,case when p_kind='welcome' then phone_key end,cost,coalesce(credits,p_data),until_at);
  return 'ok';
end $$;
revoke all on function public.phase6_promotion(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.phase6_promotion(uuid,uuid,uuid,text,jsonb) to service_role;

create function public.phase6_monthly(p_tenant uuid,p_ref text,p_expiry timestamptz,p_event text,p_whatsapp int,p_ai int,p_assistant int,p_email int)
returns void language plpgsql security invoker set search_path='' as $$
begin
  if p_expiry<=now() then return; end if;
  perform public.frizeo3_credit_monthly(p_tenant,p_ref,p_expiry,p_event,p_whatsapp,p_ai);
  perform public.frizeo3_credit_grant(p_tenant,'assistant','monthly',p_ref,p_assistant,p_expiry);
  perform public.frizeo3_credit_grant(p_tenant,'email','monthly',p_ref,p_email,p_expiry);
end $$;
revoke all on function public.phase6_monthly(uuid,text,timestamptz,text,int,int,int,int) from public,anon,authenticated;
grant execute on function public.phase6_monthly(uuid,text,timestamptz,text,int,int,int,int) to service_role;

create function private.phase6_automation_limit() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.cadence='weekly' and new.state='scheduled' then
    perform pg_advisory_xact_lock(hashtextextended(new.tenant_id::text,606));
    if (select count(*) from public.frizeo3_email_campaigns where tenant_id=new.tenant_id and id<>new.id and cadence='weekly' and state='scheduled')
      >= (select automation_limit from public.phase6_policy where id) then raise exception 'automation_limit'; end if;
  end if;
  return new;
end $$;
revoke all on function private.phase6_automation_limit() from public,anon,authenticated;
create trigger phase6_automations before insert or update of cadence,state on public.frizeo3_email_campaigns
  for each row execute function private.phase6_automation_limit();
create or replace function private.frizeo3_guard_active_barber_seat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  seat_limit integer;
begin
  if new.active is distinct from true then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if old.active is true and old.tenant_id = new.tenant_id then
      return new;
    end if;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('frizeo3_seats:' || new.tenant_id::text, 0));
  select case
    when s.status not in ('active', 'trialing') then 5
    when s.status = 'trialing' and s.trial_ends_at <= now() then 5
    when p.slug = 'free' then 5
    when s.entitlement_catalog = 'legacy_v1' or p.slug = 'custom' then p.max_barbers
    when p.slug = 'pro' then coalesce(s.commercial_seats,1)
    when p.slug = 'pro-plus' then 3
    when p.slug = 'business' then 5
    else 5
  end into seat_limit
  from public.subscriptions s join public.plans p on p.id = s.plan_id
  where s.tenant_id = new.tenant_id;

  if not found then
    -- Signup provisions the owner barber before inserting the subscription.
    seat_limit := 1;
  end if;
  if seat_limit is not null and (
    select count(*) from public.barbers b
    where b.tenant_id = new.tenant_id and b.active is true
  ) >= seat_limit then
    raise exception 'BARBER_LIMIT_EXCEEDED' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.frizeo3_guard_active_barber_seat() from public, anon, authenticated;
