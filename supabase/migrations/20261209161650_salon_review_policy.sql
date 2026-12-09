-- One active salon review per confirmed contact. History stays.
-- Email and phone are separate keys. A phone used next to more than one
-- email, or next to any email when the booking itself has none, is not merged.
-- Automatic asks stay off until a salon turns them on. This file does not
-- send email and does not change Frizeo testimonials.

alter table public.salon_reviews
  add column if not exists active boolean not null default true;

alter table public.salon_reviews
  add column if not exists subject_key text;

alter table public.salon_review_invites
  add column if not exists subject_key text;

update public.salon_reviews as review
set subject_key = 'email:' || lower(trim(booking.client_email))
from public.bookings as booking
where review.booking_id = booking.id
  and review.tenant_id = booking.tenant_id
  and nullif(trim(booking.client_email), '') is not null
  and review.subject_key is null;

update public.salon_reviews as review
set subject_key = 'phone:' || public.normalize_ro_phone(booking.client_phone)
from public.bookings as booking
where review.booking_id = booking.id
  and review.tenant_id = booking.tenant_id
  and review.subject_key is null
  and public.normalize_ro_phone(booking.client_phone) is not null
  and not exists (
    select 1
    from public.bookings as other
    where other.tenant_id = review.tenant_id
      and public.normalize_ro_phone(other.client_phone) = public.normalize_ro_phone(booking.client_phone)
      and (
        nullif(trim(other.client_email), '') is not null
        or (
          nullif(lower(trim(other.client_name)), '') is not null
          and nullif(lower(trim(booking.client_name)), '') is not null
          and lower(trim(other.client_name)) is distinct from lower(trim(booking.client_name))
        )
      )
  );

with ranked as (
  select
    id,
    row_number() over (
      partition by tenant_id, subject_key
      order by created_at desc, id desc
    ) as position
  from public.salon_reviews
  where subject_key is not null
    and active
)
update public.salon_reviews as review
set active = false
from ranked
where review.id = ranked.id
  and ranked.position > 1;

create unique index if not exists salon_reviews_active_subject_uidx
  on public.salon_reviews (tenant_id, subject_key)
  where active and subject_key is not null;

create table if not exists public.salon_review_revisions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  review_id uuid not null references public.salon_reviews (id) on delete cascade,
  rating integer not null,
  comment text,
  created_at timestamptz not null default now(),
  constraint salon_review_revisions_rating_check check (rating >= 1 and rating <= 5)
);

create index if not exists salon_review_revisions_review_idx
  on public.salon_review_revisions (review_id, created_at desc);

create table if not exists public.salon_review_contact_state (
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  subject_key text not null,
  proactive_count integer not null default 0,
  paused_until timestamptz,
  opted_out boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, subject_key),
  constraint salon_review_contact_state_count_check check (proactive_count >= 0)
);

create table if not exists public.salon_review_prompts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  subject_key text not null,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  channel text not null,
  created_at timestamptz not null default now(),
  constraint salon_review_prompts_channel_check
    check (channel in ('auto', 'manual', 'confirmation')),
  constraint salon_review_prompts_once unique (tenant_id, subject_key, booking_id, channel)
);

alter table public.salon_review_revisions enable row level security;
alter table public.salon_review_contact_state enable row level security;
alter table public.salon_review_prompts enable row level security;

revoke all on table public.salon_review_revisions from public, anon, authenticated;
revoke all on table public.salon_review_contact_state from public, anon, authenticated;
revoke all on table public.salon_review_prompts from public, anon, authenticated;

grant select, insert, update, delete on table public.salon_review_revisions to service_role;
grant select, insert, update, delete on table public.salon_review_contact_state to service_role;
grant select, insert, update, delete on table public.salon_review_prompts to service_role;

comment on column public.salon_reviews.subject_key is
  'Confirmed contact key, email: or phone:. Not a name. Null when the contact is ambiguous.';

comment on column public.salon_reviews.active is
  'The public review for this contact. Older rows stay for history.';

comment on table public.salon_review_contact_state is
  'Pause, opt-out and the proactive ask count. One row per salon and contact key.';
