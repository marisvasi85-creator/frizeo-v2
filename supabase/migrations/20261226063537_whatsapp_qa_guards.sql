-- No grant at migration time. Keep both commercial pause triggers in place.
create or replace function private.phase6_pause_whatsapp() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.wallet='whatsapp' then
    if tg_table_name='frizeo3_credit_topups' then raise exception 'whatsapp_sales_paused'; end if;
    if new.source='promo' and current_user='postgres'
       and current_setting('frizeo.qa_project',true)='fanxxytfuhnakfdzwssd'
       and new.tenant_id='5d9862a1-fd85-46f2-9c7e-635e813e067c'
       and new.source_ref='qa:demo:wa:v1' and new.units=20 and new.available=20
       and exists(select from public.tenants where id=new.tenant_id and slug='demo-barber-salon')
       then return new; end if;
    if new.source in ('monthly','promo') then return null; end if;
  end if;
  return new;
end $$;

create unique index wa_stop_once on public.wa_pilot_consent(tenant_id,booking_id)
 where version='stop-1';
create index wa_withdrawals on public.wa_pilot_consent(tenant_id,phone_id,recipient_hash,id desc) where not granted;

create function private.wa_guard_claim() returns trigger language plpgsql security invoker set search_path='' as $$
declare a public.wa_pilot_consent%rowtype;
begin
 if new.tenant_id<>'5d9862a1-fd85-46f2-9c7e-635e813e067c' then raise exception 'wa_qa_only'; end if;
 select * into a from public.wa_pilot_consent where tenant_id=new.tenant_id
   and booking_id=split_part(new.operation_key,':',2) order by id desc limit 1;
 if not found or not a.granted or a.phone_id<>new.phone_id or exists(
   select from public.wa_pilot_consent where tenant_id=a.tenant_id and phone_id=a.phone_id
     and recipient_hash=a.recipient_hash and not granted and version='stop-1'
 ) then raise exception 'wa_opt_out'; end if;
 if not exists(select from public.frizeo3_credit_lots where tenant_id=new.tenant_id and wallet='whatsapp'
   and source='promo' and source_ref='qa:demo:wa:v1' and voided_at is null and units=20)
 or exists(select from public.frizeo3_credit_lots where tenant_id=new.tenant_id and wallet='whatsapp'
   and source_ref<>'qa:demo:wa:v1' and voided_at is null)
 then raise exception 'wa_qa_balance_required'; end if;
 return new;
end $$;
revoke all on function private.wa_guard_claim() from public,anon,authenticated;
create trigger wa_guard_claim before insert on public.wa_pilot_messages for each row execute function private.wa_guard_claim();
