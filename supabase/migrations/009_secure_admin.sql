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
