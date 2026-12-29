-- Salon review requests. Additive. Does not change existing reviews.
-- Automatic email stays off until a salon saves auto_requests_enabled = true.
-- Existing cancel-token review links keep working; new links use review_token.

alter table public.bookings
  add column if not exists review_token text;

create unique index if not exists bookings_review_token_uidx
  on public.bookings (review_token)
  where review_token is not null;

create table if not exists public.salon_review_settings (
  tenant_id uuid primary key references public.tenants (id) on delete cascade,
  auto_requests_enabled boolean not null default false,
  delay_minutes integer not null default 30,
  public_requests_enabled boolean not null default true,
  notify_owner_on_review boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint salon_review_settings_delay_check
    check (delay_minutes in (30, 60, 120, 1440))
);

create table if not exists public.salon_review_invites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  booking_id uuid not null unique references public.bookings (id) on delete cascade,
  email_status text not null default 'none',
  email_channel text,
  attempt_count integer not null default 0,
  last_error text,
  available_at timestamptz,
  sent_at timestamptz,
  claimed_at timestamptz,
  claim_token uuid,
  link_copied_at timestamptz,
  whatsapp_prepared_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint salon_review_invites_email_status_check
    check (email_status in ('none', 'pending', 'sent', 'failed', 'skipped')),
  constraint salon_review_invites_email_channel_check
    check (email_channel is null or email_channel in ('auto', 'manual', 'public'))
);

create index if not exists salon_review_invites_due_idx
  on public.salon_review_invites (available_at)
  where email_status in ('pending', 'failed');

create index if not exists salon_review_invites_tenant_idx
  on public.salon_review_invites (tenant_id, email_status);

create table if not exists public.salon_review_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  review_id uuid not null references public.salon_reviews (id) on delete cascade,
  actor_id uuid,
  action text not null,
  created_at timestamptz not null default now(),
  constraint salon_review_events_action_check
    check (action in (
      'reply_saved',
      'reply_cleared',
      'reported',
      'hidden',
      'reactivated'
    ))
);

create index if not exists salon_review_events_review_idx
  on public.salon_review_events (review_id, created_at desc);

alter table public.salon_review_settings enable row level security;
alter table public.salon_review_invites enable row level security;
alter table public.salon_review_events enable row level security;

revoke all on table public.salon_review_settings from public, anon, authenticated;
revoke all on table public.salon_review_invites from public, anon, authenticated;
revoke all on table public.salon_review_events from public, anon, authenticated;

grant select, insert, update, delete on table public.salon_review_settings to service_role;
grant select, insert, update, delete on table public.salon_review_invites to service_role;
grant select, insert, update, delete on table public.salon_review_events to service_role;

comment on column public.bookings.review_token is
  'Credential only for the salon review form. Not a cancel or reschedule token.';

comment on table public.salon_review_invites is
  'One row per booking. email_status tracks email delivery. WhatsApp and copy are not delivery receipts.';
