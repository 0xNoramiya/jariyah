-- The library. Nothing a reader asks is kept as text: a question is stored only
-- as a hash, beside the IDs of the passages found for it, so the same question
-- is not searched for twice. Passage text is never stored.
create table library_lookups (
  question_hash text primary key,
  status text not null,
  passages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- How many times in a day the site has asked the model for something, so a
-- public page cannot run up a bill. A count only: not who asked, nor what.
create table library_usage (
  day date not null,
  kind text not null,
  count integer not null default 0,
  primary key (day, kind)
);
