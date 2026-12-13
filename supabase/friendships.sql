-- Friends: usernames, search, and mutual friendships.
-- Run this whole file once in the Supabase SQL editor, after community_profiles.sql.
-- It is one transaction. Do not re-run story_comments.sql, profiles.sql, or community_profiles.sql after it.
--
-- It adds an optional username to community_profiles and replaces community_profile_cards
-- so cards can include that username. It does not change display names, posts, comments,
-- footprints, recaps, or collective impact rows.
-- Existing accounts keep a blank username until the person chooses one. Nothing is
-- copied from an email address.
--
-- friendships stores one row per pair. pending is a request. accepted is mutual.
-- Declining, canceling, or removing deletes the row so the pair can try again.
-- Only the recipient can turn a request into a friendship.

begin;

alter table public.community_profiles
  add column if not exists username text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'community_profiles_username_format'
      and conrelid = 'public.community_profiles'::regclass
  ) then
    alter table public.community_profiles
      add   constraint community_profiles_username_format
  check (username is null or username ~ '^[a-z0-9_]{3,20}$');
  end if;
end $$;

create unique index if not exists community_profiles_username_key
  on public.community_profiles (lower(username));

drop function if exists public.community_profile_cards(uuid[]);

create function public.community_profile_cards(ids uuid[])
returns table (
  id uuid,
  display_name text,
  username text,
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
    community_profiles.username,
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

create or replace function public.search_members(query text)
returns table (
  id uuid,
  display_name text,
  username text,
  avatar jsonb
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  term text := left(btrim(coalesce(query, '')), 40);
  pattern text;
begin
  if auth.uid() is null or char_length(term) < 1 then
    return;
  end if;
  pattern := '%' || replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query
  select
    community_profiles.id,
    community_profiles.display_name,
    community_profiles.username,
    community_profiles.avatar
  from public.community_profiles
  where community_profiles.id <> auth.uid()
    and (
      community_profiles.display_name ilike pattern escape '\'
      or community_profiles.username ilike pattern escape '\'
    )
    and (community_profiles.display_name <> '' or community_profiles.username is not null)
  order by community_profiles.display_name
  limit 20;
end;
$$;

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_status check (status in ('pending', 'accepted')),
  constraint friendships_distinct check (requester_id <> recipient_id)
);

create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester_id, recipient_id), greatest(requester_id, recipient_id));

create index if not exists friendships_incoming_idx
  on public.friendships (recipient_id)
  where status = 'pending';

alter table public.friendships enable row level security;

revoke all on table public.friendships from public, anon, authenticated;
grant select on table public.friendships to authenticated;

drop policy if exists "Read own friendships" on public.friendships;
create policy "Read own friendships"
  on public.friendships
  for select
  to authenticated
  using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()));

create or replace function public.guard_friendship()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.requester_id is distinct from old.requester_id
     or new.recipient_id is distinct from old.recipient_id then
    raise exception 'Those people cannot be changed.';
  end if;
  if not (old.status = 'pending' and new.status = 'accepted' and auth.uid() = old.recipient_id) then
    raise exception 'That friendship cannot be changed.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists friendships_guard on public.friendships;
create trigger friendships_guard
  before update on public.friendships
  for each row
  execute function public.guard_friendship();

create or replace function public.send_friend_request(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  existing public.friendships%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in to add a friend.';
  end if;
  if target is null or target = auth.uid() then
    raise exception 'You cannot add yourself.';
  end if;
  if not exists (select 1 from public.community_profiles where id = target) then
    raise exception 'That person is not available.';
  end if;

  select * into existing
  from public.friendships
  where least(requester_id, recipient_id) = least(auth.uid(), target)
    and greatest(requester_id, recipient_id) = greatest(auth.uid(), target);

  if found then
    if existing.status = 'accepted' then
      raise exception 'You are already friends.';
    end if;
    if existing.requester_id = auth.uid() then
      raise exception 'Request already sent.';
    end if;
    raise exception 'This person already sent you a request.';
  end if;

  insert into public.friendships (requester_id, recipient_id, status)
  values (auth.uid(), target, 'pending');
exception
  when unique_violation then
    raise exception 'A friend request already exists.';
end;
$$;

create or replace function public.accept_friend_request(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_count integer := 0;
begin
  if auth.uid() is null or target is null or target = auth.uid() then
    raise exception 'That request is no longer waiting.';
  end if;
  update public.friendships
  set status = 'accepted'
  where requester_id = target
    and recipient_id = auth.uid()
    and status = 'pending';
  get diagnostics updated_count = row_count;
  if updated_count = 0 then
    raise exception 'That request is no longer waiting.';
  end if;
end;
$$;

create or replace function public.remove_friendship(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  removed_count integer := 0;
begin
  if auth.uid() is null or target is null then
    raise exception 'That friendship is no longer here.';
  end if;
  delete from public.friendships
  where (requester_id = auth.uid() and recipient_id = target)
     or (recipient_id = auth.uid() and requester_id = target);
  get diagnostics removed_count = row_count;
  if removed_count = 0 then
    raise exception 'That friendship is no longer here.';
  end if;
end;
$$;

create or replace function public.my_friendships()
returns table (
  id uuid,
  display_name text,
  username text,
  avatar jsonb,
  state text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    other.id,
    other.display_name,
    other.username,
    other.avatar,
    case
      when friendships.status = 'accepted' then 'friends'
      when friendships.requester_id = auth.uid() then 'outgoing'
      else 'incoming'
    end,
    friendships.created_at
  from public.friendships
  join public.community_profiles other
    on other.id = case
      when friendships.requester_id = auth.uid() then friendships.recipient_id
      else friendships.requester_id
    end
  where auth.uid() is not null
    and (friendships.requester_id = auth.uid() or friendships.recipient_id = auth.uid())
  order by friendships.created_at desc;
$$;

create or replace function public.incoming_friend_request_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.friendships
  where auth.uid() is not null
    and recipient_id = auth.uid()
    and status = 'pending';
$$;

revoke all on function public.community_profile_cards(uuid[]) from public, anon;
revoke all on function public.search_members(text) from public, anon;
revoke all on function public.guard_friendship() from public, anon;
revoke all on function public.send_friend_request(uuid) from public, anon;
revoke all on function public.accept_friend_request(uuid) from public, anon;
revoke all on function public.remove_friendship(uuid) from public, anon;
revoke all on function public.my_friendships() from public, anon;
revoke all on function public.incoming_friend_request_count() from public, anon;

grant execute on function public.community_profile_cards(uuid[]) to authenticated;
grant execute on function public.search_members(text) to authenticated;
grant execute on function public.guard_friendship() to authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;
grant execute on function public.remove_friendship(uuid) to authenticated;
grant execute on function public.my_friendships() to authenticated;
grant execute on function public.incoming_friend_request_count() to authenticated;

notify pgrst, 'reload schema';

commit;
