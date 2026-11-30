-- Partner widget — run this whole file once:
-- Supabase → SQL Editor → New query → paste → Run.
--
-- No accounts / no email login. Just two rows: 'a' (Melly) and 'b' (Safally).
-- It's kept private by the fact that only you two know the app's web address.

create table if not exists profiles (
  key          text primary key,          -- 'a' or 'b'
  mood_emoji   text not null default '',
  ping_kind    text not null default '',
  thinking_at  timestamptz,
  points       int  not null default 0,
  point_reason text not null default '',
  point_at     timestamptz,
  mad_reason   text not null default '',
  mad_at       timestamptz,
  updated_at   timestamptz not null default now()
);

-- Create the two people (does nothing if they already exist).
insert into profiles (key) values ('a'), ('b')
  on conflict (key) do nothing;

-- Let the public (anon) key read and update those two rows. No insert/delete.
alter table profiles enable row level security;

drop policy if exists "read profiles"   on profiles;
drop policy if exists "update profiles" on profiles;

create policy "read profiles"   on profiles for select using (true);
create policy "update profiles"  on profiles for update using (true) with check (true);
