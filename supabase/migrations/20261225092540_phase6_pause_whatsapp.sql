create function private.phase6_pause_whatsapp() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.wallet='whatsapp' then
    if tg_table_name='frizeo3_credit_topups' then raise exception 'whatsapp_sales_paused'; end if;
    if new.source in ('monthly','promo') then return null; end if;
  end if;
  return new;
end $$;
revoke all on function private.phase6_pause_whatsapp() from public,anon,authenticated;
create trigger phase6_pause_wa_orders before insert on public.frizeo3_credit_topups for each row execute function private.phase6_pause_whatsapp();
create trigger phase6_pause_wa_grants before insert on public.frizeo3_credit_lots for each row execute function private.phase6_pause_whatsapp();
update public.phase6_policy set credits=jsonb_set(credits,'{whatsapp}','0') where id;
alter table public.phase6_policy add constraint phase6_no_whatsapp check(coalesce((credits->>'whatsapp')::int,0)=0);
