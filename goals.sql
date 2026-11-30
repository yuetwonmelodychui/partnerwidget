-- Goals: set a goal for your partner; they mark it done; you approve it and
-- they get the points. Run this whole file once:
-- Supabase → SQL Editor → New query → paste → Run.

create table if not exists goals (
  id          bigint generated always as identity primary key,
  from_key    text not null,                 -- who set the goal ('a' or 'b')
  for_key     text not null,                 -- who has to do it
  title       text not null,
  points      int  not null default 1,
  status      text not null default 'open',  -- open → done → approved
  created_at  timestamptz not null default now(),
  done_at     timestamptz,
  approved_at timestamptz,
  constraint goals_status check (status in ('open', 'done', 'approved'))
);

-- Same open access as the other tables (the widget uses the public key).
alter table goals enable row level security;

drop policy if exists "read goals"   on goals;
drop policy if exists "insert goals" on goals;
drop policy if exists "update goals" on goals;
drop policy if exists "delete goals" on goals;

create policy "read goals"   on goals for select using (true);
create policy "insert goals" on goals for insert with check (true);
create policy "update goals" on goals for update using (true) with check (true);
create policy "delete goals" on goals for delete using (true);
