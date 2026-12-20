-- Run only against Frizeo Staging. All writes in this file are rolled back.
begin;

do $$
declare
  tenant_a uuid := gen_random_uuid();
  tenant_b uuid := gen_random_uuid();
  contact_a uuid := gen_random_uuid();
  contact_b uuid := gen_random_uuid();
  unsubscribed_contact uuid := gen_random_uuid();
  campaign_a uuid := gen_random_uuid();
  week_campaign uuid := gen_random_uuid();
  grant_start timestamptz := now()-interval '10 minutes';
  single_run timestamptz := now()-interval '2 minutes';
  result text;
  quantity int;
  measured record;
begin
  if has_table_privilege('authenticated','public.frizeo3_email_contacts','SELECT')
    or has_table_privilege('anon','public.frizeo3_email_deliveries','SELECT')
    or has_function_privilege('authenticated','public.frizeo3_premium_consume(uuid,text,text,integer,timestamptz)','EXECUTE') then
    raise exception 'Premium operations leaked to a browser role';
  end if;
  insert into public.tenants(id,name,slug) values
    (tenant_a,'QA Premium A','qa-premium-'||tenant_a),
    (tenant_b,'QA Premium B','qa-premium-'||tenant_b);
  insert into public.frizeo3_demo_grants(tenant_id,capability,starts_at,expires_at,quota) values
    (tenant_a,'assistant_ai',grant_start,now()+interval '1 hour',1);
  set local role service_role;
  result := public.frizeo3_premium_consume(tenant_a,'assistant_ai','request1',2,grant_start);
  if result <> 'allowed' then raise exception 'Valid demo denied'; end if;
  result := public.frizeo3_premium_consume(tenant_a,'assistant_ai','request1',2,grant_start);
  if result <> 'duplicate' then raise exception 'Demo replay consumed a second unit'; end if;
  result := public.frizeo3_premium_consume(tenant_a,'assistant_ai','request2',2,grant_start);
  if result <> 'demo_exhausted' then raise exception 'Demo quota was bypassed'; end if;
  result := public.frizeo3_premium_consume(tenant_b,'assistant_ai','request1',2,grant_start);
  if result <> 'demo_inactive' then raise exception 'Demo traveled across tenants'; end if;
  update public.frizeo3_demo_grants set revoked_at=now() where tenant_id=tenant_a;
  result := public.frizeo3_premium_consume(tenant_a,'assistant_ai','request1',2,grant_start);
  if result <> 'demo_inactive' then raise exception 'Revoked demo still active'; end if;
  result := public.frizeo3_premium_consume(tenant_b,'assistant_ai','paid1',1,null);
  if result <> 'allowed' then raise exception 'Tenant-scoped fair use denied first call'; end if;
  result := public.frizeo3_premium_consume(tenant_b,'assistant_ai','paid2',1,null);
  if result <> 'daily_limit' then raise exception 'Tenant-scoped fair use did not apply'; end if;

  insert into public.frizeo3_email_contacts(id,tenant_id,address,segment,evidence,unsubscribed_at) values
    (contact_a,tenant_a,'same@example.invalid','vip','QA consent',null),
    (contact_b,tenant_b,'same@example.invalid','vip','QA consent',null),
    (unsubscribed_contact,tenant_a,'optout@example.invalid','vip','QA consent',now());
  insert into public.frizeo3_email_campaigns(id,tenant_id,subject,message,segment,next_run_at,state,cadence) values
    (campaign_a,tenant_a,'QA one-off','QA','vip',single_run,'scheduled','once'),
    (week_campaign,tenant_a,'QA weekly','QA','vip',single_run,'scheduled','weekly');
  quantity := public.frizeo3_queue_salon_email(tenant_b,campaign_a,50);
  if quantity <> 0 then raise exception 'Cross-tenant campaign queued'; end if;
  quantity := public.frizeo3_queue_salon_email(tenant_a,campaign_a,50);
  if quantity <> 1 then raise exception 'Cross-tenant or unsubscribed audience included'; end if;
  quantity := public.frizeo3_queue_salon_email(tenant_a,campaign_a,50);
  if quantity <> 0 then raise exception 'One-off campaign queued twice'; end if;
  quantity := public.frizeo3_queue_salon_email(tenant_a,week_campaign,50);
  if quantity <> 1 then raise exception 'Weekly campaign not queued'; end if;
  if not exists(select from public.frizeo3_email_campaigns where id=week_campaign and next_run_at>=now()+interval '5 days') then
    raise exception 'Weekly recurrence did not advance';
  end if;
  select count(*) into quantity from public.frizeo3_claim_salon_emails(tenant_b,15);
  if quantity <> 0 then raise exception 'Cross-tenant deliveries claimed'; end if;
  select count(*) into quantity from public.frizeo3_claim_salon_emails(tenant_a,15);
  if quantity <> 2 then raise exception 'Pending deliveries not claimed'; end if;
  select count(*) into quantity from public.frizeo3_claim_salon_emails(tenant_a,15);
  if quantity <> 0 then raise exception 'Delivery claim was not exclusive'; end if;

  insert into public.usage_ledger(tenant_id,feature,provider,phase4_key,phase4_cost_minor,cost_source,currency,credits_used,provider_outcome)
    values(tenant_a,'marketing_ai','qa','marketing_ai:one',0.15,'QA fixture','RON',1,'success'),
      (tenant_a,'marketing_ai','qa','marketing_ai:two',null,null,'UNK',0,'uncertain');
  select * into strict measured from public.frizeo3_premium_cost_summary(now()-interval '1 minute',now()+interval '1 minute')
    where tenant_id=tenant_a and currency='RON';
  if measured.known_cost_minor<>0.15 or measured.credits<>1 then raise exception 'Usage precision or credit attribution lost'; end if;
  select * into strict measured from public.frizeo3_premium_cost_summary(now()-interval '1 minute',now()+interval '1 minute')
    where tenant_id=tenant_a and currency='UNK';
  if measured.unknown_cost_count<>1 then raise exception 'Unpriced usage disappeared'; end if;
end $$;

rollback;
