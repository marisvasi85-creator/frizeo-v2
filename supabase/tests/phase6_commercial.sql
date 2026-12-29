begin;
do $$
declare
 t uuid; other uuid; a uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); k text:=req::text;
begin
 t:=gen_random_uuid(); other:=gen_random_uuid();
 insert into public.tenants(id,name,slug) values (t,'QA Commercial','qa-'||t),(other,'QA Control','qa-'||other);
 if has_function_privilege('authenticated','public.phase6_promotion(uuid,uuid,uuid,text,jsonb)','execute')
 or has_table_privilege('anon','public.phase6_promotions','select') then raise exception 'public access'; end if;
 if public.phase6_promotion(other,a,req,'welcome')<>'verify_owner' then raise exception 'tenant'; end if;
 update public.phase6_policy set budget_bani=10,beneficiaries=1 where id;
 if public.phase6_promotion(t,a,req,'manual','{"credits":{"assistant":5},"cost_bani":10}')<>'ok' then raise exception 'grant'; end if;
 if public.phase6_promotion(t,a,req,'manual','{"credits":{"assistant":5},"cost_bani":10}')<>'duplicate' then raise exception 'replay'; end if;
 if public.phase6_promotion(other,a,gen_random_uuid(),'pro','{"cost_bani":10}')<>'budget' then raise exception 'budget'; end if;
 if public.frizeo3_credit_reserve(t,'assistant',k,1)<>'reserved' then raise exception 'reserve'; end if;
 if public.frizeo3_credit_reserve(t,'assistant',k,1)<>'duplicate:reserved' then raise exception 'repeat reserve'; end if;
 if public.frizeo3_credit_reserve(t,'assistant','over:'||k,2147483647)<>'insufficient' then raise exception 'overdraft'; end if;
 if exists(select from public.frizeo3_credit_operations where tenant_id=other and operation_key=k) then raise exception 'cross tenant'; end if;
 perform public.frizeo3_credit_finish(t,'assistant',k,'settled');
 if public.frizeo3_credit_reserve(t,'assistant',k,1)<>'duplicate:settled' then raise exception 'repeat settled'; end if;
 perform public.phase6_promotion(t,a,gen_random_uuid(),'revoke',jsonb_build_object('target',req));
 if not exists(select from public.frizeo3_credit_lots where source_ref=k and tenant_id=t and wallet='assistant' and available=4 and voided_at is not null) then raise exception 'revocation'; end if;
 begin
   insert into public.frizeo3_credit_topups(tenant_id,wallet,request_id,sku,units,amount_minor) values(t,'whatsapp',req,'qa',100,2500);
   raise exception 'order_accepted';
 exception when raise_exception then
   if sqlerrm<>'whatsapp_sales_paused' then raise; end if;
 end;
 perform public.phase6_monthly(t,k,now()+interval '30 days',k,200,100,50,500);
 perform public.phase6_monthly(t,k,now()+interval '30 days','retry:'||k,200,100,50,500);
 if (select coalesce(sum(units),0) from public.frizeo3_credit_lots where source_ref=k and source='monthly' and tenant_id=t)<>650 then raise exception 'monthly'; end if;
 if exists(select from public.frizeo3_credit_lots where source_ref=k and (wallet='whatsapp' or tenant_id<>t)) then raise exception 'unexpected grant'; end if;
 perform public.phase6_monthly(t,'old:'||k,now()-interval '1 day','old:'||k,200,100,50,500);
 if exists(select from public.frizeo3_credit_lots where source_ref='old:'||k) then raise exception 'expired'; end if;
 -- Assert both visibility and isolation, so an empty result cannot pass.
 insert into auth.users(id,email,email_confirmed_at,created_at,updated_at,raw_user_meta_data,raw_app_meta_data)
 values(a,a||'@example.test',now(),now(),now(),'{}','{}');
 insert into public.tenant_users(tenant_id,user_id,role) values(t,a,'owner');
 insert into public.subscriptions(tenant_id,plan_id)
 select x.id,p.id from public.tenants x cross join public.plans p
 where x.id in (t,other) and p.slug='free' on conflict (tenant_id) do nothing;
 if (select count(*) from public.subscriptions where tenant_id in (t,other))<>2 then raise exception 'setup'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 set local role authenticated;
 if not exists(select from public.subscriptions where tenant_id=t)
    or exists(select from public.subscriptions where tenant_id=other) then raise exception 'subscription RLS'; end if;
 reset role;
end $$;
select 'pass' as phase6_sql;
rollback;
