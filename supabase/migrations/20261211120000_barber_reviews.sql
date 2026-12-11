-- Independent barber ratings. Existing salon reviews are intentionally untouched.
-- Identity uses the same confirmed subject key as the salon review policy.

create table if not exists public.barber_reviews (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  barber_id uuid not null references public.barbers (id) on delete cascade,
  booking_id uuid references public.bookings (id) on delete set null,
  subject_key text,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  author_name text not null,
  approved boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists barber_reviews_active_subject_uidx
  on public.barber_reviews (tenant_id, barber_id, subject_key)
  where active and subject_key is not null;

create index if not exists barber_reviews_public_idx
  on public.barber_reviews (tenant_id, barber_id, approved, created_at desc)
  where active;

create table if not exists public.barber_review_revisions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  review_id uuid not null references public.barber_reviews (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.barber_review_reports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  review_id uuid not null references public.barber_reviews (id) on delete cascade,
  reporter_id uuid references auth.users (id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'hidden')),
  created_at timestamptz not null default now(),
  unique (review_id, reporter_id)
);

alter table public.barber_reviews enable row level security;
alter table public.barber_review_revisions enable row level security;
alter table public.barber_review_reports enable row level security;

revoke all on table public.barber_reviews from public, anon, authenticated;
revoke all on table public.barber_review_revisions from public, anon, authenticated;
revoke all on table public.barber_review_reports from public, anon, authenticated;
grant select, insert, update, delete on table public.barber_reviews to service_role;
grant select, insert, update, delete on table public.barber_review_revisions to service_role;
grant select, insert, update, delete on table public.barber_review_reports to service_role;

comment on table public.barber_reviews is
  'Independent ratings for the professional who performed an eligible booking. Salon ratings are not copied here.';
