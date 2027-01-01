begin;
create table public.wa_pilot_signup(
 tenant_id uuid primary key references public.tenants(id) on delete cascade,
 owner_id uuid not null, nonce uuid not null, expires timestamptz not null
);
alter table public.wa_pilot_signup enable row level security;
revoke all on public.wa_pilot_signup from public,anon,authenticated;
grant select,insert,update,delete on public.wa_pilot_signup to service_role;
create table public.wa_pilot_connections (
 tenant_id uuid primary key references public.tenants(id) on delete cascade,
 waba text not null unique, phone_id text not null unique,
 token_box text not null, enabled boolean not null default false,
 daily_limit int not null default 5 check(daily_limit between 0 and 20),
 connected_at timestamptz not null default now()
);
create table public.wa_pilot_messages (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete cascade,
 phone_id text not null, operation_key text not null,
 wamid text unique, state text not null default 'reserved'
 check(state in ('reserved','sent','delivered','read','failed','uncertain')),
 created_at timestamptz not null default now(), unique(tenant_id,operation_key)
);
create index wa_pilot_history on public.wa_pilot_messages(tenant_id,created_at desc);
alter table public.wa_pilot_connections enable row level security;
alter table public.wa_pilot_messages enable row level security;
revoke all on public.wa_pilot_connections,public.wa_pilot_messages from public,anon,authenticated;
grant select,insert,update,delete on public.wa_pilot_connections,public.wa_pilot_messages to service_role;
create function public.wa_pilot_status(p_waba text,p_phone text,p_id text,p_state text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare m public.wa_pilot_messages%rowtype;
begin
 if p_state is null or p_state not in ('sent','delivered','read','failed') then return false; end if;
 select msg.* into m from public.wa_pilot_messages msg
 join public.wa_pilot_connections c on c.tenant_id=msg.tenant_id and c.phone_id=msg.phone_id
 where c.waba=p_waba and c.phone_id=p_phone and msg.wamid=p_id for update of msg;
 if not found then return false; end if;
 if m.state in ('failed','read') or (m.state='delivered' and p_state<>'read') or m.state=p_state then return true; end if;
 if p_state in ('delivered','read','failed') and m.state<>'delivered' then
   if not public.frizeo3_credit_finish(m.tenant_id,'whatsapp',m.operation_key,
     case when p_state='failed' then 'released' else 'settled' end) then
     raise exception 'wa_reconcile_required';
   end if;
 end if;
 update public.wa_pilot_messages set state=p_state where id=m.id;
 return true;
end $$;
revoke all on function public.wa_pilot_status(text,text,text,text) from public,anon,authenticated;
grant execute on function public.wa_pilot_status(text,text,text,text) to service_role;
create table public.wa_pilot_consent (
 id bigint generated always as identity primary key,
 tenant_id uuid not null references public.tenants(id) on delete cascade,
 booking_id text not null, recipient_hash text not null, phone_id text not null,
 granted boolean not null, version text not null default 'ro-1',
 created_at timestamptz not null default now()
);
create index wa_consent_lookup on public.wa_pilot_consent(tenant_id,booking_id,id desc);
alter table public.wa_pilot_consent enable row level security;
revoke all on public.wa_pilot_consent from public,anon,authenticated;
grant select,insert on public.wa_pilot_consent to service_role;
create function public.wa_pilot_claim(p_tenant uuid,p_booking text,p_recipient text,p_phone text,p_kind text,p_slot text,p_limit int)
returns text language plpgsql security invoker set search_path='' as $$
declare c public.wa_pilot_connections%rowtype;
 a public.wa_pilot_consent%rowtype;
 k text;
 result text;
begin
 select * into c from public.wa_pilot_connections where tenant_id=p_tenant and phone_id=p_phone and enabled for update;
 if not found or p_limit is null or p_limit not between 1 and 20 or p_kind not in ('confirmation','reminder','cancelled','rescheduled') then return 'disabled'; end if;
 select * into a from public.wa_pilot_consent where tenant_id=p_tenant and booking_id=p_booking order by id desc limit 1;
 if not found or not a.granted or a.recipient_hash<>p_recipient or a.phone_id<>p_phone then return 'denied'; end if;
 if not exists(select from public.bookings b where b.tenant_id=p_tenant and b.id::text=p_booking
   and b.date::text||'T'||left(b.start_time::text,5)=p_slot
   and b.status::text=case when p_kind='cancelled' then 'cancelled' else 'confirmed' end) then return 'stale'; end if;
 if (select count(*) from public.wa_pilot_messages where tenant_id=p_tenant and created_at>now()-interval '24 hours')>=least(c.daily_limit,p_limit) then return 'limit'; end if;
 k:='wa:'||p_booking||':'||p_kind||':'||p_slot;
 result:=public.frizeo3_credit_reserve(p_tenant,'whatsapp',k,1);
 if result='reserved' then
 insert into public.wa_pilot_messages(tenant_id,phone_id,operation_key) values(p_tenant,p_phone,k);
 end if;
 return result;
end $$;
revoke all on function public.wa_pilot_claim(uuid,text,text,text,text,text,int) from public,anon,authenticated;
grant execute on function public.wa_pilot_claim(uuid,text,text,text,text,text,int) to service_role;
commit;
