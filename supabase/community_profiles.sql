-- Community profiles, privacy, and private activity.
-- Run this whole file once in the Supabase SQL editor. It is one transaction.
--
-- It does not change footprint JSON, community_stories policies, story comments
-- policies, or storage buckets. Published posts stay on Community. Hiding them
-- from a profile only affects the profile moments function.
--
-- Do not re-run story_comments.sql or story_photos.sql after this.

begin;

create table if not exists public.community_profiles (
  id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null default '',
  avatar jsonb,
  bio text not null default '',
  show_bio boolean not null default false,
  show_joined boolean not null default false,
  show_moments boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint community_profiles_name_len check (char_length(display_name) <= 80),
  constraint community_profiles_bio_len check (char_length(bio) <= 150)
);

create index if not exists community_stories_author_created_idx
  on public.community_stories (author_id, created_at desc);

create index if not exists story_comments_author_created_idx
  on public.story_comments (author_id, created_at desc)
  where deleted_at is null;

alter table public.community_profiles enable row level security;

revoke all on table public.community_profiles from public, anon, authenticated;
grant select, insert, update on table public.community_profiles to authenticated;

drop policy if exists "Read own community profile" on public.community_profiles;
create policy "Read own community profile"
  on public.community_profiles
  for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "Insert own community profile" on public.community_profiles;
create policy "Insert own community profile"
  on public.community_profiles
  for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "Update own community profile" on public.community_profiles;
create policy "Update own community profile"
  on public.community_profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;

  insert into public.community_profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;

  return new;
end;
$$;

insert into public.community_profiles (id, display_name, avatar)
select
  profiles.id,
  profiles.display_name,
  case
    when jsonb_typeof(profiles.footprint -> 'avatar') = 'object' then profiles.footprint -> 'avatar'
    else null
  end
from public.profiles
on conflict (id) do nothing;

create or replace function public.community_profile_cards(ids uuid[])
returns table (
  id uuid,
  display_name text,
  avatar jsonb,
  bio text,
  joined_at timestamptz,
  show_moments boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    community_profiles.id,
    community_profiles.display_name,
    community_profiles.avatar,
    case when community_profiles.show_bio then community_profiles.bio else '' end,
    case when community_profiles.show_joined then users.created_at else null end,
    community_profiles.show_moments
  from public.community_profiles
  join auth.users on users.id = community_profiles.id
  where auth.uid() is not null
    and ids is not null
    and cardinality(ids) between 1 and 40
    and community_profiles.id = any (ids);
$$;

create or replace function public.profile_moments(target uuid)
returns setof public.community_stories
language sql
stable
security definer
set search_path = public
as $$
  select community_stories.*
  from public.community_stories
  where auth.uid() is not null
    and community_stories.author_id = target
    and (
      target = auth.uid()
      or exists (
        select 1
        from public.community_profiles
        where community_profiles.id = target
          and community_profiles.show_moments
      )
    )
  order by community_stories.created_at desc;
$$;

create or replace function public.my_activity_comments()
returns table (
  id uuid,
  story_id text,
  body text,
  created_at timestamptz,
  story_title text,
  story_preview text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    story_comments.id,
    story_comments.story_id,
    story_comments.body,
    story_comments.created_at,
    community_stories.title,
    left(community_stories.caption, 80)
  from public.story_comments
  left join public.community_stories on community_stories.id = story_comments.story_id
  where story_comments.author_id = auth.uid()
    and story_comments.deleted_at is null
  order by story_comments.created_at desc
  limit 100;
$$;

revoke all on function public.community_profile_cards(uuid[]) from public, anon;
revoke all on function public.profile_moments(uuid) from public, anon;
revoke all on function public.my_activity_comments() from public, anon;
grant execute on function public.community_profile_cards(uuid[]) to authenticated;
grant execute on function public.profile_moments(uuid) to authenticated;
grant execute on function public.my_activity_comments() to authenticated;

notify pgrst, 'reload schema';

commit;
