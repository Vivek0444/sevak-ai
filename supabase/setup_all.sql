-- ===== supabase/migrations/001_base_schema.sql =====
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

-- ===== supabase/migrations/002_public_reporting_and_voting.sql =====
-- Enables the new public-web flows added to the SEVAK site:
--   - Anonymous citizens can submit a new issue from /report (no login yet)
--   - Anonymous citizens can upvote an issue from /feed, /map, /escalated, /issue/[id]
--   - Anonymous photo upload to the existing "issue-photos" storage bucket
--
-- This does NOT change the existing status/category model or add new columns/tables —
-- it only adds the policies + one RPC needed for the anon (public) key to write safely.
-- Run this once in the Supabase SQL editor for the project this site points at.

-- 1. Allow anonymous issue reports (citizen_id left null until phone-auth is added).
drop policy if exists "Anonymous citizens can create issues" on issues;
create policy "Anonymous citizens can create issues"
  on issues for insert
  to anon
  with check (citizen_id is null and status = 'pending');

-- 2. Vote counter RPC — runs as the table owner so anon can safely increment
--    upvotes by exactly 1 without being granted raw UPDATE access.
create or replace function increment_issue_upvote(p_issue_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count int;
begin
  update issues
  set upvotes = upvotes + 1
  where id = p_issue_id
  returning upvotes into new_count;

  return new_count;
end;
$$;

grant execute on function increment_issue_upvote(uuid) to anon, authenticated;

-- 3. Storage: allow anonymous uploads of report photos into the public "issue-photos" bucket.
drop policy if exists "Anonymous uploads to issue-photos" on storage.objects;
create policy "Anonymous uploads to issue-photos"
  on storage.objects for insert
  to anon
  with check (bucket_id = 'issue-photos');

-- 4. Fallback "Unassigned" ward so issue.ward_id (not null) has a valid value
--    when a citizen reports without GPS/ward detection. Harmless if wards is unused.
insert into wards (id, name, city, state)
values ('00000000-0000-0000-0000-000000000000', 'Unassigned', '-', '-')
on conflict (id) do nothing;

-- ===== supabase/migrations/003_anonymous_comments.sql =====
-- Enables anonymous citizens to post comments on an issue from /issue/[id].
-- Run this once in the Supabase SQL editor for the project this site points at.

-- 1. citizen_id is optional for anonymous comments (no login yet).
alter table comments alter column citizen_id drop not null;

-- 2. Make sure RLS is on, then allow anyone to read comments and anonymous
--    citizens to post new ones (citizen_id left null until phone-auth is added).
alter table comments enable row level security;

drop policy if exists "Comments are public" on comments;
create policy "Comments are public"
  on comments for select
  using (true);

drop policy if exists "Anonymous citizens can post comments" on comments;
create policy "Anonymous citizens can post comments"
  on comments for insert
  to anon
  with check (citizen_id is null);

-- ===== supabase/migrations/004_anon_identity_and_admin.sql =====
-- 1. "Demo" display names for anonymous citizens (no login required).
--    A fixed, friendly name is generated client-side per device and stored with
--    each report/comment so the same person reads consistently across the app.
alter table issues add column if not exists reporter_name text;
alter table comments add column if not exists display_name text;

-- 2. Developer/moderator portal (/login, /admin) — lets the site owner remove
--    inappropriate issues or comments. The anon key is the only key available
--    (no service role key), so these policies allow anon deletes; the /admin UI
--    is gated behind a password, but anyone with the anon key could call these
--    endpoints directly. Acceptable for this lightweight moderation use case.
drop policy if exists "Anonymous can delete issues" on issues;
create policy "Anonymous can delete issues"
  on issues for delete
  to anon
  using (true);

drop policy if exists "Anonymous can delete comments" on comments;
create policy "Anonymous can delete comments"
  on comments for delete
  to anon
  using (true);

-- ===== supabase/migrations/005_admin_issue_updates_and_vote_fix.sql =====
-- Migration 002 used "create policy if not exists", which is invalid Postgres syntax
-- (ERROR: 42601). The Supabase SQL editor runs a script as one transaction, so that
-- error rolled back the ENTIRE 002 script — meaning the increment_issue_upvote RPC,
-- the anon report/upload policies, and the "Unassigned" ward were never created.
-- This is why voting and reporting don't persist. This migration re-creates all of
-- that (idempotently, with correct syntax), plus the new admin "developer portal"
-- update/resolve policies. Safe to run even if 002 partially succeeded.

-- 1. Anonymous issue reports (citizen_id left null until phone-auth is added).
drop policy if exists "Anonymous citizens can create issues" on issues;
create policy "Anonymous citizens can create issues"
  on issues for insert
  to anon
  with check (citizen_id is null and status = 'pending');

-- 2. Vote counter RPC — runs as the table owner so anon can safely increment
--    upvotes by exactly 1 without being granted raw UPDATE access.
create or replace function increment_issue_upvote(p_issue_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count int;
begin
  update issues
  set upvotes = upvotes + 1
  where id = p_issue_id
  returning upvotes into new_count;

  return new_count;
end;
$$;

grant execute on function increment_issue_upvote(uuid) to anon, authenticated;

-- 3. Storage: allow anonymous uploads of report/update photos into "issue-photos".
drop policy if exists "Anonymous uploads to issue-photos" on storage.objects;
create policy "Anonymous uploads to issue-photos"
  on storage.objects for insert
  to anon
  with check (bucket_id = 'issue-photos');

-- 4. Fallback "Unassigned" ward so issue.ward_id (not null) has a valid value
--    when a citizen reports without GPS/ward detection.
insert into wards (id, name, city, state)
values ('00000000-0000-0000-0000-000000000000', 'Unassigned', '-', '-')
on conflict (id) do nothing;

-- 5. Developer portal (/admin/issue/[id]): post progress updates and resolve issues.
--    No sevak auth exists yet, so updated_by stays null on these rows.
drop policy if exists "Anonymous can post issue updates" on issue_updates;
create policy "Anonymous can post issue updates"
  on issue_updates for insert
  to anon
  with check (updated_by is null);

--    Anonymous can update an issue's status/timestamps/after-photo from the admin
--    portal. The anon key is the only key available (no service role key), so this
--    is gated only by the /admin password in the UI — same caveat as migration 004's
--    anon delete policies.
drop policy if exists "Anonymous can update issue status" on issues;
create policy "Anonymous can update issue status"
  on issues for update
  to anon
  using (true)
  with check (true);

-- ===== supabase/migrations/006_comment_replies_and_demo_issues.sql =====
-- 1. Threaded comment replies: a comment can reply to another comment on the
--    same issue. NULL parent_id = top-level comment.
alter table comments add column if not exists parent_id uuid references comments(id) on delete cascade;

-- 2. Demo issues seeding the three community-escalation tiers (Trending 10-24,
--    Community Priority 25-49, Escalated 50+) so the /escalated page has content
--    to show. status stays 'pending' so they remain in the open-issue queries.
insert into issues (
  citizen_id, reporter_name, ward_id, title, description, category, status,
  before_photo_url, latitude, longitude, location_address, upvotes
) values
  (
    null, 'Curious Falcon 3920', '00000000-0000-0000-0000-000000000012',
    'Large pothole near Dwarka Signal causing accidents',
    'Deep pothole has formed on the main road right after the signal, two-wheelers keep skidding here especially at night.',
    'pothole', 'pending',
    'https://picsum.photos/seed/sevak-demo-pothole/800/450',
    19.993368, 73.768070, 'Dwarka Signal, Ward 12, Nashik', 15
  ),
  (
    null, 'Bold Heron 7142', '00000000-0000-0000-0000-000000000020',
    'Garbage piling up near New Nashik market',
    'Garbage has not been collected for over a week near the market entrance, causing a bad smell and attracting stray animals.',
    'garbage', 'pending',
    'https://picsum.photos/seed/sevak-demo-garbage/800/450',
    19.961089, 73.832852, 'New Nashik Market, Ward 20, Nashik', 32
  ),
  (
    null, 'Wise Otter 5063', '00000000-0000-0000-0000-000000000005',
    'Streetlights not working on Gangapur Road stretch',
    'An entire stretch of streetlights along Gangapur Road has been non-functional for over a month, making it unsafe to walk at night.',
    'streetlight', 'pending',
    'https://picsum.photos/seed/sevak-demo-streetlight/800/450',
    20.013448, 73.792792, 'Gangapur Road, Ward 5, Nashik', 55
  );

-- ===== supabase/migrations/007_auto_escalation.sql =====
-- Single-tier escalation: an issue auto-escalates (status 'pending' -> 'escalated')
-- once its upvotes cross ESCALATION_THRESHOLD (50). From there, the developer portal
-- (/admin/issue/[id]) is used to move it to 'accepted' after corporators are contacted,
-- then 'in_progress' -> 'resolved'.

-- 1. Extend the vote RPC to auto-escalate on crossing the threshold.
create or replace function increment_issue_upvote(p_issue_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count int;
  cur_status text;
begin
  update issues
  set upvotes = upvotes + 1
  where id = p_issue_id
  returning upvotes, status into new_count, cur_status;

  if cur_status = 'pending' and new_count >= 50 then
    update issues set status = 'escalated' where id = p_issue_id;
  end if;

  return new_count;
end;
$$;

grant execute on function increment_issue_upvote(uuid) to anon, authenticated;

-- 2. Backfill: any existing pending issue that already crossed 50 votes (e.g. the
--    demo issue from migration 006) should be escalated immediately.
update issues set status = 'escalated' where status = 'pending' and upvotes >= 50;

-- ===== supabase/migrations/008_comment_counts.sql =====
-- Cached comment_count on issues, kept in sync via triggers, so the feed and
-- issue cards can show comment counts without an extra query per issue.

alter table issues add column if not exists comment_count integer not null default 0;

update issues set comment_count = (
  select count(*) from comments where comments.issue_id = issues.id
);

create or replace function increment_issue_comment_count() returns trigger as $$
begin
  update issues set comment_count = comment_count + 1 where id = new.issue_id;
  return new;
end;
$$ language plpgsql security definer;

create or replace function decrement_issue_comment_count() returns trigger as $$
begin
  update issues set comment_count = greatest(comment_count - 1, 0) where id = old.issue_id;
  return old;
end;
$$ language plpgsql security definer;

drop trigger if exists comments_increment_issue_comment_count on comments;
create trigger comments_increment_issue_comment_count
  after insert on comments
  for each row execute function increment_issue_comment_count();

drop trigger if exists comments_decrement_issue_comment_count on comments;
create trigger comments_decrement_issue_comment_count
  after delete on comments
  for each row execute function decrement_issue_comment_count();

-- ===== supabase/migrations/009_secure_admin.sql =====
-- 009: Lock down moderation + tighten public writes.
--
-- Before this, the public (anon) key could DELETE any issue/comment, UPDATE any field of any
-- issue (status, upvotes, photos…) and post timeline updates. The /admin "password" lived in
-- the website's JavaScript, so anyone could read it. After this migration:
--   * delete / update / timeline posts require a signed-in Supabase user listed in `admins`
--   * public reports must start as pending with 0 upvotes and sane text lengths
--   * comments must be 1–1000 characters
--   * issue-photos only accepts images up to 10 MB
--
-- Run in Supabase → SQL Editor. Then create the admin login (see README "Admin login").
-- Policies used by a separate sevak/citizen mobile app (for `authenticated` users) are
-- left untouched: only the anon policies created by this website's migrations are replaced.

-- 1. Who is an admin ----------------------------------------------------------------------
create table if not exists admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table admins enable row level security;

drop policy if exists "Admins can see themselves" on admins;
create policy "Admins can see themselves" on admins
  for select to authenticated using (user_id = auth.uid());

create or replace function is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

grant execute on function is_admin() to anon, authenticated;

-- 2. Remove the anonymous moderation powers (from migrations 004 + 005) --------------------
drop policy if exists "Anonymous can delete issues" on issues;
drop policy if exists "Anonymous can delete comments" on comments;
drop policy if exists "Anonymous can update issue status" on issues;
drop policy if exists "Anonymous can post issue updates" on issue_updates;

-- 3. Admin-only moderation ------------------------------------------------------------------
drop policy if exists "Admins can delete issues" on issues;
create policy "Admins can delete issues" on issues
  for delete to authenticated using (is_admin());

drop policy if exists "Admins can update issues" on issues;
create policy "Admins can update issues" on issues
  for update to authenticated using (is_admin()) with check (is_admin());

drop policy if exists "Admins can delete comments" on comments;
create policy "Admins can delete comments" on comments
  for delete to authenticated using (is_admin());

drop policy if exists "Admins can post issue updates" on issue_updates;
create policy "Admins can post issue updates" on issue_updates
  for insert to authenticated with check (is_admin());

-- 4. Public reports: must start pending with 0 votes; length limits -----------------------
--    (applies to signed-in users too, so an admin can still report from the site)
drop policy if exists "Anonymous citizens can create issues" on issues;
create policy "Anonymous citizens can create issues" on issues
  for insert to anon, authenticated
  with check (
    citizen_id is null
    and status = 'pending'
    and upvotes = 0
    and char_length(title) <= 200
    and coalesce(char_length(description), 0) <= 1000
    and coalesce(char_length(reporter_name), 0) <= 80
  );

drop policy if exists "Anonymous citizens can post comments" on comments;
create policy "Anonymous citizens can post comments" on comments
  for insert to anon, authenticated
  with check (
    citizen_id is null
    and char_length(text) between 1 and 1000
    and coalesce(char_length(display_name), 0) <= 80
  );

-- 5. Photo uploads: images only, max 10 MB ------------------------------------------------
drop policy if exists "Anonymous uploads to issue-photos" on storage.objects;
create policy "Anonymous uploads to issue-photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'issue-photos');

update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/*']
where id = 'issue-photos';

-- 6. Show what is left, so you can check nothing anonymous can still edit/delete ----------
select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename in ('issues', 'comments', 'issue_updates', 'admins')
order by tablename, cmd;

-- ===== supabase/seed.sql =====
-- Demo data so a fresh SEVAK database has something to show.
-- Run AFTER all migrations (001-008). Safe to re-run: it only inserts rows tagged
-- with reporter_name ending in "(demo)" if none exist yet.

do $$
declare
  i1 uuid; i2 uuid; i3 uuid; i4 uuid; i5 uuid; i6 uuid; i7 uuid; i8 uuid;
  c1 uuid;
begin
  if exists (select 1 from issues where reporter_name like '%(demo)') then
    raise notice 'Demo seed already applied — skipping';
    return;
  end if;

  insert into issues (reporter_name, ward_id, title, description, category, status,
    before_photo_url, latitude, longitude, location_address, upvotes, created_at)
  values ('Sleepy Keyboard Cockroach (demo)', '00000000-0000-0000-0000-000000000003',
    'Road Damage — Ward 3', 'Broken road surface near the bus stop, water collects here after rain.',
    'pothole', 'pending', 'https://picsum.photos/seed/sevak-road-3/800/450',
    20.014572, 73.812247, 'Panchavati, Nashik', 8, now() - interval '3 hours')
  returning id into i1;

  insert into issues (reporter_name, ward_id, title, description, category, status,
    before_photo_url, latitude, longitude, location_address, upvotes, created_at, accepted_at)
  values ('Retired Armchair Cockroach (demo)', '00000000-0000-0000-0000-000000000013',
    'Garbage — Ward 13', 'Overflowing bins outside the market, not cleared for 4 days.',
    'garbage', 'accepted', 'https://picsum.photos/seed/sevak-garbage-13/800/450',
    20.000686, 73.790156, 'Indira Nagar, Nashik', 21, now() - interval '2 days', now() - interval '1 day')
  returning id into i2;

  insert into issues (reporter_name, ward_id, title, description, category, status,
    before_photo_url, latitude, longitude, location_address, upvotes, created_at, accepted_at)
  values ('Certified Couch Cockroach (demo)', '00000000-0000-0000-0000-000000000017',
    'Water Leakage — Ward 17', 'Main pipeline leaking on the footpath, wasting water all day.',
    'water', 'in_progress', 'https://picsum.photos/seed/sevak-water-17/800/450',
    19.977522, 73.831572, 'Nashik Road, Nashik', 34, now() - interval '5 days', now() - interval '4 days')
  returning id into i3;

  insert into issues (reporter_name, ward_id, title, description, category, status,
    before_photo_url, after_photo_url, latitude, longitude, location_address, upvotes,
    created_at, accepted_at, resolved_at)
  values ('Weekend Activist Cockroach (demo)', '00000000-0000-0000-0000-000000000007',
    'Street Light — Ward 7', 'Three street lights off near Canada Corner signal.',
    'streetlight', 'resolved', 'https://picsum.photos/seed/sevak-light-7/800/450',
    'https://picsum.photos/seed/sevak-light-7-fixed/800/450',
    20.011488, 73.771338, 'Canada Corner, Nashik', 47,
    now() - interval '9 days', now() - interval '8 days', now() - interval '6 days')
  returning id into i4;

  insert into issues (reporter_name, ward_id, title, description, category, status,
    before_photo_url, latitude, longitude, location_address, upvotes, created_at)
  values ('Junior Tea-Break Cockroach (demo)', '00000000-0000-0000-0000-000000000024',
    'Drainage — Ward 24', 'Blocked drain causing sewage overflow onto the road.',
    'drainage', 'escalated', 'https://picsum.photos/seed/sevak-drain-24/800/450',
    19.979654, 73.767743, 'Durga Nagar, Nashik', 63, now() - interval '6 days')
  returning id into i5;

  insert into issues (reporter_name, ward_id, title, description, category, status,
    before_photo_url, latitude, longitude, location_address, upvotes, created_at)
  values ('Idle Sofa Cockroach (demo)', '00000000-0000-0000-0000-000000000008',
    'Encroachment — Ward 8', 'Stalls blocking the full footpath, pedestrians forced onto the road.',
    'encroachment', 'pending', 'https://picsum.photos/seed/sevak-encroach-8/800/450',
    20.017974, 73.729077, 'Satpur, Nashik', 4, now() - interval '20 hours')
  returning id into i6;

  insert into issues (reporter_name, ward_id, title, description, category, status,
    before_photo_url, latitude, longitude, location_address, upvotes, created_at)
  values ('Senior Holiday Cockroach (demo)', '00000000-0000-0000-0000-000000000030',
    'Garbage — Ward 30', 'Garbage dumped in the open plot behind the school.',
    'garbage', 'rejected', 'https://picsum.photos/seed/sevak-garbage-30/800/450',
    19.966427, 73.784480, 'Cidco New, Nashik', 2, now() - interval '12 days')
  returning id into i7;

  insert into issues (reporter_name, ward_id, title, description, category, status,
    before_photo_url, latitude, longitude, location_address, upvotes, created_at)
  values ('Chronic Weekend Cockroach (demo)', '00000000-0000-0000-0000-000000000003',
    'Road Damage — Ward 3', 'Second pothole on the same stretch, getting deeper.',
    'pothole', 'pending', 'https://picsum.photos/seed/sevak-road-3b/800/450',
    20.015100, 73.812900, 'Panchavati, Nashik', 12, now() - interval '30 hours')
  returning id into i8;

  -- Progress timeline entries
  insert into issue_updates (issue_id, status, note, created_at) values
    (i2, 'accepted', E'**Complaint forwarded**\nSanitation team informed, pickup scheduled.', now() - interval '1 day'),
    (i3, 'accepted', E'**Site inspected**\nLeak confirmed by the water department.', now() - interval '4 days'),
    (i3, 'in_progress', E'**Repair started**\nPipe section being replaced, road partly dug up.', now() - interval '2 days'),
    (i4, 'accepted', E'**Electrical team assigned**', now() - interval '8 days'),
    (i4, 'resolved', E'**Lights restored**\nAll three poles working again.', now() - interval '6 days'),
    (i7, 'rejected', 'Private plot — outside NMC responsibility.', now() - interval '10 days');

  -- Comments (with one reply)
  insert into comments (issue_id, citizen_id, display_name, text, created_at)
  values (i5, null, 'Lazy Couch Cockroach (demo)', 'Same problem every monsoon. Please fix it permanently.', now() - interval '5 days')
  returning id into c1;

  insert into comments (issue_id, citizen_id, parent_id, display_name, text, created_at) values
    (i5, null, c1, 'Sleepy Sofa Cockroach (demo)', 'Agreed, the smell is terrible near the school.', now() - interval '4 days'),
    (i3, null, null, 'Official Keyboard Cockroach (demo)', 'Good to see work started!', now() - interval '1 day'),
    (i4, null, null, 'Part-Time Activist Cockroach (demo)', 'Confirmed fixed, thanks.', now() - interval '5 days'),
    (i1, null, null, 'Aspiring Couch Cockroach (demo)', 'Two-wheelers slip here daily.', now() - interval '2 hours');

  raise notice 'Demo seed inserted';
end $$;

