-- TikTok refresh lease for one connection.
-- The lease covers the external refresh call. It is not an advisory lock.
-- A reconnect clears the lease. This file does not write tenant data.
-- Direct Post and video.publish stay rejected.


alter table private.marketing_connection_secrets
  add column if not exists refresh_lease_id uuid,
  add column if not exists refresh_lease_until timestamptz,
  add column if not exists refresh_ambiguous_at timestamptz;

create or replace function public.tiktok_claim_refresh_lease(
  p_tenant_id uuid,
  p_lease_id uuid,
  p_ttl_seconds integer
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_status text;
  v_expires timestamptz;
  v_ciphertext text;
  v_nonce text;
  v_lease uuid;
  v_until timestamptz;
  v_ambiguous timestamptz;
begin
  if p_tenant_id is null or p_lease_id is null or p_ttl_seconds < 15 or p_ttl_seconds > 30 then
    return jsonb_build_object('outcome', 'missing');
  end if;

  select id, status, token_expires_at
    into v_id, v_status, v_expires
    from public.marketing_connections
   where tenant_id = p_tenant_id
     and provider = 'tiktok'
   order by updated_at desc, created_at desc
   limit 1
   for update;

  if v_id is null then
    return jsonb_build_object('outcome', 'missing');
  end if;
  if v_status = 'needs_reconnect' then
    return jsonb_build_object('outcome', 'needs_reconnect');
  end if;
  if v_status is distinct from 'connected' then
    return jsonb_build_object('outcome', 'missing');
  end if;

  select encode(ciphertext, 'base64'),
         encode(nonce, 'base64'),
         refresh_lease_id,
         refresh_lease_until,
         refresh_ambiguous_at
    into v_ciphertext, v_nonce, v_lease, v_until, v_ambiguous
    from private.marketing_connection_secrets
   where connection_id = v_id
     and tenant_id = p_tenant_id
   for update;

  if v_ciphertext is null or v_nonce is null then
    return jsonb_build_object('outcome', 'needs_reconnect');
  end if;
  if v_ambiguous is not null then
    return jsonb_build_object('outcome', 'ambiguous');
  end if;
  if v_lease is not null and v_until > pg_catalog.now() and v_lease is distinct from p_lease_id then
    return jsonb_build_object('outcome', 'busy');
  end if;
  if v_expires > pg_catalog.now() + interval '60 seconds'
     and (v_lease is null or v_until <= pg_catalog.now()) then
    return jsonb_build_object('outcome', 'fresh', 'ciphertext', v_ciphertext, 'nonce', v_nonce);
  end if;

  update private.marketing_connection_secrets
     set refresh_lease_id = p_lease_id,
         refresh_lease_until = pg_catalog.now() + make_interval(secs => p_ttl_seconds)
   where connection_id = v_id
     and tenant_id = p_tenant_id;

  return jsonb_build_object('outcome', 'leased', 'ciphertext', v_ciphertext, 'nonce', v_nonce);
end;
$$;

create or replace function public.tiktok_commit_refresh(
  p_tenant_id uuid,
  p_lease_id uuid,
  p_expected_ciphertext text,
  p_ciphertext text,
  p_nonce text,
  p_token_expires_at timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_lease uuid;
  v_until timestamptz;
  v_current text;
begin
  if p_tenant_id is null or p_lease_id is null or p_expected_ciphertext is null
     or p_ciphertext is null or p_nonce is null
     or p_token_expires_at is null or p_token_expires_at <= pg_catalog.now() then
    return jsonb_build_object('outcome', 'stale');
  end if;

  select id
    into v_id
    from public.marketing_connections
   where tenant_id = p_tenant_id
     and provider = 'tiktok'
   order by updated_at desc, created_at desc
   limit 1
   for update;

  if v_id is null then
    return jsonb_build_object('outcome', 'stale');
  end if;

  select refresh_lease_id, refresh_lease_until, encode(ciphertext, 'base64')
    into v_lease, v_until, v_current
    from private.marketing_connection_secrets
   where connection_id = v_id
     and tenant_id = p_tenant_id
   for update;

  if v_lease is distinct from p_lease_id or v_until is null or v_until <= pg_catalog.now() then
    return jsonb_build_object('outcome', 'stale');
  end if;
  if v_current is distinct from p_expected_ciphertext then
    return jsonb_build_object('outcome', 'conflict');
  end if;

  update private.marketing_connection_secrets
     set ciphertext = decode(p_ciphertext, 'base64'),
         nonce = decode(p_nonce, 'base64'),
         refresh_lease_id = null,
         refresh_lease_until = null,
         refresh_ambiguous_at = null,
         updated_at = pg_catalog.now()
   where connection_id = v_id
     and tenant_id = p_tenant_id;

  update public.marketing_connections
     set token_expires_at = p_token_expires_at,
         last_refresh_at = pg_catalog.now(),
         updated_at = pg_catalog.now()
   where id = v_id
     and tenant_id = p_tenant_id
     and provider = 'tiktok';

  return jsonb_build_object('outcome', 'saved');
end;
$$;

create or replace function public.tiktok_abort_refresh(
  p_tenant_id uuid,
  p_lease_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_lease uuid;
begin
  if p_reason is distinct from 'ambiguous'
     and p_reason is distinct from 'needs_reconnect'
     and p_reason is distinct from 'invalid' then
    return jsonb_build_object('outcome', 'stale');
  end if;

  select id
    into v_id
    from public.marketing_connections
   where tenant_id = p_tenant_id
     and provider = 'tiktok'
   order by updated_at desc, created_at desc
   limit 1
   for update;

  if v_id is null then
    return jsonb_build_object('outcome', 'stale');
  end if;

  select refresh_lease_id
    into v_lease
    from private.marketing_connection_secrets
   where connection_id = v_id
     and tenant_id = p_tenant_id
   for update;

  if v_lease is distinct from p_lease_id then
    return jsonb_build_object('outcome', 'stale');
  end if;

  if p_reason = 'needs_reconnect' then
    update public.marketing_connections
       set status = 'needs_reconnect',
           updated_at = pg_catalog.now()
     where id = v_id
       and tenant_id = p_tenant_id
       and provider = 'tiktok';
  end if;

  update private.marketing_connection_secrets
     set refresh_lease_id = null,
         refresh_lease_until = null,
         refresh_ambiguous_at = case
           when p_reason = 'ambiguous' then pg_catalog.now()
           else refresh_ambiguous_at
         end
   where connection_id = v_id
     and tenant_id = p_tenant_id;

  return jsonb_build_object('outcome', 'cleared');
end;
$$;

create or replace function public.tiktok_upsert_connection(
  p_tenant_id uuid,
  p_provider_account_id text,
  p_display_name text,
  p_status text,
  p_scopes text[],
  p_upload_consent boolean,
  p_direct_post_consent boolean,
  p_connected_by uuid,
  p_token_expires_at timestamptz,
  p_last_error text,
  p_ciphertext text,
  p_nonce text,
  p_key_version smallint
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_status is distinct from 'connected' then
    raise exception 'invalid_connection_status';
  end if;
  if p_provider_account_id is null or p_provider_account_id !~ '^[A-Za-z0-9._-]{2,128}$' then
    raise exception 'provider_account_required';
  end if;
  if p_display_name is null or length(btrim(p_display_name)) = 0 or length(p_display_name) > 120 then
    raise exception 'invalid_display_name';
  end if;
  if p_ciphertext is null or p_nonce is null then
    raise exception 'secret_required';
  end if;
  if p_scopes is null or not ('user.info.basic' = any (p_scopes)) then
    raise exception 'scope_required';
  end if;
  if exists (
    select 1
      from unnest(p_scopes) as scope
     where scope not in ('user.info.basic', 'video.upload', 'video.publish')
  ) then
    raise exception 'scope_rejected';
  end if;
  if 'video.upload' = any (p_scopes) and p_upload_consent is distinct from true then
    raise exception 'upload_consent_required';
  end if;
  if 'video.publish' = any (p_scopes) or p_direct_post_consent is true then
    raise exception 'direct_post_inactive';
  end if;
  if p_token_expires_at is null or p_token_expires_at <= pg_catalog.now() then
    raise exception 'token_expiry_required';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_tenant_id::text || ':tiktok', 42)
  );

  select id
    into v_id
    from public.marketing_connections
   where tenant_id = p_tenant_id
     and provider = 'tiktok'
   order by updated_at desc, created_at desc
   limit 1
   for update;

  if v_id is null then
    insert into public.marketing_connections (
      tenant_id,
      provider,
      provider_account_id,
      display_name,
      status,
      scopes,
      connected_by,
      connected_at,
      token_expires_at,
      last_validated_at,
      last_error
    ) values (
      p_tenant_id,
      'tiktok',
      p_provider_account_id,
      btrim(p_display_name),
      'connected',
      p_scopes,
      p_connected_by,
      pg_catalog.now(),
      p_token_expires_at,
      pg_catalog.now(),
      null
    )
    returning id into v_id;
  else
    update public.marketing_connections
       set provider_account_id = p_provider_account_id,
           display_name = btrim(p_display_name),
           status = 'connected',
           scopes = p_scopes,
           connected_by = p_connected_by,
           connected_at = coalesce(connected_at, pg_catalog.now()),
           token_expires_at = p_token_expires_at,
           last_validated_at = pg_catalog.now(),
           last_error = null,
           updated_at = pg_catalog.now()
     where id = v_id
       and tenant_id = p_tenant_id
       and provider = 'tiktok';
  end if;

  insert into private.marketing_connection_secrets (
    connection_id,
    tenant_id,
    ciphertext,
    nonce,
    key_version,
    updated_at
  ) values (
    v_id,
    p_tenant_id,
    decode(p_ciphertext, 'base64'),
    decode(p_nonce, 'base64'),
    coalesce(p_key_version, 1),
    pg_catalog.now()
  )
  on conflict (connection_id) do update
    set ciphertext = excluded.ciphertext,
        nonce = excluded.nonce,
        key_version = excluded.key_version,
        tenant_id = excluded.tenant_id,
        refresh_lease_id = null,
        refresh_lease_until = null,
        refresh_ambiguous_at = null,
        updated_at = pg_catalog.now();

  return jsonb_build_object('id', v_id, 'status', 'connected');
end;
$$;

create or replace function public.tiktok_draft_reconcile(
  p_tenant_id uuid,
  p_job_id uuid,
  p_publish_id text,
  p_status text,
  p_safe_error text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r public.integration_publish_jobs%rowtype;
  v_error text;
begin
  if p_status = 'published' then
    return jsonb_build_object('outcome', 'rejected');
  end if;
  if p_publish_id is null or p_publish_id !~ '^[vp]_[A-Za-z0-9][A-Za-z0-9._~-]{7,160}$' then
    return jsonb_build_object('outcome', 'rejected');
  end if;
  if p_status not in ('failed', 'pending', 'published') then
    return jsonb_build_object('outcome', 'rejected');
  end if;

  v_error := case
    when p_status = 'failed' and p_safe_error ~ '^[a-z0-9_]{1,64}$' then p_safe_error
    else null
  end;
  if p_status = 'failed' and v_error is null then
    return jsonb_build_object('outcome', 'rejected');
  end if;

  select *
    into r
    from public.integration_publish_jobs
   where id = p_job_id
     and tenant_id = p_tenant_id
     and provider = 'tiktok'
     and execution_mode = 'live'
   for update;

  if not found or r.status not in ('initiating', 'pending', 'publishing', 'unknown', 'failed', 'published') then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  if r.provider_post_id is not null and r.provider_post_id is distinct from p_publish_id then
    return jsonb_build_object('outcome', 'rejected');
  end if;
  if r.status = 'failed' and p_status is distinct from 'failed' then
    return jsonb_build_object('outcome', 'rejected');
  end if;
  if r.status = 'published' and p_status is distinct from 'published' then
    return jsonb_build_object('outcome', 'rejected');
  end if;
  if r.status = p_status
     and r.provider_post_id is not distinct from p_publish_id
     and r.safe_error is not distinct from v_error then
    return jsonb_build_object('outcome', 'unchanged', 'publish_id', p_publish_id);
  end if;

  update public.integration_publish_jobs
     set status = p_status,
         provider_post_id = p_publish_id,
         safe_error = v_error,
         updated_at = pg_catalog.now()
   where id = r.id
     and tenant_id = p_tenant_id;

  return jsonb_build_object('outcome', 'saved', 'publish_id', p_publish_id, 'status', p_status);
end;
$$;

revoke all on function public.tiktok_upsert_connection(uuid, text, text, text, text[], boolean, boolean, uuid, timestamptz, text, text, text, smallint) from public, anon, authenticated;
revoke all on function public.tiktok_draft_reconcile(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.tiktok_claim_refresh_lease(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.tiktok_commit_refresh(uuid, uuid, text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.tiktok_abort_refresh(uuid, uuid, text) from public, anon, authenticated;

grant execute on function public.tiktok_upsert_connection(uuid, text, text, text, text[], boolean, boolean, uuid, timestamptz, text, text, text, smallint) to service_role;
grant execute on function public.tiktok_draft_reconcile(uuid, uuid, text, text, text) to service_role;
grant execute on function public.tiktok_claim_refresh_lease(uuid, uuid, integer) to service_role;
grant execute on function public.tiktok_commit_refresh(uuid, uuid, text, text, text, timestamptz) to service_role;
grant execute on function public.tiktok_abort_refresh(uuid, uuid, text) to service_role;
