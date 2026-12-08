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
