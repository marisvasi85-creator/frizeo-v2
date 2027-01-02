-- Run only against the isolated staging project. All fixtures roll back.
begin;
set local role service_role;
do $verification$
declare
  a uuid; b uuid; paid_order uuid; held_order uuid;
  request uuid := gen_random_uuid();
  actual text;
begin
  insert into public.tenants(name,slug) values ('Phase 2 fixture A','phase2-credit-fixture-a') returning id into a;
  insert into public.tenants(name,slug) values ('Phase 2 fixture B','phase2-credit-fixture-b') returning id into b;
  perform public.frizeo3_credit_monthly(a,'sub_test:123',now()+interval '1 month','evt_phase2_monthly',300,50);
  perform public.frizeo3_credit_monthly(a,'sub_test:123',now()+interval '1 month','evt_phase2_monthly',300,50);
  perform public.frizeo3_credit_monthly(a,'sub_test:123',now()+interval '1 month','evt_phase2_monthly_distinct',300,50);
  if (select available from public.frizeo3_credit_balance(a) where wallet='whatsapp') <> 300
    or (select available from public.frizeo3_credit_balance(a) where wallet='sms') <> 0
    or (select available from public.frizeo3_credit_balance(a) where wallet='marketing_ai') <> 50
    or (select sum(available) from public.frizeo3_credit_balance(b)) <> 0 then
    raise exception 'monthly allowance or tenant isolation failed'; end if;
  perform public.frizeo3_credit_grant(a,'whatsapp','promo','fixture-expired',999,now()-interval '1 second');
  perform public.frizeo3_credit_grant(a,'whatsapp','promo','fixture-live',2,now()+interval '1 day');
  actual := public.frizeo3_credit_reserve(a,'whatsapp','fixture-hold',3);
  if actual <> 'reserved'
    or (select promo from public.frizeo3_credit_balance(a) where wallet='whatsapp') <> 0
    or (select monthly from public.frizeo3_credit_balance(a) where wallet='whatsapp') <> 299 then
    raise exception 'earliest expiry reservation failed (%)', actual; end if;
  perform public.frizeo3_credit_finish(a,'whatsapp','fixture-hold','uncertain');
  perform public.frizeo3_credit_finish(a,'whatsapp','fixture-hold','released');
  if public.frizeo3_credit_finish(a,'whatsapp','fixture-hold','released')
    or (select available from public.frizeo3_credit_balance(a) where wallet='whatsapp') <> 302 then
    raise exception 'idempotent release failed'; end if;

  insert into public.frizeo3_credit_topups(tenant_id,wallet,request_id,sku,units,amount_minor)
    values(a,'sms',gen_random_uuid(),'fixture_sms',10,1000) returning id into paid_order;
  perform public.frizeo3_credit_topup_apply(paid_order,'pi_phase2_fixture',false);
  perform public.frizeo3_credit_topup_apply(paid_order,'pi_phase2_fixture',false);
  actual := public.frizeo3_credit_simulate(a,'sms',request);
  if actual <> 'reserved' then raise exception 'simulation failed'; end if;
  actual := public.frizeo3_credit_simulate(a,'sms',request);
  if actual <> 'duplicate:settled'
    or (select available from public.frizeo3_credit_balance(a) where wallet='sms') <> 9 then
    raise exception 'idempotent purchase/debit failed'; end if;
  perform public.frizeo3_credit_reserve(a,'sms','fixture-refund-hold',1);
  perform public.frizeo3_credit_topup_apply(paid_order,'pi_phase2_fixture',true);
  perform public.frizeo3_credit_finish(a,'sms','fixture-refund-hold','released');
  if (select available from public.frizeo3_credit_balance(a) where wallet='sms') <> 0 then
    raise exception 'refunded credit revived'; end if;

  insert into public.frizeo3_credit_topups(tenant_id,wallet,request_id,sku,units,amount_minor)
    values(b,'marketing_ai',gen_random_uuid(),'fixture_ai',10,1000) returning id into held_order;
  perform public.frizeo3_credit_topup_apply(held_order,'pi_phase2_held',true);
  perform public.frizeo3_credit_topup_apply(held_order,'pi_phase2_held',false);
  if (select state from public.frizeo3_credit_topups where id=held_order) <> 'review'
    or (select available from public.frizeo3_credit_balance(b) where wallet='marketing_ai') <> 0 then
    raise exception 'out-of-order refund paid credits'; end if;

  if has_table_privilege('authenticated','public.frizeo3_credit_lots','select')
    or has_table_privilege('anon','public.frizeo3_credit_topups','select')
    or has_function_privilege('authenticated','public.frizeo3_credit_balance(uuid)','execute')
    or has_function_privilege('anon','public.frizeo3_credit_simulate(uuid,public.frizeo3_wallet_kind,uuid)','execute') then
    raise exception 'public access allowed'; end if;
end
$verification$;
rollback;
select version,name from supabase_migrations.schema_migrations where name='frizeo_3_consumables';
