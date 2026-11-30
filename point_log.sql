-- Unicorn point HISTORY — run this once, after schema.sql.
-- Supabase → SQL Editor → New query → paste → Run.
--
-- The profiles table only keeps a running TOTAL + the last reason. This table
-- keeps a full shared log: one row per point given, so both phones can show
-- the whole history ("Melly → Safally  +3 · made me laugh").

create table if not exists point_log (
  id         bigint generated always as identity primary key,
  from_key   text        not null,               -- who gave the point ('a' or 'b')
  to_key     text        not null,               -- who received it
  amount     int         not null,
  reason     text        not null default '',
  created_at timestamptz not null default now()
);

-- newest-first lookups
create index if not exists point_log_created_idx on point_log (created_at desc);

-- Anyone with the app can read the log and add to it. No update/delete.
alter table point_log enable row level security;

drop policy if exists "read point_log"   on point_log;
drop policy if exists "insert point_log" on point_log;

create policy "read point_log"   on point_log for select using (true);
create policy "insert point_log" on point_log for insert with check (true);
