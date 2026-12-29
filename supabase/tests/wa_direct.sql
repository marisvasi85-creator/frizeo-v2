-- Isolated synthetic assets. Always roll back.
begin;
do $$
declare
 t uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); barber uuid:=gen_random_uuid();
 slot text:=(current_date+2)::text||'T12:00';
begin
 if has_function_privilege('authenticated','public.wa_direct_claim(uuid,text,text,text,text,text,integer)','execute')
 or has_function_privilege('anon','public.wa_pilot_due(uuid)','execute') then raise exception 'public access'; end if;
 insert into public.tenants(id,name,slug) values(t,'QA synthetic','wa-'||t);
 insert into auth.users(id,email,created_at) values(barber,barber::text||'@example.test',now());
 insert into public.barbers(id,tenant_id,user_id,display_name) values(barber,t,barber,'Synthetic');
 insert into public.bookings(id,tenant_id,barber_id,date,start_time,end_time,client_name,client_phone,status)
 values(b,t,barber,current_date+2,'12:00','12:30','Frizeo QA','0700000000','confirmed');
 insert into public.wa_pilot_connections(tenant_id,waba,phone_id,token_box,enabled) values(t,'fixture','phone','fixture',true);
 if public.wa_direct_claim(t,b::text,'hash','phone','confirmation',slot,5)<>'denied' then raise exception 'missing consent'; end if;
 insert into public.wa_pilot_consent(tenant_id,booking_id,recipient_hash,phone_id,granted) values(t,b::text,'hash','phone',true);
 if not exists(select from public.wa_pilot_due(t) where booking=b and kind='confirmation') then raise exception 'missing event'; end if;
 if public.wa_direct_claim(t,b::text,'hash','phone','confirmation',slot,5)<>'reserved'
 or public.wa_direct_claim(t,b::text,'hash','phone','confirmation',slot,5)<>'duplicate' then raise exception 'claim'; end if;
 if exists(select from public.wa_pilot_due(t)) then raise exception 'repeat'; end if;
 update public.wa_pilot_messages set wamid='direct-test' where tenant_id=t;
 if public.wa_pilot_status('wrong','phone','direct-test','read') then raise exception 'isolation'; end if;
 perform public.wa_pilot_status('fixture','phone','direct-test','delivered');
 perform public.wa_pilot_status('fixture','phone','direct-test','read');
 perform public.wa_pilot_status('fixture','phone','direct-test','failed');
 if not exists(select from public.wa_pilot_messages where tenant_id=t and state='read' and billing_mode='meta_direct')
 or exists(select from public.frizeo3_credit_operations where tenant_id=t and wallet='whatsapp') then raise exception 'settlement'; end if;
 insert into public.wa_pilot_consent(tenant_id,booking_id,recipient_hash,phone_id,granted,version)
 values(t,'stop:fixture','hash','phone',false,'stop-1');
 begin
  perform public.wa_direct_claim(t,b::text,'hash','phone','reminder',slot,5);
  raise exception 'stop ignored';
 exception when others then if sqlerrm<>'wa_opt_out' then raise; end if; end;
end $$;
rollback;
