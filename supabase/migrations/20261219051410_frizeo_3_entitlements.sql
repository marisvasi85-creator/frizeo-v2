begin;

alter table public.subscriptions
  add column if not exists entitlement_catalog text;

-- Retain contracted benefits for every existing non-Free plan, including
-- trials and overdue subscriptions that can later return to active.
update public.subscriptions as s
set entitlement_catalog = case when p.slug = 'free' then 'frizeo_3_v1' else 'legacy_v1' end
from public.plans as p
where p.id = s.plan_id and s.entitlement_catalog is null;

update public.subscriptions
set entitlement_catalog = 'legacy_v1'
where entitlement_catalog is null;

alter table public.subscriptions
  alter column entitlement_catalog set default 'frizeo_3_v1',
  alter column entitlement_catalog set not null,
  add constraint subscriptions_entitlement_catalog_check
    check (entitlement_catalog in ('legacy_v1', 'frizeo_3_v1'));

create table public.frizeo3_demo_grants (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  capability text not null check (capability in (
    'marketing_ai', 'assistant_ai', 'frizeo_email', 'analytics', 'automations'
  )),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  quota integer not null check (quota > 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (tenant_id, capability, starts_at),
  check (expires_at > starts_at)
);

alter table public.frizeo3_demo_grants enable row level security;
revoke all on public.frizeo3_demo_grants from public, anon, authenticated;
grant select, insert, update on public.frizeo3_demo_grants to service_role;

create schema if not exists private;

-- Serialize seat acquisition for the same salon. Existing active rows remain
-- untouched even if a plan change leaves the salon above its new limit.
create function private.frizeo3_guard_active_barber_seat()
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
    when p.slug = 'pro' then 1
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

create trigger frizeo3_guard_active_barber_seat
before insert or update of active, tenant_id on public.barbers
for each row execute function private.frizeo3_guard_active_barber_seat();

commit;
