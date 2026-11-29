-- 009: Courses edited from admin. Safe to run more than once. Run after 001.
-- Adds the batches each course is offered in (Free, Paid, Interview), a stream key and
-- the one-line descriptions, then fills in the built-in courses without overwriting admin edits.

alter table public.courses add column if not exists stream_slug text;
alter table public.courses add column if not exists about text;
alter table public.courses add column if not exists about_bn text;
alter table public.courses add column if not exists batch_types text[] not null
  default array['Free batch', 'Paid batch', 'Interview batch']::text[];
alter table public.courses add column if not exists updated_at timestamptz not null default now();

alter table public.courses drop constraint if exists courses_batch_types_check;
alter table public.courses add constraint courses_batch_types_check
  check (batch_types <@ array['Free batch', 'Paid batch', 'Interview batch']::text[]);

update public.courses set is_active = true where is_active is null;

insert into public.courses (stream, stream_slug, name, slug, sort_order, about) values
  ('Public Services', 'public-services', 'WBCS', 'wbcs', 1, 'West Bengal Civil Service (Exe.) exam, WBPSC'),
  ('Public Services', 'public-services', 'MVI', 'mvi', 2, 'Motor Vehicle Inspector (Technical), WBPSC'),
  ('Public Services', 'public-services', 'IDO', 'ido', 3, 'Industrial Development Officer, WBPSC'),
  ('Public Services', 'public-services', 'FOOD', 'food', 4, null),
  ('Public Services', 'public-services', 'FOOD SI', 'food-si', 5, 'Sub-Inspector, Food & Supplies, WBPSC'),
  ('Public Services', 'public-services', 'SCHOOL SI', 'school-si', 6, 'Sub-Inspector of Schools, WBPSC'),
  ('Public Services', 'public-services', 'Miscellaneous', 'miscellaneous', 7, 'Miscellaneous Services Recruitment, WBPSC'),
  ('Public Services', 'public-services', 'Clerkship', 'clerkship', 8, 'Clerkship exam, WBPSC'),
  ('Medical & Engg.', 'medical-engg', 'NEET', 'neet', 9, 'National entrance for MBBS, BDS and allied courses, NTA'),
  ('Medical & Engg.', 'medical-engg', 'JENPAS UG', 'jenpas-ug', 10, 'Nursing, paramedical and allied health entrance, WBJEEB'),
  ('Medical & Engg.', 'medical-engg', 'ANM-GNM', 'anm-gnm', 11, 'ANM and GNM nursing diploma entrance, WBJEEB'),
  ('Medical & Engg.', 'medical-engg', 'JEXPO', 'jexpo', 12, 'Polytechnic diploma entrance, WBSCT&VE&SD'),
  ('Force', 'force', 'WB Police', 'wb-police', 13, 'West Bengal Police recruitment, WBPRB'),
  ('Force', 'force', 'KP', 'kp', 14, 'Kolkata Police recruitment, WBPRB'),
  ('Force', 'force', 'Agniveer', 'agniveer', 15, 'Army, Navy and Air Force entry under the Agnipath scheme'),
  ('Teaching', 'teaching', 'NET', 'net', 16, 'UGC NET for Assistant Professor and JRF, NTA'),
  ('Teaching', 'teaching', 'SET', 'set', 17, 'West Bengal SET for Assistant Professor'),
  ('Teaching', 'teaching', 'TET', 'tet', 18, 'Teacher Eligibility Test for school teaching'),
  ('Interview', 'interview', 'Primary TET Mock Interview', 'primary-tet-mock-interview', 19, null),
  ('Interview', 'interview', 'SSC Group C Mock Interview', 'ssc-group-c-mock-interview', 20, null),
  ('Interview', 'interview', 'SSC Group D Mock Interview', 'ssc-group-d-mock-interview', 21, null),
  ('Interview', 'interview', 'WBP Constable Mock Interview', 'wbp-constable-mock-interview', 22, null),
  ('Interview', 'interview', 'Police SI Mock Interview', 'police-si-mock-interview', 23, null)
on conflict (slug) do update set
  stream_slug = coalesce(public.courses.stream_slug, excluded.stream_slug),
  about = coalesce(public.courses.about, excluded.about);

create index if not exists courses_sort_idx on public.courses (sort_order);
