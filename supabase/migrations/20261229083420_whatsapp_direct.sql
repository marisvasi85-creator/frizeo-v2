-- No sender activation or wallet grant. Existing pilot reservations retain their settlement path.
alter table public.wa_pilot_messages add column billing_mode text not null default 'qa'
 check (billing_mode in ('qa','meta_direct'));

create or replace function private.wa_guard_claim() returns trigger language plpgsql security invoker set search_path='' as $$
declare a public.wa_pilot_consent%rowtype;
begin
 if new.billing_mode='qa' and new.tenant_id<>'5d9862a1-fd85-46f2-9c7e-635e813e067c' then raise exception 'wa_qa_only'; end if;
 select * into a from public.wa_pilot_consent where tenant_id=new.tenant_id
   and booking_id=split_part(new.operation_key,':',2) order by id desc limit 1;
 if not found or not a.granted or a.phone_id<>new.phone_id or exists(
   select from public.wa_pilot_consent where tenant_id=a.tenant_id and phone_id=a.phone_id
     and recipient_hash=a.recipient_hash and not granted and version='stop-1'
 ) then raise exception 'wa_opt_out'; end if;
 if new.billing_mode='meta_direct' then
   if not exists(select from public.wa_pilot_connections c where c.tenant_id=new.tenant_id
     and c.enabled and c.phone_id=new.phone_id and c.token_box not in ('','env:wa-demo-v1')
     and c.waba<>'4589693697949934' and c.phone_id<>'1561747960345780')
   then raise exception 'wa_direct_sender_required'; end if;
   return new;
 end if;
 if exists(select from public.wa_pilot_connections c where c.tenant_id=new.tenant_id and c.enabled
     and (c.token_box<>'env:wa-demo-v1' or c.phone_id<>new.phone_id
       or c.phone_id<>'1561747960345780' or c.waba<>'4589693697949934'))
 then raise exception 'wa_qa_sender_required'; end if;
 if not exists(select from public.frizeo3_credit_lots where tenant_id=new.tenant_id and wallet='whatsapp'
   and source='promo' and source_ref='qa:demo:wa:v1' and voided_at is null and units=20)
 or exists(select from public.frizeo3_credit_lots where tenant_id=new.tenant_id and wallet='whatsapp'
   and source_ref<>'qa:demo:wa:v1' and voided_at is null)
 then raise exception 'wa_qa_balance_required'; end if;
 return new;
end $$;

create or replace function public.wa_pilot_status(p_waba text,p_phone text,p_id text,p_state text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare m public.wa_pilot_messages%rowtype;
begin
 if p_state is null or p_state not in ('sent','delivered','read','failed') then return false; end if;
 select msg.* into m from public.wa_pilot_messages msg
 join public.wa_pilot_connections c on c.tenant_id=msg.tenant_id and c.phone_id=msg.phone_id
 where c.waba=p_waba and c.phone_id=p_phone and msg.wamid=p_id for update of msg;
 if not found then return false; end if;
 if m.state in ('failed','read') or (m.state='delivered' and p_state<>'read') or m.state=p_state then return true; end if;
 if m.billing_mode='qa' and p_state in ('delivered','read','failed') and m.state<>'delivered' then
   if not public.frizeo3_credit_finish(m.tenant_id,'whatsapp',m.operation_key,
     case when p_state='failed' then 'released' else 'settled' end) then
     raise exception 'wa_reconcile_required';
   end if;
 end if;
 update public.wa_pilot_messages set state=p_state where id=m.id;
 return true;
end $$;

-- Lock the same sender row as QA. Direct billing has no wallet mutations.
create function public.wa_direct_claim(p_tenant uuid,p_booking text,p_recipient text,p_phone text,p_kind text,p_slot text,p_limit int)
returns text language plpgsql security invoker set search_path='' as $$
declare c public.wa_pilot_connections%rowtype;
 a public.wa_pilot_consent%rowtype;
 k text;

begin
 select * into c from public.wa_pilot_connections where tenant_id=p_tenant and phone_id=p_phone and enabled for update;
 if not found or p_limit is null or p_limit not between 1 and 20 or p_kind not in ('confirmation','reminder','cancelled','rescheduled') then return 'disabled'; end if;
 select * into a from public.wa_pilot_consent where tenant_id=p_tenant and booking_id=p_booking order by id desc limit 1;
 if not found or not a.granted or a.recipient_hash<>p_recipient or a.phone_id<>p_phone then return 'denied'; end if;
 if not exists(select from public.bookings b where b.client_name='Frizeo QA' and b.tenant_id=p_tenant and b.id::text=p_booking
   and b.date::text||'T'||left(b.start_time::text,5)=p_slot
   and b.status::text=case when p_kind='cancelled' then 'cancelled' else 'confirmed' end) then return 'stale'; end if;
 if (select count(*) from public.wa_pilot_messages where tenant_id=p_tenant and created_at>now()-interval '24 hours')>=least(c.daily_limit,p_limit) then return 'limit'; end if;
 k:='wa:'||p_booking||':'||p_kind||':'||p_slot;
 insert into public.wa_pilot_messages(tenant_id,phone_id,operation_key,billing_mode)
 values(p_tenant,p_phone,k,'meta_direct') on conflict(tenant_id,operation_key) do nothing;
 if not found then return 'duplicate'; end if;
 return 'reserved';
end $$;
revoke all on function public.wa_direct_claim(uuid,text,text,text,text,text,int) from public,anon,authenticated;
grant execute on function public.wa_direct_claim(uuid,text,text,text,text,text,int) to service_role;

-- A bounded catch-up window prevents sending stale notifications after a pause.
create function public.wa_pilot_due(p_tenant uuid)
returns table(booking uuid,kind text) language sql stable security invoker set search_path='' as $$
 select b.id, e.kind
 from public.bookings b join public.wa_pilot_connections c on c.tenant_id=b.tenant_id and c.enabled
 join lateral (select * from public.wa_pilot_consent a where a.tenant_id=b.tenant_id
   and a.booking_id=b.id::text order by a.id desc limit 1) a on a.granted and a.phone_id=c.phone_id
 cross join lateral (values
   (case when b.rescheduled_from is null then 'confirmation' else 'rescheduled' end,
      b.status='confirmed' and b.created_at>now()-interval '10 minutes'),
   ('cancelled', b.status='cancelled' and b.updated_at>now()-interval '10 minutes'
      and not exists(select from public.bookings child where child.rescheduled_from=b.id)),
   ('reminder', b.status='confirmed' and b.created_at<=now()-interval '10 minutes'
      and (b.date+b.start_time) at time zone 'Europe/Bucharest' <= now()+interval '2 hours')
 ) e(kind,due)
 where b.tenant_id=p_tenant and b.client_name='Frizeo QA' and e.due
   and (b.date+b.start_time) at time zone 'Europe/Bucharest'>now()
   and not exists(select from public.wa_pilot_messages m where m.tenant_id=b.tenant_id
     and m.operation_key='wa:'||b.id::text||':'||e.kind||':'||b.date::text||'T'||left(b.start_time::text,5))
   and not exists(select from public.wa_pilot_consent s where s.tenant_id=b.tenant_id and s.phone_id=c.phone_id
     and s.recipient_hash=a.recipient_hash and s.version='stop-1' and not s.granted)
 order by b.date,b.start_time,b.id limit 10;
$$;
revoke all on function public.wa_pilot_due(uuid) from public,anon,authenticated;
grant execute on function public.wa_pilot_due(uuid) to service_role;
