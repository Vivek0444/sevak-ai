-- Base schema for SEVAK. Reconstructed from PROMPT.md + types/index.ts because the
-- original 001 migration was not included in the project. Run this first, then 002-008.
-- Columns added by later migrations (reporter_name, display_name, parent_id,
-- comment_count) are intentionally left out here.

create extension if not exists pgcrypto;

-- Wards table is effectively unused: ward numbers live in the last segment of
-- ward_id (e.g. ...000000000031 = Ward 31). Kept because migration 002 inserts into it.
create table if not exists wards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text,
  state text,
  created_at timestamptz not null default now()
);

create table if not exists sevaks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text not null,
  photo_url text,
  ward_id uuid,
  ward_numbers int[],
  role text not null default 'nagarsevak' check (role in ('mla', 'nagarsevak')),
  party text,
  phone text,
  is_active boolean not null default true,
  subscription_end date,
  total_resolved int not null default 0,
  avg_rating numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists citizens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text,
  phone text,
  ward_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists issues (
  id uuid primary key default gen_random_uuid(),
  citizen_id uuid references citizens(id) on delete set null,
  ward_id uuid not null,
  sevak_id uuid references sevaks(id) on delete set null,
  title text not null,
  description text,
  category text not null
    check (category in ('pothole', 'garbage', 'streetlight', 'water', 'drainage', 'encroachment', 'other')),
  status text not null default 'pending'
    check (status in ('pending', 'escalated', 'accepted', 'in_progress', 'resolved', 'rejected')),
  before_photo_url text not null,
  after_photo_url text,
  latitude numeric not null,
  longitude numeric not null,
  location_address text,
  upvotes int not null default 0,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  resolved_at timestamptz
);

create index if not exists issues_created_at_idx on issues (created_at desc);
create index if not exists issues_status_idx on issues (status);

create table if not exists issue_updates (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references issues(id) on delete cascade,
  updated_by uuid,
  status text not null,
  note text,
  photo_url text,
  created_at timestamptz not null default now()
);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references issues(id) on delete cascade,
  citizen_id uuid not null references citizens(id) on delete set null,
  text text not null,
  created_at timestamptz not null default now()
);

-- Row level security: everything is publicly readable; writes are granted by later migrations.
alter table wards enable row level security;
alter table sevaks enable row level security;
alter table citizens enable row level security;
alter table issues enable row level security;
alter table issue_updates enable row level security;
alter table comments enable row level security;

drop policy if exists "Wards are public" on wards;
create policy "Wards are public" on wards for select using (true);

drop policy if exists "Sevaks are public" on sevaks;
create policy "Sevaks are public" on sevaks for select using (true);

drop policy if exists "Issues are public" on issues;
create policy "Issues are public" on issues for select using (true);

drop policy if exists "Issue updates are public" on issue_updates;
create policy "Issue updates are public" on issue_updates for select using (true);

-- Citizens: only id + name are readable publicly (phone numbers stay private).
drop policy if exists "Citizen names are public" on citizens;
create policy "Citizen names are public" on citizens for select using (true);
revoke select on citizens from anon, authenticated;
grant select (id, name) on citizens to anon, authenticated;

-- Public storage bucket for issue / update photos.
insert into storage.buckets (id, name, public)
values ('issue-photos', 'issue-photos', true)
on conflict (id) do nothing;
