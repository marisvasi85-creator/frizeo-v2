begin;

create table public.frizeo3_premium_operations (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  capability text not null check (capability in ('marketing_ai','assistant_ai','frizeo_email','analytics','automations')),
  operation_key text not null check (length(operation_key) between 1 and 200),
  demo_started_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (tenant_id,capability,operation_key)
);
create index frizeo3_premium_operation_period
  on public.frizeo3_premium_operations(tenant_id,capability,created_at desc);
create index frizeo3_premium_operation_demo
  on public.frizeo3_premium_operations(tenant_id,capability,demo_started_at) where demo_started_at is not null;

create function public.frizeo3_premium_consume(
  p_tenant uuid,p_capability text,p_key text,p_daily_limit integer,p_demo_start timestamptz
) returns text language plpgsql set search_path='' as $$
declare grant_row public.frizeo3_demo_grants%rowtype;
begin
  if p_daily_limit is null or p_daily_limit not between 1 and 10000 then raise exception 'invalid_premium_limit'; end if;
  perform pg_advisory_xact_lock(hashtextextended('frizeo3_premium:'||p_tenant::text||':'||p_capability,0));
  if p_demo_start is not null then
    select * into grant_row from public.frizeo3_demo_grants
      where tenant_id=p_tenant and capability=p_capability and starts_at<=now()
      order by starts_at desc limit 1 for share;
    if not found or grant_row.starts_at<>p_demo_start or grant_row.revoked_at is not null
      or grant_row.expires_at<=now() then return 'demo_inactive'; end if;
  end if;
  if exists(select from public.frizeo3_premium_operations where tenant_id=p_tenant and capability=p_capability
    and operation_key=p_key and demo_started_at is not distinct from p_demo_start) then return 'duplicate'; end if;
  if p_demo_start is not null and (select count(*) from public.frizeo3_premium_operations
    where tenant_id=p_tenant and capability=p_capability and demo_started_at=p_demo_start)>=grant_row.quota
  then return 'demo_exhausted'; end if;
  if (select count(*) from public.frizeo3_premium_operations where tenant_id=p_tenant and capability=p_capability
    and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=p_daily_limit
  then return 'daily_limit'; end if;
  insert into public.frizeo3_premium_operations(tenant_id,capability,operation_key,demo_started_at)
    values(p_tenant,p_capability,p_key,p_demo_start) on conflict do nothing;
  if not found then return 'duplicate'; end if;
  return 'allowed';
end $$;
revoke all on function public.frizeo3_premium_consume(uuid,text,text,integer,timestamptz) from public,anon,authenticated;
grant execute on function public.frizeo3_premium_consume(uuid,text,text,integer,timestamptz) to service_role;

create table public.frizeo3_assistant_confirmed (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  digest text not null,
  expires_at timestamptz not null,
  primary key (tenant_id,digest)
);
alter table public.frizeo3_assistant_confirmed enable row level security;
revoke all on public.frizeo3_assistant_confirmed from public,anon,authenticated;
grant select,insert,delete on public.frizeo3_assistant_confirmed to service_role;
create index frizeo3_assistant_confirmed_expiry on public.frizeo3_assistant_confirmed(expires_at);

alter table public.usage_ledger
  add column phase4_key text,
  add column phase4_cost_minor numeric(20,8),
  add column cost_source text,
  add column provider_outcome text check(provider_outcome in ('success','failed','uncertain','simulated'));
create unique index frizeo3_usage_operation on public.usage_ledger(tenant_id,phase4_key);
create index frizeo3_usage_period on public.usage_ledger(created_at desc) where phase4_key is not null;

create table public.frizeo3_email_contacts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  address text not null check (address=lower(trim(address)) and length(address)<=254),
  segment text not null default '' check (length(segment)<=60),
  registered_by uuid references auth.users(id) on delete set null,
  evidence text not null check(length(evidence) between 5 and 250),
  consent_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  unique(tenant_id,id),
  unique(tenant_id,address)
);
create index frizeo3_email_active_segment on public.frizeo3_email_contacts(tenant_id,segment,id) where unsubscribed_at is null;

create table public.frizeo3_email_unsubscribe_tokens (
  digest text primary key,
  tenant_id uuid not null,
  contact_id uuid not null,
  foreign key(tenant_id,contact_id) references public.frizeo3_email_contacts(tenant_id,id) on delete cascade
);
alter table public.frizeo3_email_unsubscribe_tokens enable row level security;
revoke all on public.frizeo3_email_unsubscribe_tokens from public,anon,authenticated;
grant select,insert on public.frizeo3_email_unsubscribe_tokens to service_role;
create index frizeo3_email_unsubscribe_contact on public.frizeo3_email_unsubscribe_tokens(tenant_id,contact_id);

create table public.frizeo3_email_campaigns (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  subject text not null check(length(subject) between 1 and 120),
  message text not null check(length(message) between 1 and 6000),
  segment text not null default '' check(length(segment)<=60),
  cadence text not null default 'once' check(cadence in ('once','weekly')),
  next_run_at timestamptz,
  state text not null default 'draft' check(state in ('draft','scheduled','queued','cancelled')),
  created_at timestamptz not null default now(),
  unique(tenant_id,id)
);
create index frizeo3_email_campaign_due on public.frizeo3_email_campaigns(tenant_id,next_run_at) where state='scheduled';
create index frizeo3_email_campaign_worker on public.frizeo3_email_campaigns(next_run_at,tenant_id) where state='scheduled';

create table public.frizeo3_email_deliveries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id uuid not null,
  contact_id uuid not null,
  scheduled_for timestamptz not null,
  state text not null default 'pending' check(state in ('pending','processing','sent','simulated','skipped','failed','uncertain')),
  provider_reference text,
  claimed_at timestamptz,
  finished_at timestamptz,
  foreign key(tenant_id,campaign_id) references public.frizeo3_email_campaigns(tenant_id,id) on delete cascade,
  foreign key(tenant_id,contact_id) references public.frizeo3_email_contacts(tenant_id,id) on delete cascade,
  unique(campaign_id,contact_id,scheduled_for)
);
create index frizeo3_email_delivery_tenant_state on public.frizeo3_email_deliveries(tenant_id,state,scheduled_for);
create index frizeo3_email_delivery_campaign on public.frizeo3_email_deliveries(tenant_id,campaign_id,state);
create index frizeo3_email_delivery_contact on public.frizeo3_email_deliveries(tenant_id,contact_id);

alter table public.frizeo3_premium_operations enable row level security;
alter table public.frizeo3_email_contacts enable row level security;
alter table public.frizeo3_email_campaigns enable row level security;
alter table public.frizeo3_email_deliveries enable row level security;
revoke all on public.frizeo3_premium_operations,public.frizeo3_email_contacts,public.frizeo3_email_campaigns,public.frizeo3_email_deliveries
  from public,anon,authenticated;
grant select,insert on public.frizeo3_premium_operations to service_role;
grant select,insert,update on public.frizeo3_email_contacts,public.frizeo3_email_campaigns,public.frizeo3_email_deliveries to service_role;

create function public.frizeo3_queue_salon_email(p_tenant uuid,p_campaign uuid,p_max_contacts int)
returns integer language plpgsql set search_path='' as $$
declare campaign public.frizeo3_email_campaigns%rowtype;
declare queued integer;
begin
  if p_max_contacts is null or p_max_contacts not between 1 and 1000 then raise exception 'invalid_audience_limit'; end if;
  select * into campaign from public.frizeo3_email_campaigns where tenant_id=p_tenant and id=p_campaign
    and state='scheduled' and next_run_at<=now() for update skip locked;
  if not found then return 0; end if;
  with eligible as materialized (
    select c.id from public.frizeo3_email_contacts c where c.tenant_id=p_tenant and c.unsubscribed_at is null
      and (campaign.segment='' or c.segment=campaign.segment)
    order by c.id limit (p_max_contacts+1)
  ), queued_rows as (
    insert into public.frizeo3_email_deliveries(tenant_id,campaign_id,contact_id,scheduled_for)
      select p_tenant,p_campaign,e.id,campaign.next_run_at from eligible e
      where (select count(*) from eligible)<=p_max_contacts on conflict do nothing returning 1
  )
  select case when (select count(*) from eligible)>p_max_contacts then -1
    else (select count(*) from queued_rows)::int end into queued;
  if queued<0 then return queued; end if;
  update public.frizeo3_email_campaigns set
    state=case when cadence='weekly' then 'scheduled' else 'queued' end,
    next_run_at=case when cadence='weekly' then
      (((now() at time zone 'Europe/Bucharest')::date
        + (7 - ((now() at time zone 'Europe/Bucharest')::date - (next_run_at at time zone 'Europe/Bucharest')::date) % 7)
        + (next_run_at at time zone 'Europe/Bucharest')::time) at time zone 'Europe/Bucharest') end
  where id=p_campaign;
  return queued;
end $$;
revoke all on function public.frizeo3_queue_salon_email(uuid,uuid,int) from public,anon,authenticated;
grant execute on function public.frizeo3_queue_salon_email(uuid,uuid,int) to service_role;

create function public.frizeo3_claim_salon_emails(p_tenant uuid,p_limit int)
returns setof public.frizeo3_email_deliveries language sql set search_path='' as $$
  with candidates as (
    select d.id from public.frizeo3_email_deliveries d
    where d.tenant_id=p_tenant and d.state='pending' order by d.scheduled_for,d.id
    limit least(greatest(coalesce(p_limit,0),0),25) for update skip locked
  )
  update public.frizeo3_email_deliveries d set state='processing',claimed_at=now()
  from candidates where candidates.id=d.id returning d.*
$$;
revoke all on function public.frizeo3_claim_salon_emails(uuid,int) from public,anon,authenticated;
grant execute on function public.frizeo3_claim_salon_emails(uuid,int) to service_role;

create function public.frizeo3_due_email_tenants(p_limit int)
returns table(tenant_id uuid) language sql stable set search_path='' as $$
  select due.tenant_id from (
    select c.tenant_id,c.next_run_at as due_at from public.frizeo3_email_campaigns c
      where c.state='scheduled' and c.next_run_at<=now()
    union all
    select d.tenant_id,d.scheduled_for from public.frizeo3_email_deliveries d where d.state='pending'
  ) due
  group by due.tenant_id order by min(due.due_at),due.tenant_id limit least(greatest(coalesce(p_limit,0),0),25)
$$;
revoke all on function public.frizeo3_due_email_tenants(int) from public,anon,authenticated;
grant execute on function public.frizeo3_due_email_tenants(int) to service_role;

create function public.frizeo3_premium_cost_summary(p_from timestamptz,p_to timestamptz)
returns table(tenant_id uuid,tenant_name text,feature text,currency text,operations bigint,
  known_cost_minor numeric,unknown_cost_count bigint,credits bigint) language sql stable set search_path='' as $$
  select l.tenant_id,t.name,l.feature,l.currency,count(*),
    coalesce(sum(l.phase4_cost_minor),0),
    count(*) filter(where l.cost_source is null),sum(l.credits_used)
  from public.usage_ledger l join public.tenants t on t.id=l.tenant_id
  where l.phase4_key is not null and l.created_at>=p_from and l.created_at<p_to
  group by l.tenant_id,t.name,l.feature,l.currency order by t.name,l.feature,l.currency
$$;
revoke all on function public.frizeo3_premium_cost_summary(timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.frizeo3_premium_cost_summary(timestamptz,timestamptz) to service_role;

create function public.frizeo3_premium_invoice_totals(p_from timestamptz,p_to timestamptz)
returns table(tenant_id uuid,gross_ron numeric) language sql stable set search_path='' as $$
  select i.tenant_id,sum(i.amount_ron) from public.tenant_fiscal_invoices i
  where i.status='issued' and i.issued_at>=p_from and i.issued_at<p_to
  group by i.tenant_id
$$;
revoke all on function public.frizeo3_premium_invoice_totals(timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.frizeo3_premium_invoice_totals(timestamptz,timestamptz) to service_role;

commit;
