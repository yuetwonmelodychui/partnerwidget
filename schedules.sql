-- One-time schedule upgrade. Run in Supabase → SQL Editor → New query → Run.
-- It copies your current classes into an easy-to-edit table. Safe to run once.

create table if not exists schedule_items (
  id         bigint generated always as identity primary key,
  person_key text not null check (person_key in ('a', 'b')),
  title      text not null,
  room       text not null default '',
  days       jsonb not null default '[]'::jsonb,
  start_time text not null,
  end_time   text not null
);

-- Copy the current schedule from config, but never duplicate it.
insert into schedule_items (person_key, title, room, days, start_time, end_time)
select
  person.key,
  class_item.value->>'title',
  coalesce(class_item.value->>'room', ''),
  class_item.value->'days',
  class_item.value->>'start',
  class_item.value->>'end'
from config
cross join lateral jsonb_each(schedules) as person(key, classes)
cross join lateral jsonb_array_elements(person.classes) as class_item(value)
where config.id = 1
  and not exists (select 1 from schedule_items);

alter table schedule_items enable row level security;

drop policy if exists "read schedule_items" on schedule_items;
create policy "read schedule_items" on schedule_items for select using (true);
