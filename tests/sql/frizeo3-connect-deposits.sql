-- Supabase Staging only. No Stripe requests and no writes survive this transaction.
begin;

do $$
declare
  t uuid := gen_random_uuid();
  owner uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  barber uuid := gen_random_uuid();
  service uuid := gen_random_uuid();
  first_hold uuid := gen_random_uuid();
  late_hold uuid := gen_random_uuid();
  first_request uuid := gen_random_uuid();
  move_token uuid := gen_random_uuid();
  slots date := (now() at time zone 'Europe/Bucharest')::date + 5;
  outcome text;
  quote record;
  p public.frizeo5_booking_payments%rowtype;
  late public.frizeo5_booking_payments%rowtype;
  booking public.bookings%rowtype;
begin
  if has_table_privilege('authenticated','public.frizeo5_booking_payments','SELECT')
    or has_table_privilege('anon','public.frizeo5_connect_accounts','SELECT')
    or has_function_privilege('authenticated','public.frizeo5_apply_paid(uuid,text,text,text,text,integer,timestamptz,boolean,boolean)','EXECUTE') then
    raise exception 'Payment internals must be inaccessible to browsers';
  end if;
  insert into auth.users(id,email,email_confirmed_at) values
    (owner,'deposits-'||owner||'@example.invalid',now()),(other,'deposits-'||other||'@example.invalid',now());
  insert into public.tenants(id,name,slug) values(t,'QA deposits','qa-deposits-'||t);
  insert into public.tenant_users(tenant_id,user_id,role) values(t,owner,'owner');
  insert into public.barbers(id,tenant_id,user_id,display_name,slug,active)
    values(barber,t,owner,'QA Deposits','qa-deposits',true);
  insert into public.barber_services(id,tenant_id,barber_id,name,price,duration,active)
    values(service,t,barber,'QA dep services',80.03,30,true);
  insert into public.frizeo5_connect_accounts(tenant_id,account_id,charges_enabled,payouts_enabled,details_submitted)
    values(t,'acct_QA'||replace(t::text,'-',''),true,true,true);

  set local role service_role;
  begin
    perform public.frizeo5_set_policy(t,other,service,'fixed',1000);
    raise exception 'Unrelated user could set a deposit';
  exception when raise_exception then
    if sqlerrm<>'owner_required' then raise; end if;
  end;
  perform public.frizeo5_set_policy(t,owner,service,'full',null);
  select * into quote from public.frizeo5_payment_quotes(barber) where service_id=service;
  if quote.amount_minor<>8003 then raise exception 'Full payment does not use authoritative price'; end if;
  perform public.frizeo5_set_policy(t,owner,service,'percentage',2500);
  select * into quote from public.frizeo5_payment_quotes(barber) where service_id=service;
  if quote.amount_minor<>2001 then raise exception 'Percentage rounding is incorrect'; end if;
  perform public.frizeo5_set_policy(t,owner,service,'fixed',2000);
  select * into quote from public.frizeo5_payment_quotes(barber) where service_id=service;
  if quote.amount_minor<>2000 then raise exception 'Fixed amount changed'; end if;
  insert into public.bookings(id,tenant_id,barber_id,barber_service_id,date,start_time,end_time,status,created_via,expires_at,reschedule_token)
    values(first_hold,t,barber,service,slots,'10:00','10:30','pending','public',now()+interval '10 minutes',move_token),
      (late_hold,t,barber,service,slots,'11:00','11:30','pending','public',now()+interval '10 minutes',gen_random_uuid());
  begin
    perform public.confirm_public_booking_with_outbox(first_hold,'QA','0740000000',null,null);
    raise exception 'An unlinked paid service was confirmed without payment';
  exception when raise_exception then
    if sqlerrm<>'booking_requires_verified_payment' then raise; end if;
  end;
  begin
    perform public.frizeo5_begin_payment(first_hold,first_request,quote.version,1,'QA','0740000000',null,null);
    raise exception 'Server accepted an altered client amount';
  exception when raise_exception then
    if sqlerrm<>'quote_changed' then raise; end if;
  end;
  p := public.frizeo5_begin_payment(first_hold,first_request,quote.version,2000,'QA','0740000000',null,null);
  if (public.frizeo5_begin_payment(first_hold,first_request,quote.version,2000,'QA','0740000000',null,null)).id<>p.id then
    raise exception 'Retry spawned another payment';
  end if;
  update public.frizeo5_booking_payments set checkout_id='cs_test_qa_first_'||t where id=p.id returning * into p;
  update public.barber_services set price=90 where id=service;
  begin
    perform public.frizeo5_apply_paid(p.id,p.account_id,p.checkout_id,'pi_fake','ch_fake',1999,now(),true,false);
    raise exception 'Incorrect settlement amount was accepted';
  exception when raise_exception then
    if sqlerrm<>'payment_identity_mismatch' then raise; end if;
  end;
  outcome := public.frizeo5_apply_paid(p.id,p.account_id,p.checkout_id,'pi_first_'||t,'ch_first_'||t,2000,now(),true,false);
  if outcome<>'paid' or not exists(select from public.bookings where id=first_hold and status='confirmed') then
    raise exception 'Verified payment did not confirm the same hold';
  end if;
  perform public.frizeo5_apply_paid(p.id,p.account_id,p.checkout_id,'pi_first_'||t,'ch_first_'||t,2000,now(),true,false);
  if (select count(*) from public.booking_notification_outbox where booking_id=first_hold)<>4 then
    raise exception 'Duplicate receipt duplicated booking notifications';
  end if;
  booking := public.frizeo5_reschedule_paid(first_hold,move_token,slots+1,'10:15');
  if booking.id<>first_hold or booking.date<>slots+1 or booking.end_time<>'10:45' or booking.reschedule_token=move_token then
    raise exception 'Reschedule lost the payment link or original duration';
  end if;
  update public.bookings set status='cancelled' where id=first_hold;
  if not exists(select from public.frizeo5_booking_payments where id=p.id and status='refund_required') then
    raise exception 'Cancellation did not preserve the refund request';
  end if;
  perform public.frizeo5_apply_refund(p.id,'refund_pending',750,'re_test_phase5_first_'||t,'pending');
  perform public.frizeo5_apply_refund(p.id,'paid',0,null,null);
  if not exists(select from public.frizeo5_booking_payments where id=p.id and refunded_minor=750 and status='refund_pending') then
    raise exception 'Stale provider response rolled back a refund';
  end if;
  perform public.frizeo5_apply_refund(p.id,'refunded',2000,'re_test_phase5_first_'||t,'succeeded');
  late := public.frizeo5_begin_payment(late_hold,gen_random_uuid(),quote.version,2000,'QA late','0740000000',null,null);
  update public.frizeo5_booking_payments set checkout_id='cs_test_qa_late_'||t,hold_expires_at=now()-interval '1 minute'
    where id=late.id returning * into late;
  outcome := public.frizeo5_apply_paid(late.id,late.account_id,late.checkout_id,'pi_late_'||t,'ch_late_'||t,2000,now(),true,false);
  if outcome<>'refund_required' or not exists(select from public.bookings where id=late_hold and status='cancelled')
     or exists(select from public.booking_notification_outbox where booking_id=late_hold) then
    raise exception 'Late payment reclaimed an expired booking';
  end if;
end $$;

rollback;
