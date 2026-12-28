-- Run only against verified staging. Never commit the test fixtures.
begin;
set local frizeo.qa_project='fanxxytfuhnakfdzwssd';
do $$
declare t uuid:='5d9862a1-fd85-46f2-9c7e-635e813e067c';
begin
 if exists(select from pg_class where relname like 'wa_pilot_%' and relkind='r'
   and (not relrowsecurity or has_table_privilege('authenticated',oid,'select') or has_table_privilege('anon',oid,'insert')))
 then raise exception 'wa_public_access'; end if;
 for i in 1..2 loop
  perform public.frizeo3_credit_grant(t,'whatsapp','promo','qa:demo:wa:v1',20,null);
 end loop;
 perform public.frizeo3_credit_grant(t,'whatsapp','promo','regular',20,null);
 perform public.frizeo3_credit_grant(t,'whatsapp','monthly','regular',20,null);
 perform public.frizeo3_credit_grant(gen_random_uuid(),'whatsapp','promo','qa:demo:wa:v1',20,null);
 if (select sum(available) from public.frizeo3_credit_lots where tenant_id=t and wallet='whatsapp') is distinct from 20::bigint then raise exception 'bad_grant'; end if;
 insert into public.wa_pilot_connections(tenant_id,waba,phone_id,token_box) values(t,'qa','qa','fixture');
 insert into public.wa_pilot_consent(tenant_id,booking_id,recipient_hash,phone_id,granted) values(t,'test','hash','qa',true);
 if public.frizeo3_credit_reserve(t,'whatsapp','wa:test:confirmation:slot',1)<>'reserved' then raise exception 'reserve'; end if;
 insert into public.wa_pilot_messages(tenant_id,phone_id,operation_key,wamid) values(t,'qa','wa:test:confirmation:slot','qa-id');
 if public.wa_pilot_status('wrong','qa','qa-id','read') then raise exception 'wrong_sender'; end if;
 if public.wa_pilot_status('qa','wrong','qa-id','read') then raise exception 'wrong_phone'; end if;
 if public.wa_pilot_status('qa','qa','unknown','delivered') then raise exception 'wrong_wamid'; end if;
 perform public.wa_pilot_status('qa','qa','qa-id','sent');
 if public.frizeo3_credit_reserve(t,'whatsapp','wa:test:confirmation:slot',1) is distinct from 'duplicate:reserved'
 then raise exception 'sent_not_reserved'; end if;
 perform public.wa_pilot_status('qa','qa','qa-id','delivered');
 perform public.wa_pilot_status('qa','qa','qa-id','sent');
 if public.frizeo3_credit_reserve(t,'whatsapp','wa:test:confirmation:slot',1) is distinct from 'duplicate:settled'
 then raise exception 'delivery_not_settled'; end if;
 perform public.wa_pilot_status('qa','qa','qa-id','delivered');
 perform public.wa_pilot_status('qa','qa','qa-id','read');
 perform public.wa_pilot_status('qa','qa','qa-id','failed');
 if (select available from public.frizeo3_credit_lots where tenant_id=t and wallet='whatsapp')<>19 or
 (select state from public.wa_pilot_messages where wamid='qa-id')<>'read' then raise exception 'replay'; end if;
 insert into public.wa_pilot_consent(tenant_id,booking_id,recipient_hash,phone_id,granted,version) values(t,'stop:1','hash','qa',false,'stop-1');
 begin
  insert into public.wa_pilot_messages(tenant_id,phone_id,operation_key) values(t,'qa','wa:test:reminder:slot');
  raise exception 'stop_ignored';
 exception when others then if sqlerrm<>'wa_opt_out' then raise; end if; end;
end $$;
rollback;
