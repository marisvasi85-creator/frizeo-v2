-- Staging TikTok draft access for the authenticated tenant.
-- Removes the Demo Barber UUID gate. Does not write rows.
-- Each function keeps an empty search_path and execute for service_role only.

create or replace function public.tiktok_media_grant_insert(
  p_tenant_id uuid,
  p_token_hash text,
  p_object_path text,
  p_expires_at timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_token';
  end if;
  if p_object_path is null or p_object_path !~ (
    '^' || p_tenant_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$'
  ) then
    raise exception 'invalid_media';
  end if;
  if p_expires_at is null
     or p_expires_at <= pg_catalog.now()
     or p_expires_at > pg_catalog.now() + interval '20 minutes' then
    raise exception 'invalid_expiry';
  end if;

  insert into private.tiktok_media_grants (tenant_id, token_hash, object_path, expires_at)
  values (p_tenant_id, p_token_hash, p_object_path, p_expires_at);

  return jsonb_build_object('outcome', 'created');
end;
$$;

create or replace function public.tiktok_read_connection_secret(
  p_tenant_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_connection public.marketing_connections%rowtype;
  v_ciphertext text;
  v_nonce text;
begin

  select *
    into v_connection
    from public.marketing_connections
   where tenant_id = p_tenant_id
     and provider = 'tiktok'
     and status = 'connected'
   order by updated_at desc, created_at desc
   limit 1;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  select encode(ciphertext, 'base64'), encode(nonce, 'base64')
    into v_ciphertext, v_nonce
    from private.marketing_connection_secrets
   where connection_id = v_connection.id
     and tenant_id = p_tenant_id;

  return jsonb_build_object(
    'found', true,
    'connected_by', v_connection.connected_by,
    'scopes', to_jsonb(v_connection.scopes),
    'ciphertext', v_ciphertext,
    'nonce', v_nonce
  );
end;
$$;

create or replace function public.tiktok_draft_claim(
  p_tenant_id uuid,
  p_created_by uuid,
  p_idempotency_key text,
  p_caption text,
  p_media_object_path text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_connection_id uuid;
  v_open_id text;
  v_display_name text;
  v_scopes text[];
  v_connected_by uuid;
  v_destination uuid;
  v_job uuid;
  v_status text;
  v_publish text;
  v_campaign uuid;
  v_asset uuid;
  v_unknown integer;
begin
  if p_created_by is null or p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9_-]{16,80}$' then
    return jsonb_build_object('outcome', 'invalid', 'external_call', false);
  end if;
  if p_caption is null or length(btrim(p_caption)) = 0 or length(p_caption) > 4000 then
    return jsonb_build_object('outcome', 'invalid', 'external_call', false);
  end if;
  if p_media_object_path is null or p_media_object_path !~ (
    '^' || p_tenant_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$'
  ) then
    return jsonb_build_object('outcome', 'invalid', 'external_call', false);
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_tenant_id::text || ':tiktok-draft', 42)
  );

  select id, provider_account_id, display_name, scopes, connected_by
    into v_connection_id, v_open_id, v_display_name, v_scopes, v_connected_by
    from public.marketing_connections
   where tenant_id = p_tenant_id
     and provider = 'tiktok'
     and status = 'connected'
   order by updated_at desc, created_at desc
   limit 1;

  if v_connection_id is null then
    return jsonb_build_object('outcome', 'connection_missing', 'external_call', false);
  end if;
  if v_connected_by is distinct from p_created_by then
    return jsonb_build_object('outcome', 'forbidden_tenant', 'external_call', false);
  end if;
  if 'video.publish' = any (v_scopes) then
    return jsonb_build_object('outcome', 'direct_post_inactive', 'external_call', false);
  end if;
  if not ('user.info.basic' = any (v_scopes)) or not ('video.upload' = any (v_scopes)) then
    return jsonb_build_object('outcome', 'upload_scope_required', 'external_call', false);
  end if;

  select j.id, j.status, j.provider_post_id
    into v_job, v_status, v_publish
    from public.integration_publish_jobs j
   where j.tenant_id = p_tenant_id
     and j.provider = 'tiktok'
     and j.idempotency_key = p_idempotency_key
   order by j.created_at
   limit 1;

  if v_job is not null then
    if exists (
      select 1
        from public.integration_publish_jobs j
        join public.integration_assets a
          on a.id = j.asset_id
         and a.tenant_id = j.tenant_id
       where j.id = v_job
         and (
           a.body is distinct from btrim(p_caption)
           or a.media_object_path is distinct from p_media_object_path
         )
    ) then
      return jsonb_build_object('outcome', 'conflict', 'external_call', false);
    end if;
    return jsonb_build_object(
      'outcome', 'replay',
      'job_id', v_job,
      'status', v_status,
      'publish_id', v_publish,
      'external_call', false
    );
  end if;

  select id
    into v_destination
    from public.marketing_destinations
   where tenant_id = p_tenant_id
     and provider = 'tiktok'
     and destination_type = 'tiktok_account'
     and provider_destination_id = v_open_id
   limit 1;

  if v_destination is null then
    insert into public.marketing_destinations (
      connection_id, tenant_id, provider, destination_type, provider_destination_id,
      display_name, metadata, status
    ) values (
      v_connection_id, p_tenant_id, 'tiktok', 'tiktok_account', v_open_id,
      coalesce(nullif(btrim(v_display_name), ''), 'Cont TikTok'),
      jsonb_build_object('post_mode', 'MEDIA_UPLOAD', 'media_type', 'PHOTO'),
      'active'
    )
    returning id into v_destination;
  end if;

  if exists (
    select 1
      from public.integration_publish_jobs
     where tenant_id = p_tenant_id
       and destination_id = v_destination
       and provider = 'tiktok'
       and execution_mode = 'live'
       and status in ('initiating', 'pending', 'publishing')
  ) then
    return jsonb_build_object('outcome', 'busy', 'external_call', false);
  end if;

  if exists (
    select 1
      from public.integration_publish_jobs
     where tenant_id = p_tenant_id
       and destination_id = v_destination
       and provider = 'tiktok'
       and execution_mode = 'live'
       and status = 'unknown'
       and provider_post_id is not null
  ) then
    return jsonb_build_object('outcome', 'busy', 'external_call', false);
  end if;

  select count(*)
    into v_unknown
    from public.integration_publish_jobs
   where tenant_id = p_tenant_id
     and destination_id = v_destination
     and provider = 'tiktok'
     and execution_mode = 'live'
     and status = 'unknown'
     and provider_post_id is null;

  if v_unknown >= 2 then
    return jsonb_build_object('outcome', 'busy', 'external_call', false);
  end if;

  insert into public.integration_campaigns (
    tenant_id, type, title, status, created_by
  ) values (
    p_tenant_id, 'normal', left(btrim(p_caption), 120), 'draft', p_created_by
  )
  returning id into v_campaign;

  insert into public.integration_assets (
    campaign_id, tenant_id, kind, format, channel, body, media_object_path, tracking, utm
  ) values (
    v_campaign, p_tenant_id, 'image', 'jpeg', 'tiktok', btrim(p_caption), p_media_object_path,
    jsonb_build_object('post_mode', 'MEDIA_UPLOAD', 'media_type', 'PHOTO'), '{}'::jsonb
  )
  returning id into v_asset;

  insert into public.integration_publish_jobs (
    campaign_id, asset_id, tenant_id, provider, destination_id, status,
    idempotency_key, execution_mode, attempts, safe_error
  ) values (
    v_campaign, v_asset, p_tenant_id, 'tiktok', v_destination, 'initiating',
    p_idempotency_key, 'live', 1, null
  )
  returning id into v_job;

  return jsonb_build_object(
    'outcome', 'claimed',
    'job_id', v_job,
    'status', 'initiating',
    'external_call', false
  );
end;
$$;

create or replace function public.tiktok_draft_settle(
  p_tenant_id uuid,
  p_job_id uuid,
  p_kind text,
  p_publish_id text,
  p_safe_error text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r public.integration_publish_jobs%rowtype;
  v_publish text;
begin

  select *
    into r
    from public.integration_publish_jobs
   where id = p_job_id
     and tenant_id = p_tenant_id
     and provider = 'tiktok'
   for update;

  if not found or r.status is distinct from 'initiating' or r.execution_mode is distinct from 'live' then
    return jsonb_build_object('outcome', 'rejected');
  end if;

  v_publish := case
    when r.provider_post_id is not null then r.provider_post_id
    when p_publish_id ~ '^[vp]_[A-Za-z0-9][A-Za-z0-9._~-]{7,160}$' then p_publish_id
    else null
  end;

  if p_kind = 'success' then
    if v_publish is null then
      return jsonb_build_object('outcome', 'rejected');
    end if;
    begin
      update public.integration_publish_jobs
         set status = 'pending',
             provider_post_id = v_publish,
             safe_error = null,
             updated_at = pg_catalog.now()
       where id = r.id
         and tenant_id = p_tenant_id
         and status = 'initiating';
    exception
      when unique_violation then
        update public.integration_publish_jobs
           set provider_post_id = v_publish,
               updated_at = pg_catalog.now()
         where id = r.id
           and tenant_id = p_tenant_id
           and status = 'initiating';
        return jsonb_build_object('outcome', 'publish_saved', 'publish_id', v_publish);
    end;
    return jsonb_build_object('outcome', 'pending', 'publish_id', v_publish);
  end if;

  if p_kind = 'ambiguous' then
    update public.integration_publish_jobs
       set status = 'unknown',
           provider_post_id = v_publish,
           safe_error = 'needs_reconcile',
           updated_at = pg_catalog.now()
     where id = r.id
       and tenant_id = p_tenant_id
       and status = 'initiating';
    return jsonb_build_object('outcome', 'needs_reconcile', 'publish_id', v_publish);
  end if;

  if p_kind = 'rejected'
     and p_safe_error ~ '^[a-z0-9_]{1,64}$' then
    update public.integration_publish_jobs
       set status = 'failed',
           provider_post_id = v_publish,
           safe_error = p_safe_error,
           updated_at = pg_catalog.now()
     where id = r.id
       and tenant_id = p_tenant_id
       and status = 'initiating';
    return jsonb_build_object('outcome', 'failed', 'publish_id', v_publish);
  end if;

  return jsonb_build_object('outcome', 'rejected');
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

revoke all on function public.tiktok_media_grant_insert(uuid, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.tiktok_read_connection_secret(uuid) from public, anon, authenticated;
revoke all on function public.tiktok_draft_claim(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.tiktok_draft_settle(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.tiktok_draft_reconcile(uuid, uuid, text, text, text) from public, anon, authenticated;

grant execute on function public.tiktok_media_grant_insert(uuid, text, text, timestamptz) to service_role;
grant execute on function public.tiktok_read_connection_secret(uuid) to service_role;
grant execute on function public.tiktok_draft_claim(uuid, uuid, text, text, text) to service_role;
grant execute on function public.tiktok_draft_settle(uuid, uuid, text, text, text) to service_role;
grant execute on function public.tiktok_draft_reconcile(uuid, uuid, text, text, text) to service_role;
