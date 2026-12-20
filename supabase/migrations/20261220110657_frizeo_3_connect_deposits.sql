begin;

create table public.frizeo5_connect_accounts (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  account_id text not null unique check (account_id ~ '^acct_[A-Za-z0-9]+$'),
  charges_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  details_submitted boolean not null default false,
  disabled_reason text,
  disconnected_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.frizeo5_service_policies (
  service_id uuid primary key references public.barber_services(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  mode text not null check(mode in ('none','fixed','percentage','full')),
  value integer,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  check ((mode in ('none','full') and value is null) or
    (mode='percentage' and value between 1 and 10000 and value is not null) or
    (mode='fixed' and value between 200 and 99999999 and value is not null))
);
create index frizeo5_service_policies_tenant on public.frizeo5_service_policies(tenant_id);
alter table public.bookings add column frizeo5_payment_required boolean not null default false;

create table public.frizeo5_booking_payments (
  id uuid primary key default gen_random_uuid(),
  public_token uuid not null unique default gen_random_uuid(),
  request_id uuid,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  booking_id uuid unique references public.bookings(id) on delete set null,
  original_booking_id uuid not null unique,
  account_id text not null,
  checkout_id text unique,
  intent_id text unique,
  charge_id text unique,
  amount_minor integer not null check (amount_minor between 200 and 99999999),
  service_total_minor integer not null check(service_total_minor>=amount_minor),
  currency text not null default 'ron' check(currency='ron'),
  service_name text not null,
  service_id uuid not null,
  barber_id uuid not null,
  policy_version integer not null,
  policy_mode text not null,
  policy_value integer,
  refund_policy_version text not null default 'staging_full_v1' check(refund_policy_version='staging_full_v1'),
  hold_expires_at timestamptz not null,
  accepted_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_minor integer not null default 0 check(refunded_minor>=0 and refunded_minor<=amount_minor),
  refund_id text unique,
  refund_status text,
  refund_reason text,
  disputed boolean not null default false,
  status text not null default 'pending' check(status in
    ('pending','expired','paid','refund_required','refund_pending','refund_failed','refunded')),
  failure_code text,
  updated_at timestamptz not null default now(),
  unique(tenant_id,request_id)
);
create index frizeo5_payment_tenant_history on public.frizeo5_booking_payments(tenant_id,accepted_at desc);
create index frizeo5_payment_work on public.frizeo5_booking_payments(status,hold_expires_at)
  where status in ('pending','refund_required','refund_pending','refund_failed');

create table public.frizeo5_connect_events (
  event_id text primary key,
  account_id text not null,
  event_type text not null,
  recorded_at timestamptz not null default now()
);

create table public.frizeo5_payment_audit (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  payment_id uuid references public.frizeo5_booking_payments(id) on delete cascade,
  actor_id uuid,
  action text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index frizeo5_audit_tenant on public.frizeo5_payment_audit(tenant_id,created_at desc);
create index frizeo5_audit_payment on public.frizeo5_payment_audit(payment_id) where payment_id is not null;

alter table public.frizeo5_connect_accounts enable row level security;
alter table public.frizeo5_service_policies enable row level security;
alter table public.frizeo5_booking_payments enable row level security;
alter table public.frizeo5_connect_events enable row level security;
alter table public.frizeo5_payment_audit enable row level security;
revoke all on public.frizeo5_connect_accounts,public.frizeo5_service_policies,public.frizeo5_booking_payments,
  public.frizeo5_connect_events,public.frizeo5_payment_audit from public,anon,authenticated;
grant select,insert,update on public.frizeo5_connect_accounts,public.frizeo5_service_policies,public.frizeo5_booking_payments to service_role;
grant select,insert on public.frizeo5_connect_events,public.frizeo5_payment_audit to service_role;

create function private.frizeo5_amount(p_price numeric,p_mode text,p_value integer)
returns integer language sql immutable set search_path='' as $$
  select case when p_price>0 and round(p_price*100)<=99999999 then
    case p_mode when 'fixed' then p_value when 'percentage' then round(round(p_price*100)*p_value/10000)::integer
      when 'full' then round(p_price*100)::integer end end
$$;
revoke all on function private.frizeo5_amount(numeric,text,integer) from public,anon,authenticated;
grant execute on function private.frizeo5_amount(numeric,text,integer) to service_role;

create function public.frizeo5_payment_quotes(p_barber uuid)
returns table(service_id uuid,tenant_id uuid,mode text,version integer,amount_minor integer,account_ready boolean)
language sql stable set search_path='' as $$
  select s.id,s.tenant_id,p.mode,p.version,
    case when a.amount between 200 and round(s.price*100) then a.amount end,
    coalesce(c.charges_enabled and c.payouts_enabled and c.details_submitted and c.disconnected_at is null,false)
  from public.barber_services s
  join public.frizeo5_service_policies p on p.service_id=s.id and p.tenant_id=s.tenant_id and p.mode<>'none'
  left join public.frizeo5_connect_accounts c on c.tenant_id=s.tenant_id
  cross join lateral (select private.frizeo5_amount(s.price,p.mode,p.value) as amount) a
  where s.barber_id=p_barber and s.active and s.deleted_at is null
$$;

create function public.frizeo5_set_policy(p_tenant uuid,p_actor uuid,p_service uuid,p_mode text,p_value integer)
returns integer language plpgsql set search_path='' as $$
declare
  service public.barber_services%rowtype;
  amount integer;
  saved_version integer;
begin
  if not exists(select from public.tenant_users where tenant_id=p_tenant and user_id=p_actor and role='owner') then
    raise exception 'owner_required';
  end if;
  select * into service from public.barber_services where id=p_service and tenant_id=p_tenant and deleted_at is null for share;
  if not found then raise exception 'service_not_found'; end if;
  if p_mode<>'none' then
    amount := private.frizeo5_amount(service.price,p_mode,p_value);
    if amount is null or amount<200 or amount>round(service.price*100) then raise exception 'invalid_deposit_amount'; end if;
  end if;
  insert into public.frizeo5_service_policies as p (service_id,tenant_id,mode,value)
    values(p_service,p_tenant,p_mode,p_value)
    on conflict(service_id) do update set mode=excluded.mode,value=excluded.value,version=p.version+1,updated_at=now()
    returning version into saved_version;
  insert into public.frizeo5_payment_audit(tenant_id,actor_id,action,detail)
    values(p_tenant,p_actor,'policy_updated',jsonb_build_object('service',p_service,'version',saved_version,'mode',p_mode,'value',p_value));
  return saved_version;
end $$;

create function private.frizeo5_guard_service_price()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  p public.frizeo5_service_policies%rowtype;
  amount integer;
begin
  if new.price is not distinct from old.price then return new; end if;
  select * into p from public.frizeo5_service_policies where service_id=old.id and tenant_id=old.tenant_id and mode<>'none';
  if not found then return new; end if;
  amount := private.frizeo5_amount(new.price,p.mode,p.value);
  if amount is null or amount<200 or amount>round(new.price*100) then
    raise exception 'Prețul nu acoperă regula curentă de plată. Actualizează regula din Plăți și avansuri.';
  end if;
  return new;
end $$;
revoke all on function private.frizeo5_guard_service_price() from public,anon,authenticated;
create trigger frizeo5_guard_service_price before update of price on public.barber_services
for each row execute function private.frizeo5_guard_service_price();

-- This transaction freezes the terms and links the payment before Checkout can be created.
create function public.frizeo5_begin_payment(
  p_booking uuid,p_request uuid,p_policy integer,p_amount integer,
  p_client_name text,p_phone text,p_email text,p_notes text
) returns public.frizeo5_booking_payments language plpgsql set search_path='' as $$
declare
  b public.bookings%rowtype;
  account public.frizeo5_connect_accounts%rowtype;
  policy public.frizeo5_service_policies%rowtype;
  service public.barber_services%rowtype;
  payment public.frizeo5_booking_payments%rowtype;
  amount integer;
begin
  select * into b from public.bookings where id=p_booking for update;
  if not found or b.status<>'pending' or b.expires_at is null or b.expires_at<=clock_timestamp()
    or b.created_via is distinct from 'public' then raise exception 'hold_unavailable'; end if;
  select * into payment from public.frizeo5_booking_payments where booking_id=b.id;
  if found then
    if p_request is not null and payment.request_id=p_request then return payment; end if;
    raise exception 'hold_already_linked';
  end if;
  select * into service from public.barber_services where id=b.barber_service_id and tenant_id=b.tenant_id
    and barber_id=b.barber_id and active and deleted_at is null for share;
  if not found or b.end_time<>b.start_time+make_interval(mins=>service.duration) then raise exception 'service_changed'; end if;
  select * into policy from public.frizeo5_service_policies where service_id=service.id and tenant_id=b.tenant_id for share;
  amount := private.frizeo5_amount(service.price,policy.mode,policy.value);
  if amount is null or amount<200 or amount>round(service.price*100)
    or p_policy is distinct from policy.version or p_amount is distinct from amount then raise exception 'quote_changed'; end if;
  select * into account from public.frizeo5_connect_accounts where tenant_id=b.tenant_id and charges_enabled
    and payouts_enabled and details_submitted and disconnected_at is null for share;
  if not found then raise exception 'connect_unavailable'; end if;
  insert into public.frizeo5_booking_payments
    (tenant_id,booking_id,original_booking_id,request_id,account_id,amount_minor,service_total_minor,service_name,
     service_id,barber_id,policy_version,policy_mode,policy_value,hold_expires_at)
    values(b.tenant_id,b.id,b.id,p_request,account.account_id,amount,round(service.price*100),
      coalesce(nullif(service.display_name,''),service.name),service.id,b.barber_id,policy.version,policy.mode,policy.value,b.expires_at)
    returning * into payment;
  update public.bookings set frizeo5_payment_required=true,client_name=p_client_name,client_phone=p_phone,
    client_email=nullif(p_email,''),client_notes=p_notes where id=b.id;
  insert into public.frizeo5_payment_audit(tenant_id,payment_id,action)
    values(b.tenant_id,payment.id,'checkout_started');
  return payment;
end $$;

-- Enforce the financial decision even when a caller bypasses the booking API.
create function private.frizeo5_guard_booking()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and old.frizeo5_payment_required then
    if not new.frizeo5_payment_required or new.tenant_id is distinct from old.tenant_id
      or new.barber_service_id is distinct from old.barber_service_id
      or new.barber_id is distinct from old.barber_id
      or (old.status='pending' and new.status='pending' and
        (new.date,new.start_time,new.end_time,new.expires_at,new.client_phone,new.client_name,new.client_email)
        is distinct from (old.date,old.start_time,old.end_time,old.expires_at,old.client_phone,old.client_name,old.client_email))
    then raise exception 'paid_booking_terms_locked'; end if;
    if old.status in ('cancelled','no_show','completed') and new.status='confirmed' then
      raise exception 'paid_booking_cannot_reopen'; end if;
  end if;
  if tg_op='UPDATE' and new.status=old.status then return new; end if;
  if new.status='confirmed' and (new.frizeo5_payment_required or (
    new.created_via='public' and exists(select from public.frizeo5_service_policies
      where service_id=new.barber_service_id and tenant_id=new.tenant_id and mode<>'none')
  )) and not exists(select from public.frizeo5_booking_payments
    where booking_id=new.id and tenant_id=new.tenant_id and status='paid') then
    raise exception 'booking_requires_verified_payment';
  end if;
  return new;
end $$;
revoke all on function private.frizeo5_guard_booking() from public,anon,authenticated;
create trigger frizeo5_guard_booking before insert or update on public.bookings
for each row execute function private.frizeo5_guard_booking();

create function public.frizeo5_apply_paid(p_payment uuid,p_account text,p_checkout text,p_intent text,p_charge text,
  p_amount integer,p_received_at timestamptz,p_charge_clear boolean,p_disputed boolean) returns text language plpgsql set search_path='' as $$
declare
  p public.frizeo5_booking_payments%rowtype;
  b public.bookings%rowtype;
  confirmed jsonb;
begin
  select * into p from public.frizeo5_booking_payments where id=p_payment and account_id=p_account;
  if not found then raise exception 'unknown_payment'; end if;
  if p.booking_id is not null then select * into b from public.bookings where id=p.booking_id for update; end if;
  select * into strict p from public.frizeo5_booking_payments where id=p_payment and account_id=p_account for update;
  if p.checkout_id is distinct from p_checkout or p.amount_minor is distinct from p_amount
    or p_intent is null or p_charge is null or p_received_at is null
    or (p.intent_id is not null and p.intent_id<>p_intent) or (p.charge_id is not null and p.charge_id<>p_charge)
  then raise exception 'payment_identity_mismatch'; end if;
  if p.paid_at is not null then return p.status; end if;
  if p_charge_clear and not p_disputed and not p.disputed and b.id is not null and b.status='pending' and b.expires_at>clock_timestamp()
    and p_received_at<=p.hold_expires_at
    and (b.date+b.start_time) at time zone 'Europe/Bucharest'>clock_timestamp()
  then
    -- If a scheduling or trust check fails, roll back only confirmation and refund the charge.
    begin
      update public.frizeo5_booking_payments set status='paid',paid_at=p_received_at,intent_id=p_intent,charge_id=p_charge,
        failure_code=null,updated_at=now() where id=p.id;
      confirmed := public.confirm_public_booking_with_outbox(b.id,b.client_name,b.client_phone,b.client_email,b.client_notes);
      if coalesce((confirmed->>'didConfirm')::boolean,false) then
        insert into public.frizeo5_payment_audit(tenant_id,payment_id,action) values(p.tenant_id,p.id,'booking_confirmed');
        return 'paid';
      end if;
      raise exception 'booking_no_longer_pending';
    exception when raise_exception or unique_violation or exclusion_violation or check_violation then
      null;
    end;
  end if;
  update public.frizeo5_booking_payments set status='refund_required',intent_id=p_intent,charge_id=p_charge,
    paid_at=p_received_at,refund_reason='late_or_lost_hold',disputed=(p.disputed or p_disputed),updated_at=now() where id=p.id;
  if b.status='pending' then update public.bookings set status='cancelled' where id=b.id; end if;
  insert into public.frizeo5_payment_audit(tenant_id,payment_id,action) values(p.tenant_id,p.id,'late_payment_refund');
  return 'refund_required';
end $$;

create function private.frizeo5_booking_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare p public.frizeo5_booking_payments%rowtype;
begin
  if not old.frizeo5_payment_required then return new; end if;
  if (new.status,new.date,new.start_time,new.end_time) is not distinct from
    (old.status,old.date,old.start_time,old.end_time) then return new; end if;
  select * into p from public.frizeo5_booking_payments where booking_id=new.id for update;
  if not found then return new; end if;
  if new.status='cancelled' and p.status in ('pending','paid') then
    update public.frizeo5_booking_payments set status=case when p.status='paid' then 'refund_required' else 'expired' end,
      refund_reason=case when p.status='paid' then 'booking_cancellation' else refund_reason end,updated_at=now()
      where id=p.id;
    insert into public.frizeo5_payment_audit(tenant_id,payment_id,action) values(p.tenant_id,p.id,'booking_cancelled');
  elsif new.status='no_show' and old.status<>new.status then
    insert into public.frizeo5_payment_audit(tenant_id,payment_id,action) values(p.tenant_id,p.id,'booking_no_show');
  elsif new.date is distinct from old.date or new.start_time is distinct from old.start_time then
    insert into public.frizeo5_payment_audit(tenant_id,payment_id,action,detail) values(p.tenant_id,p.id,'booking_rescheduled',
      jsonb_build_object('old_date',old.date,'old_start',old.start_time,'date',new.date,'start',new.start_time));
  end if;
  return new;
end $$;
revoke all on function private.frizeo5_booking_change() from public,anon,authenticated;
create trigger frizeo5_booking_change after update of status,date,start_time,end_time on public.bookings
for each row execute function private.frizeo5_booking_change();

create function public.frizeo5_reschedule_paid(p_booking uuid,p_token uuid,p_date date,p_start time)
returns public.bookings language plpgsql set search_path='' as $$
declare b public.bookings%rowtype;
begin
  select * into b from public.bookings where id=p_booking and reschedule_token=p_token
    and status='confirmed' and frizeo5_payment_required for update;
  if not found or (p_date+p_start) at time zone 'Europe/Bucharest' <= clock_timestamp()
    or not exists(select from public.frizeo5_booking_payments where booking_id=b.id and status='paid' and not disputed)
  then raise exception 'paid_booking_not_reschedulable'; end if;
  update public.bookings set date=p_date,start_time=p_start,end_time=p_start+(b.end_time-b.start_time),
    reschedule_token=gen_random_uuid(),reschedule_count=coalesce(b.reschedule_count,0)+1,
    reminder_24h_sent=false,reminder_2h_sent=false,reminder_sent=false
    where id=b.id returning * into b;
  return b;
end $$;

revoke all on function public.frizeo5_payment_quotes(uuid),public.frizeo5_set_policy(uuid,uuid,uuid,text,integer),
  public.frizeo5_begin_payment(uuid,uuid,integer,integer,text,text,text,text),
  public.frizeo5_apply_paid(uuid,text,text,text,text,integer,timestamptz,boolean,boolean),public.frizeo5_reschedule_paid(uuid,uuid,date,time)
  from public,anon,authenticated;
grant execute on function public.frizeo5_payment_quotes(uuid),public.frizeo5_set_policy(uuid,uuid,uuid,text,integer),
  public.frizeo5_begin_payment(uuid,uuid,integer,integer,text,text,text,text),
  public.frizeo5_apply_paid(uuid,text,text,text,text,integer,timestamptz,boolean,boolean),public.frizeo5_reschedule_paid(uuid,uuid,date,time)
  to service_role;

create function public.frizeo5_apply_refund(p_payment uuid,p_status text,p_refunded int,p_refund_id text,p_provider_status text)
returns void language plpgsql set search_path='' as $$
declare p public.frizeo5_booking_payments%rowtype;
begin
  select * into p from public.frizeo5_booking_payments where id=p_payment and paid_at is not null for update;
  if not found or p.disputed or p.status='refunded' or p_refunded<p.refunded_minor then return; end if;
  if p_status not in ('paid','refund_required','refund_pending','refund_failed','refunded')
    or p_refunded<0 or p_refunded>p.amount_minor or (p_status='refunded') is distinct from (p_refunded=p.amount_minor)
  then raise exception 'invalid_refund_projection'; end if;
  -- Provider reads must not undo the local refund request made by booking cancellation.
  if p_status='paid' and p.status<>'paid' then p_status:=p.status; end if;
  if (p.status,p.refunded_minor,p.refund_id,p.refund_status) is not distinct from
     (p_status,p_refunded,coalesce(p_refund_id,p.refund_id),p_provider_status) then return; end if;
  update public.frizeo5_booking_payments set status=p_status,refunded_minor=p_refunded,
    refund_id=coalesce(p_refund_id,refund_id),refund_status=p_provider_status,updated_at=now() where id=p.id;
  insert into public.frizeo5_payment_audit(tenant_id,payment_id,action,detail)
    values(p.tenant_id,p.id,'refund_reconciled',jsonb_build_object('status',p_status,'refunded_minor',p_refunded));
end $$;
revoke all on function public.frizeo5_apply_refund(uuid,text,int,text,text) from public,anon,authenticated;
grant execute on function public.frizeo5_apply_refund(uuid,text,int,text,text) to service_role;

create function public.frizeo5_owner_payment_action(p_payment uuid,p_tenant uuid,p_actor uuid,p_action text)
returns void language plpgsql set search_path='' as $$
declare
  p public.frizeo5_booking_payments%rowtype;
  b public.bookings%rowtype;
begin
  if not exists(select from public.tenant_users where tenant_id=p_tenant and user_id=p_actor and role='owner') then
    raise exception 'owner_required';
  end if;
  select * into p from public.frizeo5_booking_payments where id=p_payment and tenant_id=p_tenant;
  if not found or p.disputed then raise exception 'payment_not_available'; end if;
  select * into b from public.bookings where id=p.booking_id and tenant_id=p_tenant for update;
  if p_action='no_show' and b.status='confirmed'
    and (b.date+b.end_time) at time zone 'Europe/Bucharest' <= clock_timestamp()
    and p.status='paid'
  then
    update public.bookings set status='no_show' where id=b.id;
  elsif p_action='refund' and b.status in ('cancelled','no_show') and p.status='paid' then
    update public.frizeo5_booking_payments set status='refund_required',refund_reason='owner_override',updated_at=now()
      where id=p.id and status='paid' and not disputed;
  else raise exception 'action_not_available';
  end if;
  insert into public.frizeo5_payment_audit(tenant_id,payment_id,actor_id,action)
    values(p_tenant,p_payment,p_actor,'owner_'||p_action);
end $$;

create function public.frizeo5_payment_totals(p_tenant uuid,p_from timestamptz,p_to timestamptz)
returns table(paid bigint,refunded bigint,review_count bigint)
language sql stable set search_path='' as $$
  select coalesce(sum(amount_minor) filter(where paid_at is not null),0),coalesce(sum(refunded_minor),0),
    count(*) filter(where disputed or status in ('refund_required','refund_failed','refund_pending'))
  from public.frizeo5_booking_payments where tenant_id=p_tenant and accepted_at>=p_from and accepted_at<p_to
$$;
revoke all on function public.frizeo5_owner_payment_action(uuid,uuid,uuid,text),
  public.frizeo5_payment_totals(uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.frizeo5_owner_payment_action(uuid,uuid,uuid,text),
  public.frizeo5_payment_totals(uuid,timestamptz,timestamptz) to service_role;

commit;
