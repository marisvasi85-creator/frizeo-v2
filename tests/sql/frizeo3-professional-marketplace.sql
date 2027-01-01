-- Run only against the isolated staging project. All fixtures are rolled back.
begin;

do $$
declare
  person uuid := gen_random_uuid();
  successor uuid := gen_random_uuid();
  salon_a uuid := gen_random_uuid();
  salon_b uuid := gen_random_uuid();
  barber_a uuid := gen_random_uuid();
  barber_b uuid;
  professional uuid;
  destination uuid;
  old_visit uuid := gen_random_uuid();
  future_visit uuid := gen_random_uuid();
  review uuid;
  report uuid;
  result jsonb;
  invitation text := gen_random_uuid()::text;
  second_invitation text := gen_random_uuid()::text;
  digest text := replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  suffix text := left(person::text,8);
  actor_email text := 'marketplace-'||suffix||'@example.invalid';
  fail_reason text;
begin
  if has_table_privilege('authenticated','public.frizeo3_professionals','SELECT')
    or has_table_privilege('anon','public.frizeo3_author_review_tokens','SELECT')
    or has_function_privilege('authenticated','public.frizeo3_move_professional(uuid,text,text,text,text)','EXECUTE')
    or has_function_privilege('anon','public.frizeo3_save_review(text,uuid,text,text,text,integer,integer)','EXECUTE') then
    raise exception 'Unexpected access to private marketplace data';
  end if;

  insert into auth.users(id,email,email_confirmed_at) values
    (person,actor_email,now()),(successor,'successor-'||suffix||'@example.invalid',now());
  insert into public.tenants(id,name,slug,directory_listed,location_city) values
    (salon_a,'Marketplace A '||suffix,'marketplace-a-'||suffix,true,'Localitate QA'),
    (salon_b,'Marketplace B '||suffix,'marketplace-b-'||suffix,true,'Localitate QA');
  insert into public.subscriptions(tenant_id,plan_id,status,entitlement_catalog)
    select sal.id,plan.id,'active','frizeo_3_v1' from public.plans plan cross join
      (values(salon_a),(salon_b)) sal(id) where plan.slug='free';
  insert into public.tenant_users(tenant_id,user_id,role) values
    (salon_a,person,'barber'),(salon_b,successor,'owner');
  insert into public.barbers(id,tenant_id,user_id,display_name,slug,avatar_url,bio,active)
    values(barber_a,salon_a,person,'Frizer '||suffix,'frizer-'||suffix,'https://example.invalid/avatar.png','Biografie QA',true);
  select professional_id into strict professional from public.barbers where id=barber_a;
  update public.frizeo3_professionals set specialties=array['Fade'],
    portfolio=array['https://example.invalid/portofoliu.png'] where id=professional;
  insert into public.barber_invitations(tenant_id,email,full_name,token) values
    (salon_b,actor_email,'Frizer '||suffix,invitation);
  insert into public.bookings(id,tenant_id,barber_id,date,start_time,end_time,status,client_name,client_email,client_phone) values
    (old_visit,salon_a,barber_a,(now() at time zone 'Europe/Bucharest')::date-2,'10:00','10:30','completed','Client QA','reviewer@example.invalid','0740000000'),
    (future_visit,salon_a,barber_a,(now() at time zone 'Europe/Bucharest')::date+2,'10:00','10:30','confirmed','Client QA','future@example.invalid','0740000001');

  set local role service_role;
  result := public.frizeo3_save_review(null,old_visit,'email:reviewer@example.invalid',null,'Recenzie QA',3,5);
  if not (result->>'salonCreated')::boolean then raise exception 'Separate booking reviews were not created'; end if;
  begin
    perform public.frizeo3_move_professional(person,'wrong@example.invalid',invitation,null,null);
    raise exception 'Invalid invitation accepted';
  exception when others then
    get stacked diagnostics fail_reason=message_text;
    if fail_reason <> 'invalid_professional_invitation' then raise; end if;
  end;
  begin
    perform public.frizeo3_move_professional(person,actor_email,invitation,null,null);
    raise exception 'Transfer with future bookings accepted';
  exception when others then
    get stacked diagnostics fail_reason=message_text;
    if fail_reason <> 'future_bookings_must_be_resolved' then raise; end if;
  end;
  update public.bookings set status='cancelled' where id=future_visit;
  barber_b := public.frizeo3_move_professional(person,actor_email,invitation,null,null);
  if exists(select from public.tenant_users where tenant_id=salon_a and user_id=person)
    or not exists(select from public.barbers where id=barber_a and user_id is null and not active and professional_ended_at is not null)
    or not exists(select from public.barbers where id=barber_b and tenant_id=salon_b and professional_id=professional
      and not online_booking_enabled and bio='Biografie QA' and avatar_url='https://example.invalid/avatar.png')
    or not exists(select from public.bookings where id=old_visit and barber_id=barber_a and tenant_id=salon_a) then
    raise exception 'Transfer lost isolation, identity, or booking history';
  end if;
  result := public.frizeo3_review_summary(salon_b,barber_b,0,10);
  if (result->>'count')::int <> 1 or (result->>'average')::numeric <> 5 or
    (public.frizeo3_review_summary(salon_b,null,0,10)->>'count')::int <> 0 or
    (public.frizeo3_review_summary(salon_a,null,0,10)->>'average')::numeric <> 3 then
    raise exception 'A review appeared in the wrong aggregate';
  end if;
  insert into public.frizeo3_author_review_tokens(digest,tenant_id,barber_id,email)
    values(digest,salon_b,barber_b,'reviewer@example.invalid');
  result := public.frizeo3_save_review(digest,null,null,'Client QA','Recenzie actualizată',4,4);
  if (result->>'mode') <> 'update' or
    (public.frizeo3_review_summary(salon_b,null,0,10)#>>'{reviews,0,verification}') <> 'author' or
    (public.frizeo3_review_summary(salon_b,barber_b,0,10)#>>'{reviews,0,verification}') <> 'booking' or
    (public.frizeo3_review_summary(salon_b,barber_b,0,10)->>'count')::int <> 1 then
      raise exception 'Verified author and booking review identity diverged';
  end if;
  begin
    perform public.frizeo3_save_review(digest,null,null,'Client QA',null,5,null);
    raise exception 'Email proof reused';
  exception when others then
    get stacked diagnostics fail_reason=message_text;
    if fail_reason <> 'invalid_review_proof' then raise; end if;
  end;
  select id into strict review from public.barber_reviews where professional_id=professional and active;
  if public.frizeo3_act_on_own_review(successor,review,'reply','Răspuns neautorizat') or
    not public.frizeo3_act_on_own_review(person,review,'reply','Mulțumesc') or
    not public.frizeo3_act_on_own_review(person,review,'report','Raportare QA') then
      raise exception 'Review action ownership failed';
  end if;
  select id into strict report from public.barber_review_reports where review_id=review;
  if not public.frizeo3_moderate_barber_report(successor,report,'hidden') then
    raise exception 'Moderation did not hide the report';
  end if;
  if (public.frizeo3_review_summary(salon_b,barber_b,0,10)->>'count')::int <> 0 then
      raise exception 'Hidden reviews still contribute to public score';
  end if;
  perform public.frizeo3_moderate_barber_report(successor,report,'reactivated');
  result := public.frizeo3_marketplace('Frizer '||suffix,'Localitate QA','',4,1);
  if (result->>'total')::int <> 1 or (result#>>'{salons,0,id}')::uuid <> salon_b then
    raise exception 'Marketplace name, city or rating filter returned unexpected results';
  end if;

  barber_b := public.frizeo3_move_professional(person,null,null,'Propriul salon '||suffix,'marketplace-own-'||suffix);
  select tenant_id into strict destination from public.barbers where id=barber_b;
  if not exists(select from public.tenant_users where tenant_id=destination and user_id=person and role='owner') then
    raise exception 'Employee did not become owner';
  end if;
  insert into public.barber_invitations(tenant_id,email,full_name,token) values
    (salon_b,actor_email,'Frizer '||suffix,second_invitation);
  begin
    perform public.frizeo3_move_professional(person,actor_email,second_invitation,null,null);
    raise exception 'Owner moved without ownership handover';
  exception when others then
    get stacked diagnostics fail_reason=message_text;
    if fail_reason <> 'existing_owner_must_transfer_ownership' then raise; end if;
  end;
  insert into public.tenant_users(tenant_id,user_id,role) values (destination,successor,'manager');
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',person::text,true);
  perform public.transfer_tenant_ownership(destination,successor,'barber');
  if exists(select from public.barbers where id=barber_a) then
    raise exception 'Current professional has RLS access to old salon';
  end if;
  begin
    insert into public.barbers(tenant_id,user_id,display_name,active)
      values(salon_a,person,'Tentativă cross-tenant',false);
    raise exception 'Browser inserted a profile in an unauthorized salon';
  exception when insufficient_privilege then
    null;
  end;
  set local role service_role;
  barber_b := public.frizeo3_move_professional(person,actor_email,second_invitation,null,null);
  if not exists(select from public.tenant_users where tenant_id=salon_b and user_id=person and role='barber')
    or not exists(select from public.tenant_users where tenant_id=destination and user_id=successor and role='owner') then
    raise exception 'Ownership handover or employee transfer failed';
  end if;
end $$;

rollback;
