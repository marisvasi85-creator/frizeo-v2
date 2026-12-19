begin;

create type public.frizeo3_wallet_kind as enum ('whatsapp', 'sms', 'marketing_ai');

create table public.frizeo3_credit_lots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  wallet public.frizeo3_wallet_kind not null,
  source text not null check (source in ('monthly', 'topup', 'promo')),
  source_ref text not null check (length(source_ref) between 1 and 255),
  units integer not null check (units > 0),
  available integer not null check (available between 0 and units),
  expires_at timestamptz,
  voided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, wallet, source, source_ref)
);

create index frizeo3_credit_lots_available
  on public.frizeo3_credit_lots (tenant_id, wallet, expires_at, created_at, id)
  where available > 0 and voided_at is null;

create table public.frizeo3_credit_operations (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  wallet public.frizeo3_wallet_kind not null,
  operation_key text not null check (length(operation_key) between 1 and 255),
  units integer not null check (units > 0),
  allocations jsonb not null check (jsonb_typeof(allocations) = 'array'),
  state text not null check (state in ('reserved', 'settled', 'released', 'uncertain')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  primary key (tenant_id, wallet, operation_key)
);

create table public.frizeo3_credit_topups (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  wallet public.frizeo3_wallet_kind not null,
  request_id uuid not null,
  sku text not null,
  units integer not null check (units > 0),
  amount_minor integer not null check (amount_minor > 0),
  stripe_price_id text,
  stripe_session_id text unique,
  stripe_payment_id text unique,
  state text not null default 'pending' check (state in ('pending', 'paid', 'review')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (tenant_id, request_id)
);

create table public.frizeo3_credit_stripe_events (
  event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);

alter table public.frizeo3_credit_lots enable row level security;
alter table public.frizeo3_credit_operations enable row level security;
alter table public.frizeo3_credit_topups enable row level security;
alter table public.frizeo3_credit_stripe_events enable row level security;
revoke all on table public.frizeo3_credit_lots, public.frizeo3_credit_operations,
  public.frizeo3_credit_topups, public.frizeo3_credit_stripe_events from public, anon, authenticated;
grant select, insert, update on table public.frizeo3_credit_lots, public.frizeo3_credit_operations,
  public.frizeo3_credit_topups to service_role;
grant select, insert on table public.frizeo3_credit_stripe_events to service_role;

-- Use the same lock for grants, reservation, release and refund in one wallet.
create function public.frizeo3_credit_grant(
  p_tenant uuid, p_wallet public.frizeo3_wallet_kind, p_source text,
  p_ref text, p_units integer, p_expiry timestamptz
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text || ':' || p_wallet::text, 302));
  insert into public.frizeo3_credit_lots (tenant_id, wallet, source, source_ref, units, available, expires_at)
  values (p_tenant, p_wallet, p_source, p_ref, p_units, p_units, p_expiry)
  on conflict (tenant_id, wallet, source, source_ref) do nothing;
end;
$$;

create function public.frizeo3_credit_reserve(
  p_tenant uuid, p_wallet public.frizeo3_wallet_kind, p_key text, p_units integer
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  prior public.frizeo3_credit_operations%rowtype;
  lot record;
  take_units integer;
  need integer := p_units;
  used jsonb := '[]'::jsonb;
begin
  if p_units is null or p_units <= 0 then raise exception 'invalid_units'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text || ':' || p_wallet::text, 302));
  select * into prior from public.frizeo3_credit_operations
  where tenant_id = p_tenant and wallet = p_wallet and operation_key = p_key;
  if found then
    if prior.units <> p_units then raise exception 'credit_idempotency_conflict'; end if;
    return 'duplicate:' || prior.state;
  end if;

  if coalesce((select sum(available) from public.frizeo3_credit_lots
    where tenant_id = p_tenant and wallet = p_wallet and available > 0 and voided_at is null
      and (expires_at is null or expires_at > now())), 0) < p_units then
    return 'insufficient';
  end if;

  for lot in select id, available from public.frizeo3_credit_lots
    where tenant_id = p_tenant and wallet = p_wallet and available > 0 and voided_at is null
      and (expires_at is null or expires_at > now())
    order by expires_at asc nulls last, created_at, id
  loop
    take_units := least(need, lot.available);
    update public.frizeo3_credit_lots set available = available - take_units where id = lot.id;
    used := used || jsonb_build_array(jsonb_build_object('id', lot.id, 'units', take_units));
    need := need - take_units;
    exit when need = 0;
  end loop;
  if need <> 0 then raise exception 'credit_balance_inconsistent'; end if;
  insert into public.frizeo3_credit_operations (tenant_id, wallet, operation_key, units, allocations, state)
  values (p_tenant, p_wallet, p_key, p_units, used, 'reserved');
  return 'reserved';
end;
$$;

create function public.frizeo3_credit_monthly(
  p_tenant uuid, p_ref text, p_expiry timestamptz, p_event text, p_whatsapp integer, p_ai integer
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.frizeo3_credit_stripe_events (event_id, event_type)
    values (p_event, 'invoice.paid') on conflict (event_id) do nothing;
  if not found then return; end if;
  if p_whatsapp > 0 then
    perform public.frizeo3_credit_grant(p_tenant, 'whatsapp', 'monthly', p_ref, p_whatsapp, p_expiry);
  end if;
  if p_ai > 0 then
    perform public.frizeo3_credit_grant(p_tenant, 'marketing_ai', 'monthly', p_ref, p_ai, p_expiry);
  end if;
end;
$$;

create function public.frizeo3_credit_finish(
  p_tenant uuid, p_wallet public.frizeo3_wallet_kind, p_key text, p_state text
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  holds jsonb;
begin
  if p_state is null or p_state not in ('settled', 'released', 'uncertain') then raise exception 'invalid_credit_state'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text || ':' || p_wallet::text, 302));
  update public.frizeo3_credit_operations set state = p_state, resolved_at = now()
  where tenant_id = p_tenant and wallet = p_wallet and operation_key = p_key
    and (state = 'reserved' or (state = 'uncertain' and p_state <> 'uncertain'))
  returning allocations into holds;
  if not found then return false; end if;
  if p_state = 'released' then
    update public.frizeo3_credit_lots as l set available = l.available + a.units
    from jsonb_to_recordset(holds) as a(id uuid, units integer)
    where l.id = a.id and l.tenant_id = p_tenant and l.wallet = p_wallet and l.voided_at is null;
  end if;
  return true;
end;
$$;

create function public.frizeo3_credit_balance(p_tenant uuid)
returns table (wallet public.frizeo3_wallet_kind, available bigint, monthly bigint, topup bigint, promo bigint)
language sql stable security invoker set search_path = '' as $$
  select kinds.wallet, coalesce(sum(l.available), 0),
    coalesce(sum(l.available) filter (where l.source = 'monthly'), 0),
    coalesce(sum(l.available) filter (where l.source = 'topup'), 0),
    coalesce(sum(l.available) filter (where l.source = 'promo'), 0)
  from unnest(enum_range(null::public.frizeo3_wallet_kind)) as kinds(wallet)
  left join public.frizeo3_credit_lots l on l.wallet = kinds.wallet and l.tenant_id = p_tenant
    and l.available > 0 and l.voided_at is null and (l.expires_at is null or l.expires_at > now())
  group by kinds.wallet order by kinds.wallet;
$$;

-- A staging simulation has no external side effect, so it can settle in the
-- same transaction. Provider calls use reserve/finish separately.
create function public.frizeo3_credit_simulate(
  p_tenant uuid, p_wallet public.frizeo3_wallet_kind, p_request uuid
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  key text := 'simulation:' || p_request::text;
  result text;
begin
  result := public.frizeo3_credit_reserve(p_tenant, p_wallet, key, 1);
  if result = 'reserved' then
    perform public.frizeo3_credit_finish(p_tenant, p_wallet, key, 'settled');
  end if;
  return result;
end;
$$;

-- Lock and update the order and wallet in the same transaction. Refunds can
-- arrive before Checkout, so a held order must never be granted afterward.
create function public.frizeo3_credit_topup_apply(p_order uuid, p_payment text, p_hold boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  o public.frizeo3_credit_topups%rowtype;
begin
  select * into strict o from public.frizeo3_credit_topups where id = p_order for update;
  if p_payment is null or (o.stripe_payment_id is not null and o.stripe_payment_id <> p_payment) then
    raise exception 'credit_payment_mismatch';
  end if;
  if p_hold then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(o.tenant_id::text || ':' || o.wallet::text, 302));
    update public.frizeo3_credit_lots set voided_at = now()
    where tenant_id = o.tenant_id and wallet = o.wallet and source = 'topup' and source_ref = o.id::text
      and voided_at is null;
    update public.frizeo3_credit_topups set state = 'review', stripe_payment_id = p_payment, resolved_at = now()
    where id = o.id and state <> 'review';
  elsif o.state = 'pending' then
    perform public.frizeo3_credit_grant(o.tenant_id, o.wallet, 'topup', o.id::text, o.units, null);
    update public.frizeo3_credit_topups set state = 'paid', stripe_payment_id = p_payment, resolved_at = now()
    where id = o.id;
  end if;
end;
$$;

revoke all on function public.frizeo3_credit_grant(uuid,public.frizeo3_wallet_kind,text,text,integer,timestamptz),
  public.frizeo3_credit_monthly(uuid,text,timestamptz,text,integer,integer),
  public.frizeo3_credit_reserve(uuid,public.frizeo3_wallet_kind,text,integer),
  public.frizeo3_credit_finish(uuid,public.frizeo3_wallet_kind,text,text),
  public.frizeo3_credit_simulate(uuid,public.frizeo3_wallet_kind,uuid),
  public.frizeo3_credit_balance(uuid), public.frizeo3_credit_topup_apply(uuid,text,boolean)
  from public, anon, authenticated;
grant execute on function public.frizeo3_credit_grant(uuid,public.frizeo3_wallet_kind,text,text,integer,timestamptz),
  public.frizeo3_credit_monthly(uuid,text,timestamptz,text,integer,integer),
  public.frizeo3_credit_reserve(uuid,public.frizeo3_wallet_kind,text,integer),
  public.frizeo3_credit_finish(uuid,public.frizeo3_wallet_kind,text,text),
  public.frizeo3_credit_simulate(uuid,public.frizeo3_wallet_kind,uuid),
  public.frizeo3_credit_balance(uuid), public.frizeo3_credit_topup_apply(uuid,text,boolean)
  to service_role;

commit;
