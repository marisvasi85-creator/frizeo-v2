begin;
do $$
declare t uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); s uuid:=gen_random_uuid();
a uuid; req uuid:=gen_random_uuid(); result text;
begin
 a:=gen_random_uuid();
 insert into auth.users(id,email,email_confirmed_at,created_at,updated_at,raw_user_meta_data,raw_app_meta_data)
 values (a,a||'@example.test',now(),now(),now(),'{}','{}');
 insert into public.tenants(id,name,slug,phone,online_booking_enabled) values(t,'QA Welcome','qa-'||t,'0700000111',true);
 insert into public.tenant_users(tenant_id,user_id,role) values(t,a,'owner');
 insert into public.barbers(id,tenant_id,user_id,display_name,slug,active) values(b,t,a,'QA','qa-'||b,true);
 insert into public.barber_services(id,tenant_id,barber_id,name,active) values(s,t,b,'QA',true);
 insert into public.barber_weekly_schedule(tenant_id,barber_id,day_of_week,is_working,work_start,work_end)
 values(t,b,1,true,'09:00','17:00');
 update public.phase6_policy set enabled=true,budget_bani=1000,cost_bani=10,beneficiaries=10 where id;
 result:=public.phase6_promotion(t,a,req,'welcome');
 if result<>'visit_required' then raise exception 'pre-visit %',result; end if;
 insert into public.bookings(tenant_id,barber_id,barber_service_id,date,start_time,end_time,client_name,client_phone,created_via,status)
 values(t,b,s,current_date-2,'10:00','10:30','QA','0700000222','public','completed');
 result:=public.phase6_promotion(t,a,req,'welcome');
 if result<>'ok' then raise exception 'welcome %',result; end if;
 if public.phase6_promotion(t,a,gen_random_uuid(),'welcome')<>'claimed' then raise exception 'double';end if;
 if exists(select from public.frizeo3_demo_grants where tenant_id=t) then raise exception 'early_demo';end if;
 if (select count(*) from public.frizeo3_credit_lots where tenant_id=t and expires_at=now()+interval '90 days')<>4 then raise exception 'wallet';end if;
 if (select jsonb_object_agg(wallet::text,available) from public.frizeo3_credit_lots
     where tenant_id=t and source='promo' and source_ref=req::text)
     is distinct from '{"sms":10,"marketing_ai":10,"assistant":5,"email":50}'::jsonb then raise exception 'grant amounts'; end if;
 if exists(select from public.frizeo3_credit_lots where tenant_id=t and wallet='whatsapp' and expires_at=now()+interval '90 days') then raise exception 'unexpected whatsapp'; end if;
 result:=public.phase6_promotion(t,a,gen_random_uuid(),'reports'); if result<>'ok' or
    not exists(select from public.frizeo3_demo_grants where tenant_id=t and expires_at=now()+interval '7 days') then raise exception 'demo'; end if;
 if public.phase6_promotion(t,a,gen_random_uuid(),'reports')<>'duplicate' then raise exception 'demo replay'; end if;
end $$;
select 'pass' as phase6_welcome;
rollback;
