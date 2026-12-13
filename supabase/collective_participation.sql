-- New accounts take part in collective impact.
-- Run this once after collective_impact.sql.
--
-- It changes the default for future rows only. People who already opted in
-- or opted out keep that recorded choice. It does not update existing rows,
-- and it does not delete check-ins, profiles, or footprints.

begin;

alter table public.community_profiles
  add column if not exists contribute_collective boolean not null default true;

alter table public.community_profiles
  alter column contribute_collective set default true;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  chosen_name text := coalesce(new.raw_user_meta_data ->> 'display_name', '');
  chosen_username text := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));
begin
  if chosen_username = '' or chosen_username !~ '^[a-z0-9_]{3,20}$' then
    chosen_username := null;
  end if;

  insert into public.profiles (id, display_name)
  values (new.id, chosen_name)
  on conflict (id) do nothing;

  insert into public.community_profiles (id, display_name, username, contribute_collective)
  values (new.id, chosen_name, chosen_username, true)
  on conflict (id) do nothing;

  return new;
end;
$$;

notify pgrst, 'reload schema';

commit;
