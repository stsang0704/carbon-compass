-- Collective estimated savings.
-- Run this whole file once in the Supabase SQL editor. It is one transaction.
--
-- Run it after community_profiles.sql. Do not re-run story_comments.sql or profiles.sql after this.
--
-- If an earlier draft of this file created collective_checkins for monthly
-- change counts, this run replaces that table. It does not change footprints,
-- posts, comments, or profile text. People who already opted in are included
-- again the next time they save a check-in or turn the switch on.
--
-- Each opted-in person can store one row: the change in estimated annual
-- kilograms for Food, Travel, Home, and Clothing from their original survey
-- to their latest check-in. A positive number is a reduction. A negative
-- number is an increase. The stored row keeps that sign. The app highlights
-- only positive category savings and does not treat the sum as the net
-- footprint change. The row has no name, answers, or full footprint.
-- collective_savings() returns the sum only when at least 5 opted-in check-ins
-- exist. Otherwise it returns no kilograms.

begin;

alter table public.community_profiles
  add column if not exists contribute_collective boolean not null default false;

drop function if exists public.collective_month(text);
drop table if exists public.collective_checkins;

create table public.collective_checkins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  food_kg double precision not null default 0,
  travel_kg double precision not null default 0,
  home_kg double precision not null default 0,
  stuff_kg double precision not null default 0,
  updated_at timestamptz not null default now(),
  constraint collective_checkins_food check (food_kg >= -1000000 and food_kg <= 1000000),
  constraint collective_checkins_travel check (travel_kg >= -1000000 and travel_kg <= 1000000),
  constraint collective_checkins_home check (home_kg >= -1000000 and home_kg <= 1000000),
  constraint collective_checkins_stuff check (stuff_kg >= -1000000 and stuff_kg <= 1000000)
);

alter table public.collective_checkins enable row level security;

revoke all on table public.collective_checkins from public, anon, authenticated;
grant select, insert, update, delete on table public.collective_checkins to authenticated;

create policy "Read own collective check-in"
  on public.collective_checkins
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Insert own collective check-in"
  on public.collective_checkins
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.community_profiles
      where community_profiles.id = (select auth.uid())
        and community_profiles.contribute_collective
    )
  );

create policy "Update own collective check-in"
  on public.collective_checkins
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.community_profiles
      where community_profiles.id = (select auth.uid())
        and community_profiles.contribute_collective
    )
  );

create policy "Delete own collective check-in"
  on public.collective_checkins
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.guard_collective_checkin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.food_kg < -1000000 or new.travel_kg < -1000000 or new.home_kg < -1000000 or new.stuff_kg < -1000000
     or new.food_kg > 1000000 or new.travel_kg > 1000000
     or new.home_kg > 1000000 or new.stuff_kg > 1000000 then
    raise exception 'That carbon figure cannot be saved.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists collective_checkins_guard on public.collective_checkins;
create trigger collective_checkins_guard
  before insert or update on public.collective_checkins
  for each row
  execute function public.guard_collective_checkin();

create or replace function public.clear_collective_contributions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.collective_checkins where user_id = new.id;
  return new;
end;
$$;

drop trigger if exists community_profiles_clear_collective on public.community_profiles;
create trigger community_profiles_clear_collective
  after update of contribute_collective on public.community_profiles
  for each row
  when (old.contribute_collective is true and new.contribute_collective is false)
  execute function public.clear_collective_contributions();

create or replace function public.collective_savings()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  member_count integer := 0;
  food double precision := 0;
  travel double precision := 0;
  home double precision := 0;
  stuff double precision := 0;
begin
  if auth.uid() is null then
    return jsonb_build_object('ready', false);
  end if;

  select count(*)::integer,
         coalesce(sum(collective_checkins.food_kg), 0),
         coalesce(sum(collective_checkins.travel_kg), 0),
         coalesce(sum(collective_checkins.home_kg), 0),
         coalesce(sum(collective_checkins.stuff_kg), 0)
    into member_count, food, travel, home, stuff
  from public.collective_checkins
  join public.community_profiles on community_profiles.id = collective_checkins.user_id
  where community_profiles.contribute_collective;

  if member_count < 5 then
    return jsonb_build_object('ready', false);
  end if;

  return jsonb_build_object(
    'ready', true,
    'kg', food + travel + home + stuff,
    'categories', jsonb_build_array(
      jsonb_build_object('id', 'food', 'kg', food),
      jsonb_build_object('id', 'travel', 'kg', travel),
      jsonb_build_object('id', 'home', 'kg', home),
      jsonb_build_object('id', 'stuff', 'kg', stuff)
    )
  );
end;
$$;

revoke all on function public.guard_collective_checkin() from public, anon;
grant execute on function public.guard_collective_checkin() to authenticated;

revoke all on function public.clear_collective_contributions() from public, anon;
grant execute on function public.clear_collective_contributions() to authenticated;

revoke all on function public.collective_savings() from public, anon;
grant execute on function public.collective_savings() to authenticated;

notify pgrst, 'reload schema';

commit;
