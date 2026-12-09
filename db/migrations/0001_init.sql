-- Jariyah schema. Quran text, translation and audio are never stored here.
create extension if not exists pgcrypto;

create table masjids (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text,
  admin_sub text not null               -- Quran ID subject of the masjid admin
);

create table memorials (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,            -- 10 random chars, unguessable
  name_latin text not null,
  name_arabic text,
  passed_on date not null,
  remembrance text,                     -- one line, optional
  locale text not null default 'id',
  translation_id int not null,          -- Quran Foundation translation id
  photo_url text,                       -- optional, off by default
  launchgood_campaign_id text,          -- optional, read only
  masjid_id uuid references masjids(id),
  status text not null default 'open',  -- open | complete | closed
  created_at timestamptz not null default now()
);

create table organisers (
  memorial_id uuid not null references memorials(id) on delete cascade,
  qf_sub text not null,                 -- Quran ID subject
  role text not null default 'owner',   -- owner | co
  primary key (memorial_id, qf_sub)
);
create index organisers_sub_idx on organisers (qf_sub);

create table readers (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references memorials(id) on delete cascade,
  display_name text not null,
  show_name_to_family boolean not null default false,
  qf_sub text,                          -- null for guests
  created_at timestamptz not null default now()
);
create unique index readers_memorial_sub_idx on readers (memorial_id, qf_sub) where qf_sub is not null;

create table khatams (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references memorials(id) on delete cascade,
  round int not null default 1,
  goal text not null default 'khatam',  -- khatam | surah
  surah_id int,                         -- when goal = surah
  target_count int not null default 1,
  unit text not null default 'juz',     -- juz (30) | hizb (60)
  claim_hours int not null default 72,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (memorial_id, round)
);

create table parts (
  id uuid primary key default gen_random_uuid(),
  khatam_id uuid not null references khatams(id) on delete cascade,
  part_no int not null,                 -- 1..30 or 1..60
  verse_from text not null,             -- '2:142'
  verse_to text not null,               -- '2:252'
  status text not null default 'open',  -- open | claimed | done
  reader_id uuid references readers(id) on delete set null,
  claimed_at timestamptz,
  expires_at timestamptz,
  done_at timestamptz,
  unique (khatam_id, part_no)
);
create index parts_expiry_idx on parts (expires_at) where status = 'claimed';

create table progress (
  part_id uuid not null references parts(id) on delete cascade,
  reader_id uuid not null references readers(id) on delete cascade,
  last_verse text,
  last_page int,
  active_seconds int not null default 0,
  credited_to_qf boolean not null default false,
  primary key (part_id, reader_id)
);

create table duas (
  id bigserial primary key,
  memorial_id uuid not null references memorials(id) on delete cascade,
  reader_id uuid references readers(id) on delete set null,
  created_at timestamptz not null default now()
);
create index duas_memorial_idx on duas (memorial_id);

create table listens (
  id bigserial primary key,
  memorial_id uuid not null references memorials(id) on delete cascade,
  reader_id uuid references readers(id) on delete set null,
  juz int,
  created_at timestamptz not null default now()
);
create index listens_memorial_idx on listens (memorial_id);

create table notes (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references memorials(id) on delete cascade,
  reader_id uuid references readers(id) on delete set null,
  body text not null,
  status text not null default 'pending', -- pending | approved | hidden
  created_at timestamptz not null default now()
);
create index notes_memorial_idx on notes (memorial_id);

create table reminders (
  memorial_id uuid not null references memorials(id) on delete cascade,
  kind text not null,                   -- day7 | day40 | day100 | anniversary
  send_on date not null,
  channel text,
  sent_at timestamptz,
  primary key (memorial_id, kind)
);

create table reports (
  id bigserial primary key,
  memorial_id uuid not null references memorials(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now()
);
