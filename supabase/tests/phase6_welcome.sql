begin;
do $$
declare t uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); s uuid:=gen_random_uuid();
a uuid; req uuid:=gen_random_uuid(); result text;
begin
 select t0.id,u.user_id,br.id,sv.id into strict t,a,b,s from public.tenant_users u
 join auth.users au on au.id=u.user_id join public.tenants t0 on t0.id=u.tenant_id
 join public.barbers br on br.tenant_id=t0.id join public.barber_services sv on sv.barber_id=br.id
 where u.role='owner' and au.email_confirmed_at is not null and t0.online_booking_enabled
 and length(regexp_replace(t0.phone,'[^0-9]','','g'))>=9 and br.active and sv.active and sv.deleted_at is null
 and exists(select from public.barber_weekly_schedule w where w.barber_id=br.id and w.is_working)
 and not exists(select from public.phase6_promotions m where m.tenant_id=t0.id)
 and not exists(select from public.frizeo3_demo_grants d where d.tenant_id=t0.id)
 and not exists(select from public.bookings bk where bk.tenant_id=t0.id and bk.created_via='public' and bk.status='completed')
 limit 1;
 update public.phase6_policy set enabled=true,budget_bani=1000,cost_bani=10,beneficiaries=10 where id;
 result:=public.phase6_promotion(t,a,req,'welcome');
 if result<>'visit_required' then raise exception 'pre-visit %',result; end if;
 insert into public.bookings(tenant_id,barber_id,barber_service_id,date,start_time,end_time,client_name,client_phone,created_via,status)
 values(t,b,s,current_date-2,'10:00','10:30','QA','0700000222','public','completed');
 result:=public.phase6_promotion(t,a,req,'welcome');
 if result<>'ok' then raise exception 'welcome %',result; end if;
 if public.phase6_promotion(t,a,gen_random_uuid(),'welcome')<>'claimed' then raise exception 'double';end if;
 if exists(select from public.frizeo3_demo_grants where tenant_id=t) then raise exception 'early_demo';end if;
 if (select count(*) from public.frizeo3_credit_lots where tenant_id=t and expires_at=now()+interval '90 days')<>5 then raise exception 'wallet';end if;
 result:=public.phase6_promotion(t,a,gen_random_uuid(),'reports'); if result<>'ok' or
    not exists(select from public.frizeo3_demo_grants where tenant_id=t and expires_at=now()+interval '7 days') then raise exception 'demo'; end if;
end $$;
rollback;
