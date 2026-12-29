begin;
do $$
declare
 t uuid; other uuid; a uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); k text:=req::text;
begin
 select min(id::text)::uuid,max(id::text)::uuid into t,other from public.tenants;
 if t is null or t=other then raise exception 'two staging tenants required'; end if;
 if has_function_privilege('authenticated','public.phase6_promotion(uuid,uuid,uuid,text,jsonb)','execute')
 or has_table_privilege('anon','public.phase6_promotions','select') then raise exception 'public access'; end if;
 if public.phase6_promotion(other,a,req,'welcome')<>'verify_owner' then raise exception 'tenant'; end if;
 update public.phase6_policy set budget_bani=10,beneficiaries=1 where id;
 if public.phase6_promotion(t,a,req,'manual','{"credits":{"assistant":5},"cost_bani":10}')<>'ok' then raise exception 'grant'; end if;
 if public.phase6_promotion(t,a,req,'manual','{"credits":{"assistant":5},"cost_bani":10}')<>'duplicate' then raise exception 'replay'; end if;
 if public.phase6_promotion(other,a,gen_random_uuid(),'pro','{"cost_bani":10}')<>'budget' then raise exception 'budget'; end if;
 if public.frizeo3_credit_reserve(t,'assistant',k,1)<>'reserved' then raise exception 'reserve'; end if;
 perform public.frizeo3_credit_finish(t,'assistant',k,'settled');
 perform public.phase6_promotion(t,a,gen_random_uuid(),'revoke',jsonb_build_object('target',req));
 if exists(select from public.frizeo3_credit_lots where source_ref=k and (tenant_id<>t or available<>4 or voided_at is null)) then raise exception 'revocation'; end if;
 begin
   insert into public.frizeo3_credit_topups(tenant_id,wallet,request_id,sku,units,amount_minor) values(t,'whatsapp',req,'qa',100,2500);
   raise exception 'order_accepted';
 exception when raise_exception then
   if sqlerrm<>'whatsapp_sales_paused' then raise; end if;
 end;
 perform public.phase6_monthly(t,k,now()+interval '30 days',k,200,100,50,500);
 perform public.phase6_monthly(t,k,now()+interval '30 days','retry:'||k,200,100,50,500);
 if (select sum(units) from public.frizeo3_credit_lots where source_ref=k and source='monthly' and tenant_id=t)<>650 then raise exception 'monthly'; end if;
 perform public.phase6_monthly(t,'old:'||k,now()-interval '1 day','old:'||k,200,100,50,500);
 if exists(select from public.frizeo3_credit_lots where source_ref='old:'||k) then raise exception 'expired'; end if;
end $$;
select 'pass' as phase6_sql;
rollback;
